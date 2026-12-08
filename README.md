<p align="center">
  <a href="https://docs.wazoo.dev">
    <img src="https://wazoo.dev/assets/wazoo.svg" alt="Wazoo Worlds" width="120" />
  </a>
  <br /><br />
  <em>TypeScript client for the Worlds data-plane API.</em>
  <br /><br />
  <a href="https://www.npmjs.com/package/@wazootech/worlds-client"><img src="https://img.shields.io/npm/v/%40wazootech%2Fworlds-client" alt="npm" /></a>
  <a href="https://github.com/wazootech/worlds-client-ts"><img src="https://img.shields.io/badge/GitHub-black?logo=github" alt="GitHub" /></a>
  <a href="https://deepwiki.com/wazootech/worlds-client-ts"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki" /></a>
</p>

> [!IMPORTANT]
> This repository is archived. `@wazootech/worlds-client` now lives in
> [`wazootech/worlds-api`](https://github.com/wazootech/worlds-api/tree/main/clients/typescript)
> under `clients/typescript`, generated from that repository's OpenAPI document
> in the same pull request as each API change. File issues and pull requests
> there. The package name on npm is unchanged.

TypeScript client for the Worlds data-plane API at `data.wazoo.dev`.

This package is generated from the canonical Worlds API OpenAPI document
(committed in `openapi/openapi.json`). Use it for data-plane operations against
a hosted or self-hosted Worlds service: world search, SPARQL, import, export,
reindex, world lifecycle, and data-plane API keys.

For the embeddable SDK (in-process graph operations over any backend), use
`@wazootech/worlds-sdk`. For platform management-plane operations (users, usage, limits,
billing) use `@wazootech/client`.

## Install

```sh
npm install @wazootech/worlds-client     # Node.js 22 or newer
bun add @wazootech/worlds-client         # Bun
deno add npm:@wazootech/worlds-client    # Deno
```

Deno waits a day before it installs a new release. To get one sooner, add
`--minimum-dependency-age=0` to the command.

Versions up to 0.8.1 were published on JSR as `@worlds/client`. Only the name
and the registry changed: both import paths and every export are the same.

## Usage

```ts
import { createClient, searchWorld } from "@wazootech/worlds-client";

const client = createClient({
  baseUrl: "https://data.wazoo.dev",
  auth: process.env.WORLDS_DATA_PLANE_TOKEN,
});

const response = await searchWorld({
  client,
  path: { worldId: "w_<world-uid>" },
  body: { query: "explores" },
});

console.log(response.data?.results);
```

You can also configure the shared client once and leave `client` out of each
call. On Deno, versions up to 0.8.4 need this: a call that gets its own `client`
returns an error there, because Deno gives that option another meaning.

```ts
import { client, searchWorld } from "@wazootech/worlds-client";

client.setConfig({
  baseUrl: "https://data.wazoo.dev",
  auth: process.env.WORLDS_DATA_PLANE_TOKEN,
});

const response = await searchWorld({
  path: { worldId: "w_<world-uid>" },
  body: { query: "explores" },
});
```

The OpenAPI document that the client is generated from is exported as
`@wazootech/worlds-client/openapi.json`.

### Provenance

A world created or updated with `provenance: true` records which API key wrote
each fact, and when. It is off by default, and facts written while it is off
never get records.

```ts
import {
  importWorld,
  queryWorldProvenance,
  updateWorld,
} from "@wazootech/worlds-client";

const path = { worldId: "w_<world-uid>" };
await updateWorld({ client, path, body: { provenance: true } });
await importWorld({
  client,
  path,
  body: { data: '<urn:car> <urn:color> "blue" .', source: "crm-sync" },
});

const { data } = await queryWorldProvenance({
  client,
  path,
  body: { subject: "urn:car" },
});
console.log(data?.records[0]?.writerName, data?.records[0]?.time);
```

### SHACL shapes

A world can hold its own rules as [SHACL](https://www.w3.org/TR/shacl/) shapes, in
the graph `https://wazoo.dev/ns/worlds#shapes`. A write that breaks them is refused
with a 422, and nothing is stored.

```ts
import { sparqlWorld } from "@wazootech/worlds-client";

const { error } = await sparqlWorld({
  client,
  path: { worldId: "w_<world-uid>" },
  body: { query: "INSERT DATA { <urn:bob> a <urn:Person> }" },
});
if (error && "violations" in error.error) {
  for (const { focusNode, path, message } of error.error.violations ?? []) {
    console.log(focusNode, path, message);
  }
}
```

Set `shacl: false` with `createWorld` or `updateWorld` to store writes unchecked.

### Usage

`getWorldUsage` returns how much a world was used, in total and per UTC day, by
default for the last 30 days. The counts are approximate, so don't bill from them.

```ts
import { getWorldUsage } from "@wazootech/worlds-client";

const { data } = await getWorldUsage({
  client,
  path: { worldId: "w_<world-uid>" },
  query: { from: "2026-12-01", to: "2026-12-04" },
});
console.log(data?.total.requests, data?.days);
```

## Development

Requires [Bun](https://bun.sh) 1.4.5 or newer.

```sh
bun install
bun run ci
bun run build && bun run check:package
```

The last line builds the npm package, installs it in an empty project, and uses
it on Node.js, Bun and Deno, which must all be on your PATH.

Run `bun run sync:openapi` to refresh `openapi/openapi.json`. By default it
reads the checked-in snapshot at `../worlds-api/openapi/openapi.json` (a sibling
checkout of the Worlds API repo). In CI (no sibling checkout) it falls back to
the committed snapshot on worlds-api `main` via raw.githubusercontent.com. Set
`WORLDS_API_OPENAPI_URL=https://data.wazoo.dev/openapi.json` to sync from a
deployed API. CI runs `bun run openapi:check` so spec drift fails the build.

Run `bun run generate` to regenerate `src/generated/` from the synced spec via
`@hey-api/openapi-ts`.

## Releases

To publish a version, bump `version` in `package.json` in a pull request (a
patch, unless the change breaks callers) and merge it. There is no tag or GitHub
release to create. A merge that doesn't change the version publishes nothing.

The Publish workflow runs the tests, stops if the OpenAPI snapshot is out of
date, checks the packed file on Node.js, Bun and Deno, and publishes that same
file. A version with a suffix, such as
`0.9.0-rc.0`, goes to the `next` tag instead of `latest`.

npm accepts the publish because this repository's `publish.yml` is the package's
trusted publisher, so there is no npm token to store or rotate. After publishing,
a second job installs the new version from npm and checks it. If only that job
fails, re-run it on its own.
