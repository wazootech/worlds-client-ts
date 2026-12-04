// Smoke test for the published surface: the generated client builds requests
// against the configured base URL, sends the bearer token and parses JSON. It
// uses node:test and node:assert so it runs unchanged on Deno, Bun and Node;
// the network is replaced by an injected fetch.
//
// The tests configure the shared `client` with `setConfig` rather than passing
// a `client` option to each call: the generated request code spreads its
// options into `new Request(url, init)`, and Deno rejects the extra `client`
// key (it expects a Deno.HttpClient there).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  client,
  getHealth,
  getWorldUsage,
  queryWorldProvenance,
  searchWorld,
  sparqlWorld,
} from "../src/index.ts";

type Seen = { url: string; method: string; authorization: string | null };

function mockFetch(body: unknown, seen: Seen[], status = 200) {
  client.setConfig({
    baseUrl: "https://worlds.test",
    auth: "secret-token",
    fetch: (input: Request | string | URL, init?: RequestInit) => {
      const request =
        input instanceof Request ? input : new Request(input, init);
      seen.push({
        url: request.url,
        method: request.method,
        authorization: request.headers.get("authorization"),
      });
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json" },
        }),
      );
    },
  });
}

test("getHealth requests /health and parses the JSON body", async () => {
  const seen: Seen[] = [];
  mockFetch({ status: "ok" }, seen);
  const response = await getHealth();
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, "https://worlds.test/health");
  assert.equal(seen[0].method, "GET");
  assert.deepEqual(response.data, { status: "ok" });
});

test("searchWorld posts to the world path with a bearer token", async () => {
  const seen: Seen[] = [];
  mockFetch({ results: [] }, seen);
  const response = await searchWorld({
    path: { worldId: "w_test" },
    body: { query: "explores" },
  });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].method, "POST");
  assert.ok(seen[0].url.startsWith("https://worlds.test/"));
  assert.ok(seen[0].url.includes("w_test"));
  assert.equal(seen[0].authorization, "Bearer secret-token");
  assert.deepEqual(response.data, { results: [] });
});

test("queryWorldProvenance posts the subject to the world's provenance path", async () => {
  const seen: Seen[] = [];
  const record = {
    factId: "q2.abc",
    subject: "urn:car",
    predicate: "urn:color",
    object: "blue",
    type: "write",
    writerKeyId: "key_1",
  };
  mockFetch({ records: [record] }, seen);
  const response = await queryWorldProvenance({
    path: { worldId: "w_test" },
    body: { subject: "urn:car", limit: 5 },
  });
  assert.equal(seen[0].method, "POST");
  assert.equal(seen[0].url, "https://worlds.test/worlds/w_test/provenance");
  assert.deepEqual(response.data?.records, [record]);
});

test("a write that the world's shapes refuse returns its violations", async () => {
  const violation = {
    focusNode: "urn:bob",
    path: "urn:name",
    constraint: "MinCount",
    message: "A person needs a name.",
  };
  const body = {
    error: {
      code: "SHACL_VIOLATION",
      message: "The write breaks the world's shapes.",
      violationCount: 1,
      violations: [violation],
    },
  };
  mockFetch(body, [], 422);
  const { data, error, response } = await sparqlWorld({
    path: { worldId: "w_test" },
    body: { query: "INSERT DATA { <urn:bob> a <urn:Person> }" },
  });
  assert.equal(data, undefined);
  assert.equal(response?.status, 422);
  // As in the README: this only compiles while the types include the 422.
  assert.ok(error && "violations" in error.error);
  assert.deepEqual(error.error.violations, [violation]);
});

test("getWorldUsage asks for a window of days and returns the counts", async () => {
  const counts = {
    requests: 12,
    sparqlRuns: 3,
    quadsImported: 40,
    quadsExported: 0,
  };
  const body = {
    worldId: "w_test",
    from: "2026-12-01",
    to: "2026-12-04",
    total: counts,
    days: [{ day: "2026-12-03", ...counts }],
  };
  const seen: Seen[] = [];
  mockFetch(body, seen);
  const { data } = await getWorldUsage({
    path: { worldId: "w_test" },
    query: { from: "2026-12-01", to: "2026-12-04" },
  });
  assert.equal(seen[0].method, "GET");
  assert.equal(
    seen[0].url,
    "https://worlds.test/worlds/w_test/usage?from=2026-12-01&to=2026-12-04",
  );
  assert.equal(data?.total.requests, 12);
  assert.equal(data?.days[0].day, "2026-12-03");
});
