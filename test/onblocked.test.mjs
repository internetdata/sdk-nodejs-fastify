// An onBlocked that sends nothing refuses nobody: Fastify ignores what a hook returns and runs the route. It is
// answered with the default 403 instead, on Fastify 4 and 5 alike, and one that does send is answered once.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import net from 'node:net';
import { Readable } from 'node:stream';
import { after, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import Fastify5 from 'fastify';
import Fastify4 from 'fastify4';
import { InternetData } from '@internetdata/internetdata';

import { internetdata } from '../dist/index.js';

const data = JSON.parse(readFileSync(new URL('../testdata/testdata.json', import.meta.url), 'utf8'));
const PAID = data.lookup.find((c) => c.name === 'paid-full-shape').body;
const FREE = data.lookup.find((c) => c.name === 'free-answer').body;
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
    return { get: get, reached: reached, logged: logged, url: url };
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

    // What it set for a body it never sent must not stop the refusal.
    test(`${version}: a content type or serializer left by a silent onBlocked does not turn the 403 into a 500`, async () => {
        const app = await serve(Fastify, {
            onBlocked: (request, reply) => {
                reply.code(451).type('text/html').header('content-length', '3').serializer(() => 'nope');
                return '<h1>Not available</h1>';
            },
            onWarn: () => {},
        });
        const res = await app.get();
        assert.deepEqual([res.status, res.text], [403, '{"error":"access denied"}']);
        assert.deepEqual(app.reached, []);
    });

    test(`${version}: a send that threw, and was caught, is no answer`, async () => {
        const app = await serve(Fastify, {
            onBlocked: (request, reply) => {
                try {
                    reply.type('text/html').send({ error: 'no' });
                } catch (err) {
                    request.log.error(err);
                }
            },
            onWarn: () => {},
        });
        const res = await app.get();
        assert.deepEqual([res.status, res.text], [403, '{"error":"access denied"}']);
        assert.deepEqual(app.reached, []);
    });

    // A visitor who hangs up while the refusal is still on its way has been refused all the same.
    for (const [name, onBlocked] of [
        ['sends', (request, reply) => reply.status(451).send('unavailable')], ['sends nothing', () => {}],
    ]) {
        test(`${version}: the route never runs for a visitor who hangs up while an onBlocked that ${name} answers`, async () => {
            const app = await serve(Fastify, { onBlocked: onBlocked, onWarn: () => {} }, (a) => {
                a.addHook('onSend', async (request, reply, payload) => {
                    await sleep(60);
                    return payload;
                });
            });
            const socket = net.connect(Number(new URL(app.url).port), '127.0.0.1');
            socket.write('GET / HTTP/1.1\r\nHost: example.test\r\n\r\n');
            await sleep(20);
            socket.destroy();
            await sleep(150);
            assert.deepEqual(app.reached, []);
        });
    }

    test(`${version}: an onWarn that throws still leaves the visitor refused with a 403`, async (t) => {
        const printed = t.mock.method(console, 'error', () => {});
        const app = await serve(Fastify, {
            onBlocked: () => {},
            onWarn: () => {
                throw new Error('a logger method without its logger');
            },
        });
        const res = await app.get();
        assert.deepEqual([res.status, res.text], [403, '{"error":"access denied"}']);
        assert.deepEqual(app.reached, []);
        assert.equal(printed.mock.callCount(), 1);
    });

    test(`${version}: an onWarn whose promise rejects ends nothing, and the visitor is refused`, async (t) => {
        const printed = t.mock.method(console, 'error', () => {});
        const app = await serve(Fastify, {
            onBlocked: () => {},
            onWarn: async () => {
                throw new Error('the log store is down');
            },
        });
        const res = await app.get();
        await sleep(20);
        assert.deepEqual([res.status, res.text], [403, '{"error":"access denied"}']);
        assert.deepEqual(app.reached, []);
        assert.equal(printed.mock.callCount(), 1);
    });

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

    // A visitor must not read what the site blocks on, and the site's own log must still say why.
    for (const [name, options] of [
        ['a member the plan lacks', { blockCondition: { isHosting: true }, client: client(FREE) }],
        ['a missing verdict', {
            blockCondition: { isHosting: true }, client: client({ ...FREE, is_hosting: false }), allowBots: true,
        }],
    ]) {
        test(`${version}: ${name} under onMissingField 'throw' answers a 500 that names no field`, async () => {
            let cause;
            const app = await serve(Fastify, { ...options, onMissingField: 'throw' });
            const res = await fetchGoogle(app);
            assert.equal(res.status, 500);
            assert.equal(JSON.parse(res.text).message, 'internal error');
            assert.ok(!/isHosting|is_hosting|userAgent|verdict|plan|internetdata/.test(res.text), res.text);
            assert.ok(app.logged.some((line) => /isHosting|userAgent verdict/.test(line)), app.logged.join(''));
            assert.deepEqual(app.reached, []);
            const handled = await serve(Fastify, { ...options, onMissingField: 'throw' }, (a) => {
                a.setErrorHandler((err, request, reply) => {
                    cause = err.cause?.message;
                    reply.status(503).send('try later');
                });
            });
            assert.equal((await fetchGoogle(handled)).status, 503);
            assert.ok(cause.startsWith('internetdata: '), cause);
        });
    }

    test(`${version}: an error of the app's own keeps its message`, async () => {
        const app = await serve(Fastify, {
            ipSelector: () => {
                const err = new Error('which proxy?');
                err.statusCode = 418;
                throw err;
            },
        });
        const res = await app.get();
        assert.equal(res.status, 418);
        assert.equal(JSON.parse(res.text).message, 'which proxy?');
    });
}

// An agent naming a crawler, which allowBots sends.
async function fetchGoogle(app) {
    const res = await fetch(app.url, { headers: { 'user-agent': 'Googlebot/2.1' } });
    return { status: res.status, text: await res.text() };
}
