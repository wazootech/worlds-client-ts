<p align="center">
  <a href="https://docs.wazoo.dev">
    <img src="https://wazoo.dev/assets/wazoo.svg" alt="Wazoo Worlds" width="120" />
  </a>
  <br /><br />
  <em>TypeScript client for the Worlds data-plane API.</em>
  <br /><br />
  <a href="https://jsr.io/@worlds/client"><img src="https://jsr.io/badges/@worlds/client" alt="JSR" /></a>
  <a href="https://jsr.io/@worlds/client/score"><img src="https://jsr.io/badges/@worlds/client/score" alt="JSR Score" /></a>
  <a href="https://github.com/wazootech/worlds-client-ts"><img src="https://img.shields.io/badge/GitHub-black?logo=github" alt="GitHub" /></a>
  <a href="https://deepwiki.com/wazootech/worlds-client-ts"><img src="https://deepwiki.com/badge.svg" alt="Ask DeepWiki" /></a>
</p>

TypeScript client for the Worlds data-plane API at `data.wazoo.dev`.

This package is generated from the canonical Worlds API OpenAPI document
(committed in `openapi/openapi.json`). Use it for data-plane operations against
a hosted or self-hosted Worlds service: world search, SPARQL, import, export,
reindex, world lifecycle, and data-plane API keys.

For the embeddable SDK (in-process graph operations over any backend), use
`@worlds/sdk`. For platform management-plane operations (users, usage, limits,
billing) use `@wazoo/client`.

## Install

```sh
npx jsr add @worlds/client
```

## Usage

```ts
import { createClient, searchWorld } from "@worlds/client";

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

### Provenance

A world created or updated with `provenance: true` records which API key wrote
each fact, and when. It is off by default, and facts written while it is off
never get records.

```ts
import { importWorld, queryWorldProvenance, updateWorld } from "@worlds/client";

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

## Development

Requires [Bun](https://bun.sh) 1.4.5 or newer.

```sh
bun run ci
```

Run `bun run sync:openapi` to refresh `openapi/openapi.json`. By default it
reads the checked-in snapshot at `../worlds-api/openapi/openapi.json` (a sibling
checkout of the Worlds API repo). In CI (no sibling checkout) it falls back to
the committed snapshot on worlds-api `main` via raw.githubusercontent.com. Set
`WORLDS_API_OPENAPI_URL=https://data.wazoo.dev/openapi.json` to sync from a
deployed API. CI runs `bun run openapi:check` so spec drift fails the build.

Run `bun run generate` to regenerate `src/generated/` from the synced spec via
`@hey-api/openapi-ts`.
