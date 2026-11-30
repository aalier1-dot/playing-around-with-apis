const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../server");

test("health endpoint reports the configured server", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, "ok");
  assert.equal(typeof body.server, "string");
  await new Promise((resolve) => server.close(resolve));
});

test("drug safety rejects short searches", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/drug-safety?q=a`);
  assert.equal(response.status, 400);
  await new Promise((resolve) => server.close(resolve));
});

test("drug safety rejects missing searches", async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/drug-safety`);
  assert.equal(response.status, 400);
  await new Promise((resolve) => server.close(resolve));
});
