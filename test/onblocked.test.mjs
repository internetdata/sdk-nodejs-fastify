// An onBlocked that sends nothing refuses nobody: Fastify ignores what a hook returns and runs the route. It is
// answered with the default 403 instead, on Fastify 4 and 5 alike, and one that does send is answered once.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { after, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import Fastify5 from 'fastify';
import Fastify4 from 'fastify4';
import { InternetData } from '@internetdata/internetdata';

import { internetdata } from '../dist/index.js';

const data = JSON.parse(readFileSync(new URL('../testdata/testdata.json', import.meta.url), 'utf8'));
const PAID = data.lookup.find((c) => c.name === 'paid-full-shape').body;
const PUBLIC_IP = PAID.ip;
const servers = [];

after(async () => {
    for (const s of servers) {
        await s.close();
    }
});

function client(body) {
    return new InternetData({
        cache: false,
        retries: 0,
        fetch: async () => new Response(JSON.stringify(body), {
            status: 200, headers: { 'content-type': 'application/json' },
        }),
    });
}

// A server whose route counts the visitors that reach it, with every log line kept.
async function serve(Fastify, options, setup = () => {}) {
    const logged = [];
    const reached = [];
    const app = Fastify({ logger: { level: 'info', stream: { write: (line) => logged.push(line) } } });
    setup(app);
    await app.register(internetdata, {
        client: client({ ...PAID, is_vpn: true }), ipSelector: () => PUBLIC_IP,
        blockCondition: { isVpn: true }, ...options,
    });
    app.get('/', async () => {
        reached.push(1);
        return 'reached the route';
    });
    await app.listen({ port: 0, host: '127.0.0.1' });
    servers.push(app);
    const url = `http://127.0.0.1:${app.server.address().port}/`;
    const get = async () => {
        const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(3000) });
        return { status: res.status, text: await res.text(), location: res.headers.get('location') };
    };
    return { get: get, reached: reached, logged: logged };
}

const SILENT = {
    'returns an object': () => ({ error: 'access denied' }),
    'returns nothing': () => {},
    'only logs a line': (request) => {
        request.log.info('a visitor was refused');
    },
    'is async and returns nothing': async () => {
        await sleep(20);
    },
    'is async and returns an object': async () => ({ error: 'no' }),
};

for (const [version, Fastify] of [['Fastify 5', Fastify5], ['Fastify 4', Fastify4]]) {
    for (const [name, onBlocked] of Object.entries(SILENT)) {
        test(`${version}: an onBlocked that ${name} is answered with a 403`, async () => {
            const warnings = [];
            const app = await serve(Fastify, { onBlocked: onBlocked, onWarn: (m) => warnings.push(m) });
            for (let i = 0; i < 2; i++) {
                const res = await app.get();
                assert.equal(res.status, 403, res.text);
                assert.equal(res.text, '{"error":"access denied"}');
            }
            assert.deepEqual(app.reached, []);
            const about = warnings.filter((w) => w.includes('onBlocked'));
            assert.equal(about.length, 1, warnings.join('\n'));
        });
    }

    const SENDS = {
        'sends': (request, reply) => reply.status(451).send('unavailable'),
        'sends and returns nothing': (request, reply) => {
            reply.status(451).send('unavailable');
        },
        'is async and sends': async (request, reply) => {
            await sleep(20);
            return reply.status(451).send('unavailable');
        },
        'returns reply and sends later': (request, reply) => {
            setTimeout(() => reply.status(451).send('unavailable'), 20);
            return reply;
        },
        'sends a stream': (request, reply) => reply.status(451).send(Readable.from(['unavail', 'able'])),
        'takes the response over': async (request, reply) => {
            reply.hijack();
            setTimeout(() => {
                reply.raw.writeHead(451);
                reply.raw.end('unavailable');
            }, 20);
        },
        'writes the head itself': (request, reply) => {
            reply.raw.writeHead(451);
            setTimeout(() => reply.raw.end('unavailable'), 20);
        },
    };

    for (const [name, onBlocked] of Object.entries(SENDS)) {
        // Twice over: once with an async onSend hook, which holds the response back after `send` returns.
        for (const slow of [false, true]) {
            test(`${version}: an onBlocked that ${name} is answered once${slow ? ', behind an async onSend' : ''}`, async () => {
                const warnings = [];
                const app = await serve(Fastify, { onBlocked: onBlocked, onWarn: (m) => warnings.push(m) }, (a) => {
                    if (slow) {
                        a.addHook('onSend', async (request, reply, payload) => {
                            await sleep(40);
                            return payload;
                        });
                    }
                });
                const res = await app.get();
                assert.equal(res.status, 451, res.text);
                assert.equal(res.text, 'unavailable');
                await sleep(100);
                assert.deepEqual(app.reached, []);
                assert.deepEqual(warnings, []);
                assert.ok(!app.logged.some((line) => /already sent/i.test(line)), app.logged.join(''));
            });
        }
    }

    test(`${version}: an onBlocked that redirects is left to redirect`, async () => {
        const app = await serve(Fastify, { onBlocked: (request, reply) => reply.redirect('/elsewhere') });
        const res = await app.get();
        assert.equal(res.status, 302);
        assert.equal(res.location, '/elsewhere');
        assert.deepEqual(app.reached, []);
    });

    test(`${version}: an onBlocked that asks for the not found page gets it`, async () => {
        const app = await serve(Fastify, { onBlocked: (request, reply) => reply.callNotFound() }, (a) => {
            a.setNotFoundHandler(async (request, reply) => {
                await sleep(20);
                return reply.status(404).send('nothing here');
            });
        });
        const res = await app.get();
        assert.equal(res.status, 404, res.text);
        assert.equal(res.text, 'nothing here');
        assert.deepEqual(app.reached, []);
    });

    test(`${version}: an onBlocked that throws goes to the app's error handler`, async () => {
        const app = await serve(Fastify, {
            onBlocked: async () => {
                throw new Error('no view engine');
            },
        }, (a) => a.setErrorHandler((err, request, reply) => reply.status(500).send(`handled: ${err.message}`)));
        const res = await app.get();
        assert.deepEqual([res.status, res.text], [500, 'handled: no view engine']);
        assert.deepEqual(app.reached, []);
    });
}
