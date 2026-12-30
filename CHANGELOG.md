# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff.

## 2.0.19 - 2026-12-30

### Features

- Require @internetdata/internetdata 3.11.0: an async ipSelector is awaited, changing an answer no longer changes the cached one, a base URL with an @ past its host is refused, and allowBots knows three more crawlers ([`ffdbee2`](https://github.com/internetdata/sdk-nodejs-fastify/commit/ffdbee20bfa0713c3b49c1c5788fbb9f54a45fba))

## 2.0.18 - 2026-12-29

### Fixes

- Require @internetdata/internetdata 3.10.1: an address written with its port is checked, an async skip is awaited, a base URL whose password would send the key elsewhere is refused, and allowBots knows three more crawlers ([`37dc5b0`](https://github.com/internetdata/sdk-nodejs-fastify/commit/37dc5b054923dddf807aa293571f51687f52b7e9))

## 2.0.17 - 2026-12-28

### Features

- Require @internetdata/internetdata 3.10.0: a proxy says how it matched, a rejecting onWarn or onError no longer ends the process, and allowBots knows five more crawlers ([`b939636`](https://github.com/internetdata/sdk-nodejs-fastify/commit/b9396365220bd4ec71cfa3efc8de29394f0e4865))

### Fixes

- An onWarn whose promise rejects no longer ends the process ([`523af09`](https://github.com/internetdata/sdk-nodejs-fastify/commit/523af09f5d0b0d0946f8fb2585966f08334b0fa2))

## 2.0.16 - 2026-12-27

### Fixes

- Require @internetdata/internetdata 3.9.1: cached answers expire on Cloudflare Workers, a throwing onWarn no longer stops the app, and allowBots knows four more crawlers ([`ffc76c9`](https://github.com/internetdata/sdk-nodejs-fastify/commit/ffc76c9d4b5a4e55f227b52f5213a1f9aeb31693))

## 2.0.15 - 2026-12-26

### Features

- Require @internetdata/internetdata 3.9.0: a wrong base URL is logged, a place carries its region, and allowBots knows eight more crawlers ([`0c6b72d`](https://github.com/internetdata/sdk-nodejs-fastify/commit/0c6b72d625d3bbcc28283b10ee4f5eeaf7cd0194))

## 2.0.14 - 2026-12-25

### Fixes

- Require @internetdata/internetdata 3.8.1: a condition list entry that names nothing is refused, and allowBots knows seven more crawlers ([`74ec4f2`](https://github.com/internetdata/sdk-nodejs-fastify/commit/74ec4f2514d7ca6736e77441d0764a06a2494301))

## 2.0.13 - 2026-12-24

### Features

- Require @internetdata/internetdata 3.8.0: lookups say when a crawler's agent was withheld, and an empty entry in a condition list no longer matches everything ([`505f5ca`](https://github.com/internetdata/sdk-nodejs-fastify/commit/505f5ca27ef63a6594f49a564dcda14d905beaaf))

## 2.0.12 - 2026-12-24

### Features

- Require @internetdata/internetdata 3.7.0: a refused key and a failed lookup are logged, and a long User-Agent no longer gets past a block ([`dbb532d`](https://github.com/internetdata/sdk-nodejs-fastify/commit/dbb532da51fae3867ddb089a579ff67bd2e66589))

### Fixes

- Refuse with a 403 when onBlocked sends no reply ([`9b53e2b`](https://github.com/internetdata/sdk-nodejs-fastify/commit/9b53e2b1a58ce28266c423b57403bd7c308a6e78))
- Answer a 500 with internal error alone when a block condition names a field your plan lacks ([`fe22a54`](https://github.com/internetdata/sdk-nodejs-fastify/commit/fe22a54c069c566dcd3efcba4661e14968034594))
- Keep the route from running when a refusal is cut short or fails to send ([`e7c8728`](https://github.com/internetdata/sdk-nodejs-fastify/commit/e7c872896c1981e08437cefd655802352744f4e9))

## 2.0.11 - 2026-12-23

### Fixes

- Require @internetdata/internetdata 3.6.3: its calls are sent under Deno too ([`2a6b577`](https://github.com/internetdata/sdk-nodejs-fastify/commit/2a6b577abaa02205cd965f2976102b494a03d369))

## 2.0.10 - 2026-12-23

### Fixes

- Require @internetdata/internetdata 3.6.2: the middleware warns once of a non-public client address, whatever the address ([`8f28f6f`](https://github.com/internetdata/sdk-nodejs-fastify/commit/8f28f6fd736364c534972faab381c376561a69c8))
- README: an address with no key has a quota of its own too ([`d9bb631`](https://github.com/internetdata/sdk-nodejs-fastify/commit/d9bb631bf383efd6f45d8c0e2ed839b54d6e295c))

## 2.0.9 - 2026-12-21

### Fixes

- Require @internetdata/internetdata 3.6.1: a NaN bound is refused when it is built ([`bc8f37f`](https://github.com/internetdata/sdk-nodejs-fastify/commit/bc8f37f2bf77dc05a92230d4f834047b8569dea9))
- Test corpus: six more crawler terms ([`c182315`](https://github.com/internetdata/sdk-nodejs-fastify/commit/c18231522547fd41c80ef40ea0ad19e0d674f285))
- Test corpus: six more crawler terms ([`4a659c0`](https://github.com/internetdata/sdk-nodejs-fastify/commit/4a659c069113dcff41e0a69a13bf438c59170076))
- Test corpus: seven more crawler terms ([`29aa5b0`](https://github.com/internetdata/sdk-nodejs-fastify/commit/29aa5b092f1fb554307bd359708175fad5fe970c))
- Test corpus: two more crawler terms, and seven agents that are no crawler ([`73422ce`](https://github.com/internetdata/sdk-nodejs-fastify/commit/73422ce75295d99ee89d1bcef476b2f9d1b48b1d))
- Test corpus: a bogon's is_place and place, and four more crawler terms ([`a8511d1`](https://github.com/internetdata/sdk-nodejs-fastify/commit/a8511d1700e6a51caf1c9d9457640f67db6b6084))

## 2.0.8 - 2026-12-16

### Features

- Require @internetdata/internetdata 3.6.0: block on isPlace and place ([`0565e0a`](https://github.com/internetdata/sdk-nodejs-fastify/commit/0565e0a9df4d54801422ce22d8732c47586f98af))

## 2.0.7 - 2026-12-15

### Fixes

- Require @internetdata/internetdata 3.5.1: an empty error message falls back to the API's rc ([`3f77d6d`](https://github.com/internetdata/sdk-nodejs-fastify/commit/3f77d6d64ffb50b913c4ba25e4da22547e8ec908))
- README: a paid plan, at the volume you need, with no plan named ([`e4a851f`](https://github.com/internetdata/sdk-nodejs-fastify/commit/e4a851f5f83d03a3d691603767a1f8429dc0fdd6))
- Test corpus: two more crawler terms ([`b43b1c4`](https://github.com/internetdata/sdk-nodejs-fastify/commit/b43b1c4d22b2d81446466fec9cec9177c3fbc30c))
- Test corpus: five more crawler terms ([`046b07d`](https://github.com/internetdata/sdk-nodejs-fastify/commit/046b07d0fc0dcb3f414e2840113edfd8037f6b9e))
- README: a header selector believes that header on every connection ([`18a4ec6`](https://github.com/internetdata/sdk-nodejs-fastify/commit/18a4ec64804e2b286a6527f069e1ac7057f7e59f))
- Test corpus: seven more crawler terms ([`618c974`](https://github.com/internetdata/sdk-nodejs-fastify/commit/618c974090e63191659980a7171ae0b939a21f56))

## 2.0.6 - 2026-12-11

### Features

- Warn at build of an option it does not read, on @internetdata/internetdata 3.5.0 ([`79cc771`](https://github.com/internetdata/sdk-nodejs-fastify/commit/79cc771e4e44900af4d128fe0c19858da5eff657))

## 2.0.5 - 2026-12-08

### Fixes

- Require @internetdata/internetdata 3.4.1: allowBots sends the User-Agent of 36 more named crawlers ([`662730c`](https://github.com/internetdata/sdk-nodejs-fastify/commit/662730c2277fa5a11d97df70101d31927942f3e0))

## 2.0.4 - 2026-12-07

### Features

- Require @internetdata/internetdata 3.4.0: a spent quota's 429 is logged once a minute ([`b85262c`](https://github.com/internetdata/sdk-nodejs-fastify/commit/b85262c2af947a77b2cd194dc6f9f04f0019113e))

## 2.0.3 - 2026-12-05

### Features

- Require @internetdata/internetdata 3.3.0: isIspproxy and ispproxy ([`d1aa8d0`](https://github.com/internetdata/sdk-nodejs-fastify/commit/d1aa8d0fb8d3012e4e150b5783d297af5475778e))

### Fixes

- Docs: a free key answers the basics on its quota ([`f27203a`](https://github.com/internetdata/sdk-nodejs-fastify/commit/f27203a8b2064c9baba1c502761de7a9ed970eb1))

## 2.0.2 - 2026-12-03

### Features

- Require @internetdata/internetdata 3.2.0: reverse_ip, reverse_asn, reverse_ns, reverse_mx and a domain's company ([`c71f67b`](https://github.com/internetdata/sdk-nodejs-fastify/commit/c71f67b4e3e53720e2a638cde67c6a090a5268c2))

## 2.0.1 - 2026-11-29

### Fixes

- Require @internetdata/internetdata 3.1.0: a capped lookup's error is a CappedAnswerError ([`6db68ff`](https://github.com/internetdata/sdk-nodejs-fastify/commit/6db68fff8acb6ca6fa09119c182372b7d41518b6))

## 2.0.0 - 2026-11-29

### Breaking changes

- Require @internetdata/internetdata 3.0.0: a capped lookup fails open and is logged, absent members read absent ([`dce36b6`](https://github.com/internetdata/sdk-nodejs-fastify/commit/dce36b6db3744cd9046eb373696ca73a198fcf8e))

## 1.1.3 - 2026-11-29

### Features

- Require @internetdata/internetdata 2.21.0: a lookup answer without company or abuse is read, each reading empty ([`05287e7`](https://github.com/internetdata/sdk-nodejs-fastify/commit/05287e7a31aa5e451f21bdaa5a6c51ce43835419))

## 1.1.2 - 2026-11-28

### Features

- Require @internetdata/internetdata 2.20.0: allowBots sends only a crawler's User-Agent, at most four an address ([`48506a2`](https://github.com/internetdata/sdk-nodejs-fastify/commit/48506a2ff425a917845db64cf7f8da63991e2cb0))

## 1.1.1 - 2026-11-26

### Features

- Require @internetdata/internetdata 2.19.0: a keyless answer without the bot, carrier, satellite and service flags ([`ae8b41e`](https://github.com/internetdata/sdk-nodejs-fastify/commit/ae8b41eb14ce93ecc8f35b9282c87b953573e149))

## 1.1.0 - 2026-11-25

### Features

- Let a verified crawler through with allowBots ([`805b317`](https://github.com/internetdata/sdk-nodejs-fastify/commit/805b317807a94cb4e01eaac001113a9dbeea0967))
- Require @internetdata/internetdata 2.18.0: a user agent sent with a lookup, and allowBots in the middleware core ([`ffe7679`](https://github.com/internetdata/sdk-nodejs-fastify/commit/ffe76791895b7c07e93ad8aa3d5b53f100c28397))

## 1.0.11 - 2026-11-24

### Features

- Require @internetdata/internetdata 2.17.0: a condition on a list member matches any element ([`82a93fa`](https://github.com/internetdata/sdk-nodejs-fastify/commit/82a93fa3ceaeabf3a631133581ad981a1f301008))

## 1.0.10 - 2026-11-23

### Fixes

- Require internetdata 2.16.1 ([`291c26e`](https://github.com/internetdata/sdk-nodejs-fastify/commit/291c26e71ca775f26af6a7d21c06144786958277))

## 1.0.9 - 2026-11-22

### Features

- Require internetdata 2.16.0: block on isBot, and read a paid answer's bot ([`1bc2a37`](https://github.com/internetdata/sdk-nodejs-fastify/commit/1bc2a37db27acc31a08ef1a06e37b5fc54aa54bd))
- README: block crawlers, monitors and scanners with isBot, on every plan ([`5fdd050`](https://github.com/internetdata/sdk-nodejs-fastify/commit/5fdd050b474996376c5d5d3417c35b7486799995))

## 1.0.8 - 2026-11-20

### Fixes

- Require internetdata 2.15.0: a paid domain answer's hosting, home page and linking domains ([`33fc14b`](https://github.com/internetdata/sdk-nodejs-fastify/commit/33fc14b1b670db0a83f08c5f76887d98b213bf64))

## 1.0.7 - 2026-11-20

### Fixes

- Require internetdata 2.14.2: the spec re-pinned to 2026.11.20 ([`e6ba468`](https://github.com/internetdata/sdk-nodejs-fastify/commit/e6ba468d29818006d097856bfd82c02efe462560))

## 1.0.6 - 2026-11-19

### Fixes

- Require internetdata 2.14.1: a reduced answer is cached a minute at most ([`dd4759c`](https://github.com/internetdata/sdk-nodejs-fastify/commit/dd4759cb3ef14f98465f353c49e64ec35c75e719))

## 1.0.5 - 2026-11-18

### Fixes

- Require internetdata 2.14.0: every request names the SDK ([`feb57e4`](https://github.com/internetdata/sdk-nodejs-fastify/commit/feb57e45252c8eecb31ff817b5da0016fab30b30))

## 1.0.4 - 2026-11-17

### Features

- Require internetdata 2.13.0: cap_reached on a paid answer past its overage cap ([`3b6fff4`](https://github.com/internetdata/sdk-nodejs-fastify/commit/3b6fff4360775b558364804df947c38695fe3081))

## 1.0.3 - 2026-11-16

### Features

- Require internetdata 2.12.0: an AS's rank, neighbors and hosted domains ([`c011d98`](https://github.com/internetdata/sdk-nodejs-fastify/commit/c011d98c5c864741a9e009d955544de56a7f7174))

## 1.0.2 - 2026-11-15

### Features

- Require internetdata 2.11.0: hosted_domains lists its 10 most popular domains ([`4124ac9`](https://github.com/internetdata/sdk-nodejs-fastify/commit/4124ac9c89b4d6fe6b8b093881cf5084c97267c2))

## 1.0.1 - 2026-11-14

### Fixes

- Require @internetdata/internetdata 2.10.1: a 403 can mean the key lacks the ip.lookup scope ([`6ebae0b`](https://github.com/internetdata/sdk-nodejs-fastify/commit/6ebae0b4fa86c6ff6ebf694d4860c9faae1f924c))

## 1.0.0 - 2026-11-14

### Features

- Decorate every request with the visitor's InternetData record as `request.internetdata`: the location, the network and the company behind the address, and the anonymity and hosting flags your plan serves ([`1c7f9ff`](https://github.com/internetdata/sdk-nodejs-fastify/commit/1c7f9ff606f3531eef7a9c22a979960a645f58e5))
- Refuse a request with a `blockCondition` written in the shape of a result, by country, network type, anonymity or any other member, with 403 or an awaited `onBlocked` of your own ([`1c7f9ff`](https://github.com/internetdata/sdk-nodejs-fastify/commit/1c7f9ff606f3531eef7a9c22a979960a645f58e5))
- Choose where the client address comes from: `request.ip` by default, `xffIpSelector`, `headerIpSelector` for a header your edge writes, or a function of your own ([`1c7f9ff`](https://github.com/internetdata/sdk-nodejs-fastify/commit/1c7f9ff606f3531eef7a9c22a979960a645f58e5))
- Fail open on any lookup failure unless `failClosed` is set, with a 2500 ms bound, no retry and a cache per registration by default ([`1c7f9ff`](https://github.com/internetdata/sdk-nodejs-fastify/commit/1c7f9ff606f3531eef7a9c22a979960a645f58e5))
