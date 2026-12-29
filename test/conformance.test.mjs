// The shared conformance corpus, asserted through a real Fastify server rather
// than against the core directly. The core has its own suite in the client
// SDK; what this adds is proof that the adapter wires it up - that a matching
// condition actually refuses the request and a plan gap actually surfaces.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, test } from 'node:test';

import Fastify from 'fastify';
import { InternetData } from '@internetdata/internetdata';

import { headerIpSelector, internetdata, xffIpSelector } from '../dist/index.js';

const data = JSON.parse(readFileSync(new URL('../testdata/testdata.json', import.meta.url), 'utf8'));
const servers = [];

after(async () => {
    for (const s of servers) {
        await s.close();
    }
});

// The corpus speaks the wire's names so every language can read it. Only the
// top-level members are renamed, exactly as a response is: the objects under
// them keep their wire keys in this SDK too, so a path such as `location.city`
// renames its first segment alone.
const camel = (name) => name.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const idiomPath = (path) => path.replace(/^[^.]+/, camel);

function toIdiom(condition) {
    if (Array.isArray(condition)) {
        return condition.map(toIdiom);
    }
    return Object.fromEntries(Object.entries(condition).map(([k, v]) => [camel(k), v]));
}

async function serve(options, before, serverOptions = {}) {
    const app = Fastify(serverOptions);
    if (before !== undefined) {
        app.addHook('onRequest', async (request) => before(request));
    }
    await app.register(internetdata, options);
    app.get('/', async (request) => ({ lookup: request.internetdata ?? null }));
    await app.listen({ port: 0, host: '127.0.0.1' });
    servers.push(app);
    return `http://127.0.0.1:${app.server.address().port}/`;
}

for (const c of data.middleware.conditions) {
    test(`corpus: ${c.name}`, async () => {
        const ip = c.bogon ?? c.body.ip;
        const client = new InternetData({
            cache: false,
            retries: 0,
            fetch: async () => new Response(JSON.stringify(c.body ?? {}), {
                status: 200, headers: { 'content-type': 'application/json' },
            }),
        });
        const warnings = [];
        const url = await serve({
            client: client,
            ipSelector: () => ip,
            blockCondition: toIdiom(c.condition),
            onWarn: (m) => warnings.push(m),
        });
        const res = await fetch(url);

        assert.equal(res.status, c.expect.blocked ? 403 : 200, c.why);
        if (!c.expect.blocked) {
            // A 200 alone passes with the middleware removed: the answer it attached is the proof.
            const { lookup } = await res.json();
            assert.equal(lookup?.ip, ip, c.why);
            assert.equal(lookup.result?.ip, ip, c.why);
            // A bogon is answered locally with every flag false; a served answer reads is_vpn as sent, absent when not.
            assert.equal(lookup.result.isVpn, c.bogon === undefined ? c.body.is_vpn : false, c.why);
            assert.equal(lookup.blocked, false, c.why);
        }
        const missing = c.expect.missing.map(idiomPath);
        const reported = warnings.filter((w) => w.includes('does not include'));
        assert.equal(reported.length, missing.length === 0 ? 0 : 1, c.why);
        for (const member of missing) {
            assert.ok(reported[0].includes(member), `${c.why} (${member} not named in: ${reported[0]})`);
        }
    });
}

for (const c of data.middleware.invalidConditions) {
    test(`corpus: refuses ${c.name}`, () => {
        return assert.rejects(
            () => Fastify().register(internetdata, { blockCondition: toIdiom(c.condition) }).ready(),
            /constrains nothing/,
            c.why,
        );
    });
}

// The free plan's answer, for the one public address below: it lacks is_hosting, so the warning of a
// missing member has something to say after the address's.
function freeClient() {
    const body = data.lookup.find((c) => c.name === 'free-answer').body;
    return new InternetData({
        cache: false,
        retries: 0,
        fetch: async () => new Response(JSON.stringify(body), {
            status: 200, headers: { 'content-type': 'application/json' },
        }),
    });
}

