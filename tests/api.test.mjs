import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { generate, csv } from "../src/wwwroot/generator.mjs";
const c = JSON.parse(
  await readFile(
    new URL("../src/wwwroot/catalog.json", import.meta.url),
    "utf8",
  ),
);
const base = process.env.MOCKFORGE_URL || "http://127.0.0.1:5190";
const api = (q) => fetch(base + "/api/generate?" + q);
test("OpenAPI documents both endpoints", async () => {
  const spec = await (await fetch(base + "/swagger/v1/swagger.json")).json();
  assert.ok(spec.paths["/api/generate"].get);
  assert.ok(spec.paths["/api/schemas"].get);
});
test("schemas agree with the offline catalog", async () =>
  assert.deepEqual(
    await (await fetch(base + "/api/schemas")).json(),
    c.schemas,
  ));
for (const [type, fields] of Object.entries(c.schemas)) {
  test(type + " matches preview for 1000 rows", async () => {
    const rows = await (
      await api("type=" + type + "&seed=2147483647&count=1000")
    ).json();
    assert.deepEqual(rows, generate(c, type, 1000, 2147483647, fields));
  });
  test(type + " CSV escaping and decimal precision", async () => {
    const response = await api("type=" + type + "&seed=0&format=csv&count=100");
    assert.match(response.headers.get("content-type"), /text\/csv/);
    assert.equal(await response.text(), csv(generate(c, type, 100, 0, fields)));
  });
}
test("field selection keeps values and order", async () => {
  const rows = await (await api("seed=42&fields=email,name")).json();
  assert.deepEqual(Object.keys(rows[0]), ["email", "name"]);
  assert.equal(rows[0].name, "Helena Alves");
});
for (const q of [
  "type=custom",
  "count=0",
  "count=1001",
  "seed=-1",
  "seed=2147483648",
  "fields=id,id",
  "fields=bad",
  "format=xml",
  "fields=",
]) {
  test("rejects " + q, async () => assert.equal((await api(q)).status, 400));
}
