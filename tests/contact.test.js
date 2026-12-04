import test from "node:test";
import assert from "node:assert/strict";
import { vcard, CONTACT_NAME } from "../src/contact.js";

test("contato da capela: nome pedido pelo Douglas e número com DDD", () => {
  const v = vcard("5544999887766");
  assert.equal(CONTACT_NAME, "Dizimo Capela Nossa Senhora Aparecida");
  assert.match(v, /^BEGIN:VCARD\r\nVERSION:3\.0\r\n/);
  assert.match(v, /\r\nFN:Dizimo Capela Nossa Senhora Aparecida\r\n/);
  assert.match(v, /\r\nTEL;TYPE=CELL:\+55 44 99988-7766\r\n/);
  assert.equal(vcard("44999887766"), null);
  assert.equal(vcard(null), null);
});