// A header a visitor writes can name a different private address on every request, and any text after a
// zone. Node's server refuses a request whose header holds an escape code, so the zone here has none.
test('corpus: a non-public client address warns once, named without its zone', async () => {
    const { ips, warnings: expected, zoned, why } = data.middleware.bogonWarning;
    const run = async (sent) => {
        const warnings = [];
        const url = await serve({
            client: freeClient(),
            ipSelector: headerIpSelector('x-client-ip'),
            blockCondition: { isHosting: true },
            onWarn: (m) => warnings.push(m),
        });
        for (const ip of sent) {
            const { lookup } = await (await fetch(url, { headers: { 'x-client-ip': ip } })).json();
            assert.equal(lookup?.ip, ip, why);
        }
        return warnings;
    };

    const warnings = await run([...ips, '45.83.91.1']);
    assert.equal(warnings.length, expected + 1, why);
    assert.ok(warnings[0].includes(`resolved the client address as ${ips[0]}, which is not a public address`), warnings[0]);
    assert.match(warnings[expected], /names isHosting/);

    const [warning, ...more] = await run([zoned.ip.replace('\u001b', '')]);
    assert.equal(more.length, 0, why);
    assert.ok(warning.includes(`resolved the client address as ${zoned.names}, which is not a public address`), warning);
    assert.ok(!warning.includes('forged'), warning);
});

test('the corpus is the one emitted for this repo', () => {
    assert.ok(data.middleware.conditions.length > 0, 'no middleware corpus - run emit.mjs');
    assert.ok(data.isBogon.length > 0, 'no bogon corpus - run emit.mjs');
});

// A lookup that fails lets the request through, so a refused key or an outage is said, once a minute, and never
// with a word of the answer or of the request.
const FAILED = data.middleware.failedLookups;
const VISITOR = '146.70.116.130';
// A base URL of the client's own, so a line that repeats it shows.
const BASE_URL_OF_CLIENT = 'https://lookup-host.test/v9';

function failing(c) {
    return new InternetData({
        cache: false,
        retries: 0,
        baseUrl: BASE_URL_OF_CLIENT,
        fetch: async () => new Response(JSON.stringify(c.body), {
            status: c.status, headers: { 'content-type': 'application/json', ...c.headers },
        }),
    });
}

for (const c of FAILED.cases) {
    test(`corpus: a failed lookup, ${c.name}`, async () => {
        for (const failClosed of [false, true]) {
            const said = { warn: [], error: [] };
            const url = await serve({
                client: failing(c),
                ipSelector: () => VISITOR,
                blockCondition: toIdiom(FAILED.condition),
                failClosed: failClosed,
                onWarn: (m) => said.warn.push(m),
                onError: (m) => said.error.push(m),
            });
            for (let i = 0; i < 3; i++) {
                const res = await fetch(url, { headers: { 'user-agent': 'visitor-marker' } });
                const passes = failClosed ? FAILED.expect.failClosed.passes : FAILED.expect.failOpen.passes;
                assert.equal(res.status, passes ? 200 : 403, FAILED.why);
                if (passes) {
                    const { lookup } = await res.json();
                    assert.equal(lookup.result !== undefined, FAILED.expect.failOpen.attached, FAILED.why);
                    assert.equal(lookup.error.kind, c.log?.names ?? 'bad_request', FAILED.why);
                }
            }
            const found = [...said.warn, ...said.error];
            if (c.log === null) {
                assert.deepEqual(found, [], FAILED.why);
                continue;
            }
            assert.equal(said[c.log.level].length, 1, `${FAILED.why} ${found.join(' | ')}`);
            assert.equal(found.length, 1, found.join(' | '));
            assert.ok(found[0].includes(c.log.names), found[0]);
            assert.ok(found[0].includes(failClosed ? 'refused' : 'let through'), found[0]);
            for (const text of [c.body.error, c.body.rc, VISITOR, 'visitor-marker']) {
                assert.ok(text === undefined || !found[0].includes(text), `${found[0]} holds ${text}`);
            }
            // The one bad_request that is said: the API answers no address with a 404, so the base URL is wrong.
            if (c.status === 404) {
                assert.match(found[0], /\b404\b/, FAILED.why);
                assert.match(found[0], /base URL/, FAILED.why);
                assert.ok(!found[0].includes(new URL(BASE_URL_OF_CLIENT).host), `${found[0]} holds the base URL`);
            }
        }
    });
}

