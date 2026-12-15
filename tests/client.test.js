import { test } from "node:test";
import assert from "node:assert/strict";
import { keys, encrypt, decrypt, empty, shift, totals } from "../web/vault.js";
test("calendar boundaries", () => {
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
  assert.equal(shift("2025-01-01", -1), "2024-12-31");
});
test("count only recorded days and completions", () => {
  const book = empty();
  book.days = { "2026-01-01": 0, "2025-12-23": 4 };
  book.items = [
    { kind: "Goals", done: "2026-01-01" },
    { kind: "Goals" },
    { kind: "Habits", checks: ["2025-12-31", "2025-12-24"] },
    { kind: "Journal", date: "2026-01-01" },
  ];
  assert.deepEqual(totals(book, "2026-01-01"), [1, 1, 1, 1, 0, 0]);
});
test("vault randomizes ciphertext and rejects changes", async () => {
  const pass = "synthetic-test-only",
    pair = await keys(pass),
    value = { note: "confidential" };
  const first = await encrypt(value, pair);
  assert.notEqual(first, await encrypt(value, pair));
  assert.ok(!first.includes(value.note));
  assert.deepEqual((await decrypt(first, pass)).book, value);
  await assert.rejects(decrypt(first, "incorrect"));
  const box = JSON.parse(first);
  box.cipher = (box.cipher.startsWith("a") ? "b" : "a") + box.cipher.slice(1);
  await assert.rejects(decrypt(JSON.stringify(box), pass));
});
