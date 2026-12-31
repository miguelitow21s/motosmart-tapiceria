// Pruebas de la dirección web de los diseños. Correr: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { freeSlug, repeatedNameRefs, SLUG_MAX, toSlug } from "./slug.ts";

test("la dirección sale del nombre, sin tildes ni signos", () => {
  assert.equal(toSlug("BOXER CT 100"), "boxer-ct-100");
  assert.equal(toSlug("  Señorial / Café "), "senorial-cafe");
});

test("una dirección libre no cambia", () => {
  assert.equal(freeSlug("boxer-ct-100", ["boxer-ct", "boxer-s"]), "boxer-ct-100");
  assert.equal(freeSlug("boxer-ct-100", []), "boxer-ct-100");
});

test("sillas con el mismo nombre: la dirección toma el primer número libre", () => {
  assert.equal(freeSlug("boxer-ct-100", ["boxer-ct-100"]), "boxer-ct-100-2");
  assert.equal(freeSlug("boxer-ct-100", ["boxer-ct-100", "boxer-ct-100-2"]), "boxer-ct-100-3");
  assert.equal(freeSlug("boxer-ct-100", ["boxer-ct-100", "boxer-ct-100-3"]), "boxer-ct-100-2");
});

test("con el número no pasa del tope ni queda con dos guiones", () => {
  const long = "a".repeat(SLUG_MAX);
  assert.equal(freeSlug(long, [long]), `${"a".repeat(SLUG_MAX - 2)}-2`);
  const dashed = `${"a".repeat(SLUG_MAX - 3)}-bc`;
  const result = freeSlug(dashed, [dashed]);
  assert.equal(result, `${"a".repeat(SLUG_MAX - 3)}-2`);
  assert.match(result, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("solo llevan referencia los que comparten nombre y marca", () => {
  const refs = repeatedNameRefs([
    { id: "1", brand_id: "auteco", name: "BOXER CT 100", slug: "boxer-ct-100" },
    { id: "2", brand_id: "auteco", name: "Boxer CT 100 ", slug: "boxer-ct-100-2" },
    { id: "3", brand_id: "auteco", name: "Boxer S", slug: "boxer-s" },
    { id: "4", brand_id: "bajaj", name: "BOXER CT 100", slug: "boxer-ct-100" }
  ]);
  assert.deepEqual([...refs], [["1", "boxer-ct-100"], ["2", "boxer-ct-100-2"]]);
});