test('corpus: no API key is warned of once, when the plugin is registered', async () => {
    const { keys, warnings, names, why } = data.middleware.noKey;
    const registered = async (options) => {
        const warned = [];
        const app = Fastify();
        await app.register(internetdata, { ...options, onWarn: (m) => warned.push(m) }).ready();
        await app.close();
        return warned;
    };
    for (const key of keys) {
        const warned = await registered({ apiKey: key });
        assert.equal(warned.length, warnings, `${why} (${JSON.stringify(key)})`);
        assert.ok(warned[0].includes(names), warned[0]);
    }
    assert.deepEqual(await registered({ client: new InternetData() }), [], why);
});

const LONG = data.middleware.longAgent;

for (const agent of LONG.agents) {
    test(`corpus: a long agent repeating ${JSON.stringify(agent.repeat)} is cut to ${agent.sentBytes} bytes`, async () => {
        const full = agent.prefix + agent.repeat.repeat(agent.times);
        const body = data.lookup.find((c) => c.name === 'free-answer').body;
        const sent = [];
        const client = new InternetData({
            cache: false,
            retries: 0,
            fetch: async (input) => {
                sent.push(new URL(typeof input === 'string' ? input : input.url).searchParams.get('user_agent'));
                return new Response(JSON.stringify({ ...body, ip: LONG.ip, is_vpn: true }), {
                    status: 200, headers: { 'content-type': 'application/json' },
                });
            },
        });
        const options = {
            client: client, ipSelector: () => LONG.ip, blockCondition: toIdiom(LONG.condition), allowBots: true,
            onWarn: () => {},
        };
        // A character past ASCII can't go on the wire as itself, so it is put on the request ahead of the
        // middleware, as an app rewriting the header would.
        const wire = /^[\x20-\x7e]*$/.test(full);
        const url = await serve(options, wire ? undefined : (req) => {
            req.headers['user-agent'] = full;
        });
        const res = await fetch(url, { headers: wire ? { 'user-agent': full } : {} });

        assert.equal(res.status, LONG.expect.blocked ? 403 : 200, LONG.why);
        assert.equal(sent.length, LONG.expect.requests, LONG.why);
        assert.equal(Buffer.byteLength(sent[0]), agent.sentBytes, LONG.why);
        assert.ok(full.startsWith(sent[0]), LONG.why);
    });
}

// A proxy may write the visitor's address with its port, and with `trustProxy` set `request.ip` hands that text on
// as it stands.
const PORTED = data.middleware.forwardedPort;

for (const [name, ipSelector] of [['request.ip', undefined], ['xffIpSelector()', xffIpSelector()]]) {
    test(`corpus: a forwarded address with its port is checked without it, through ${name}`, async () => {
        const visit = async (address) => {
            const asked = [];
            const warnings = [];
            const client = new InternetData({
                cache: false,
                retries: 0,
                fetch: async (input) => {
                    const url = new URL(typeof input === 'string' ? input : input.url);
                    asked.push(decodeURIComponent(url.pathname.slice(1)));
                    const body = data.lookup.find((c) => c.name === 'free-answer').body;
                    return new Response(JSON.stringify({ ...body, ip: asked.at(-1), is_vpn: true }), {
                        status: 200, headers: { 'content-type': 'application/json' },
                    });
                },
            });
            const url = await serve({
                client: client,
                ipSelector: ipSelector,
                blockCondition: toIdiom(PORTED.condition),
                onBlocked: (request, reply, lookup) => reply.code(403).send({ lookup: { ip: lookup.ip } }),
                onWarn: (m) => warnings.push(m),
            }, undefined, { trustProxy: 'loopback' });
            const res = await fetch(url, { headers: { 'x-forwarded-for': address } });
            const { lookup } = await res.json();
            return { status: res.status, ip: lookup?.ip, asked: asked, warnings: warnings };
        };

        for (const c of PORTED.cases) {
            const got = await visit(c.address);
            assert.equal(got.status, PORTED.expect.blocked ? 403 : 200, `${c.name}: ${PORTED.why}`);
            assert.equal(got.asked.length, PORTED.expect.requests, c.name);
            assert.equal(got.asked[0], c.asked, c.name);
            assert.equal(got.ip, c.asked, c.name);
        }
        const { asked, warnings } = await visit(PORTED.private.address);
        assert.equal(asked.length, PORTED.private.requests, PORTED.why);
        assert.equal(warnings.length, PORTED.private.warnings, warnings.join(' | '));
        assert.ok(warnings[0].includes(`resolved the client address as ${PORTED.private.names}, which`), warnings[0]);
    });
}
