import { bindSelectors, createCore, warnUnknownOptions } from '@internetdata/internetdata/middleware';
import type { IpSelector, Lookup, MiddlewareOptions } from '@internetdata/internetdata/middleware';

import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';

export type {
    BlockCondition, IpSelector, Lookup, NumericBound,
} from '@internetdata/internetdata/middleware';

declare module 'fastify' {
    interface FastifyRequest {
        /**
         * What the plugin found out about this visitor. Absent when the plugin
         * has not run for this route, or when `skip` claimed it.
         */
        internetdata?: Lookup;
    }
}

export interface Options extends MiddlewareOptions<FastifyRequest> {
    /**
     * How a blocked request is answered. Defaults to `403` with a short JSON
     * body. Whatever you pass must send a reply, or return `reply` when the
     * answer comes later. One that finishes having sent nothing is answered
     * with the default `403`, and you are warned once through `onWarn`.
     */
    onBlocked?: (request: FastifyRequest, reply: FastifyReply, lookup: Lookup) => unknown;
}

/**
 * Look up the visitor and hang the answer off `request.internetdata`.
 *
 * Without a `blockCondition` this only enriches the request and never refuses
 * one, leaving the decision to your own handlers. With one, a matching request
 * is answered by `onBlocked` and never reaches them.
 *
 * A lookup that fails - network, rate limit, an outage of ours - lets the request
 * through and records why on `request.internetdata.error`, unless you set
 * `failClosed`.
 *
 * Registered through `fastify-plugin`, so the decorator and the hook apply to
 * the instance you register it on rather than to a child Fastify would
 * otherwise create. Register it inside a scope to confine it to those routes.
 * A registration nested in a scope that has one runs after it, and its answer
 * replaces the outer one on the routes it covers.
 */
export const internetdata: FastifyPluginAsync<Options> = fp(
    async (fastify: FastifyInstance, options: Options) => {
        warnUnknownOptions(options, Object.keys(ADAPTER_OPTIONS));
        const core = createCore<FastifyRequest>(options, defaultIpSelector, selectors.userAgentSelector);
        const onBlocked = options.onBlocked ?? refuse;
        const onWarn = options.onWarn ?? ((message: string) => console.warn(message));
        let warnedUnanswered = false;

        // Decorated up front so the property exists on every request object
        // rather than being added per request, which deoptimizes the shape
        // Fastify builds for them. Once only: a scope inherits its parent's
        // decorator, and decorating it again throws.
        if (!fastify.hasRequestDecorator('internetdata')) {
            fastify.decorateRequest('internetdata', undefined);
        }

        // Fastify runs the route unless the response has ended by the time the hook returns, and it ignores
        // what the hook returns, so an onBlocked that sends nothing would let the visitor in.
        const answerBlocked = async (request: FastifyRequest, reply: FastifyReply, lookup: Lookup) => {
            const answering = watchForAnswer(reply);
            await onBlocked(request, reply, lookup);
            if (!answering()) {
                if (!warnedUnanswered) {
                    warnedUnanswered = true;
                    const message = '[internetdata] onBlocked finished without sending a reply, so the request was '
                        + 'refused with a 403. Send one from it, or return `reply` when the answer comes later '
                        + '(logged once).';
                    // An onWarn that throws, such as a logger's method without its logger, must not replace the 403.
                    // An `async` one fails by rejecting, and a rejection nobody handles ends a Node.js process.
                    const failed = (err: unknown) => console.error(message, err);
                    try {
                        Promise.resolve(onWarn(message)).catch(failed);
                    } catch (err) {
                        failed(err);
                    }
                }
                // What onBlocked set for a body it never sent would be applied to ours.
                reply.removeHeader('content-length');
                reply.removeHeader('content-encoding');
                reply.type('application/json; charset=utf-8').serializer(JSON.stringify);
                await refuse(request, reply);
            }
            // Waits for the response to end, which an async onSend hook or a stream delays.
            await reply;
            // Fastify 4 stops waiting when the visitor hangs up too, and would then run the route.
            if (!reply.sent) {
                reply.hijack();
            }
        };

        fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
            let lookup: Lookup | undefined;
            try {
                lookup = await core.evaluate(request);
            } catch (err) {
                throw withoutDetail(err);
            }
            if (lookup === undefined) {
                return;
            }
            request.internetdata = lookup;
            if (lookup.blocked) {
                return answerBlocked(request, reply, lookup);
            }
        });
    },
    { name: 'internetdata', fastify: '4.x || 5.x' },
);

// Typed over the interface, so `tsc` fails once Options gains a key this list lacks.
const ADAPTER_OPTIONS: Record<Exclude<keyof Options, keyof MiddlewareOptions<FastifyRequest>>, true> = {
    onBlocked: true,
};

const view = (request: FastifyRequest) => ({
    header: (name: string) => {
        const value = request.headers[name.toLowerCase()];
        return Array.isArray(value) ? value[0] : value;
    },
    frameworkIp: () => request.ip,
});

// Each of these is annotated rather than inferred: the inferred shape reaches
// through `fastify`'s own types into its transitive ones, which TypeScript
// refuses to name in a declaration file a consumer would have to resolve.
const selectors = bindSelectors<FastifyRequest>(view);

/**
 * `request.ip`, which is the socket peer unless you built the server with
 * `trustProxy`. Behind a load balancer without it, every visitor looks like the
 * load balancer - so if you are behind one, set it or pick another selector.
 */
export const defaultIpSelector: IpSelector<FastifyRequest> = selectors.defaultIpSelector;

/**
 * An address from `X-Forwarded-For`.
 *
 * **The left-most entry is whatever the caller sent**, since proxies append, so
 * this is only trustworthy when an edge you control overwrites the header. When
 * you know how many proxies sit in front, count from the right instead:
 * `xffIpSelector({ depth: 1 })` is the address your nearest proxy saw.
 */
export const xffIpSelector: (options?: { depth?: number }) => IpSelector<FastifyRequest>
    = selectors.xffIpSelector;

/**
 * An address from a single-value header your edge writes -
 * `headerIpSelector('CF-Connecting-IP')` behind Cloudflare,
 * `headerIpSelector('True-Client-IP')` behind Akamai. Falls back to
 * `request.ip` when the header is absent.
 */
export const headerIpSelector: (name: string) => IpSelector<FastifyRequest>
    = selectors.headerIpSelector;

// Says whether an answer is on its way. `reply.sent` is true only once the response has ended or was taken over,
// so a call to `send` or `callNotFound` is noted as it happens.
function watchForAnswer(reply: FastifyReply): () => boolean {
    let called = false;
    // Noted once the call returns: one that threw answered nothing.
    const send = reply.send;
    reply.send = function (this: FastifyReply, payload?: unknown) {
        const sent = send.call(this, payload);
        called = true;
        return sent;
    };
    const callNotFound = reply.callNotFound;
    reply.callNotFound = function (this: FastifyReply) {
        const found = callNotFound.call(this);
        called = true;
        return found;
    };
    return () => called || reply.sent || reply.raw.headersSent;
}

// Fastify answers a thrown error's message to the visitor, and the core's own names the fields the site blocks
// on. Ours travels as the cause, where the app's error handler and its log still have it.
function withoutDetail(err: unknown): unknown {
    if (err instanceof Error && err.message.startsWith('internetdata: ')) {
        return new Error('internal error', { cause: err });
    }
    return err;
}

function refuse(_request: FastifyRequest, reply: FastifyReply) {
    return reply.status(403).send({ error: 'access denied' });
}

export default internetdata;
