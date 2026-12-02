// Loads both exports of the installed package and sends a real request through
// it to a local server. It fails if the request or the parsed result is wrong,
// and prints what it saw as one line of JSON. check-package.ts runs this same
// file on Node.js, Bun and Deno and compares the lines, so it uses only syntax
// and globals that all three have.
//
// Usage: <runtime> package-probe.mjs <package specifier>
import { deepStrictEqual } from "node:assert/strict";
import { createServer } from "node:http";
import process from "node:process";

const base = process.argv[2];
const api = await import(base);
const { default: spec } = await import(`${base}/openapi.json`, {
  with: { type: "json" },
});

const requests = [];
const reply = { results: [{ subject: "urn:car", score: 1 }] };
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const { method, url, headers } = request;
  const { authorization } = headers;
  requests.push({ method, url, authorization, body: JSON.parse(body) });
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(reply));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const config = {
  baseUrl: `http://127.0.0.1:${server.address().port}`,
  auth: "secret-token",
};

// Deno rejects a `client` option on a call (see the README), so only the shared
// client is tried there.
api.client.setConfig(config);
const options = [{}];
if (!("Deno" in globalThis)) {
  options.push({ client: api.createClient(config) });
}
for (const option of options) {
  const { data, error } = await api.searchWorld({
    ...option,
    path: { worldId: "w_test" },
    body: { query: "explores" },
  });
  deepStrictEqual({ data, error }, { data: reply, error: undefined });
  deepStrictEqual(requests.pop(), {
    method: "POST",
    url: "/worlds/w_test/search",
    authorization: "Bearer secret-token",
    body: { query: "explores" },
  });
}
server.closeAllConnections();
server.close();

console.log(
  JSON.stringify({
    exports: Object.keys(api).sort(),
    openapi: [spec.info.title, Object.keys(spec.paths).length],
  }),
);
