import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  autoFixMyanmarVisualOrder,
  composeMyanmarKeystroke,
  flushMyanmarPreBase,
  NEKO_MYANMAR_STANDARD_VERSION,
  normalizeMyanmarSyllable,
} from "./packages/js/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const vectors = JSON.parse(fs.readFileSync(path.join(__dirname, "vectors/conformance.json"), "utf8"));

assert.equal(NEKO_MYANMAR_STANDARD_VERSION, "1.0.0");

let passed = 0;

for (const v of vectors.normalizeSyllable) {
  const actual = normalizeMyanmarSyllable(v.input);
  assert.equal(actual, v.expected, `${v.id}: normalizeMyanmarSyllable failed`);
  passed++;
}

for (const v of vectors.autoFixVisualOrder) {
  const actual = autoFixMyanmarVisualOrder(v.input);
  assert.equal(actual, v.expected, `${v.id}: autoFixMyanmarVisualOrder failed`);
  passed++;
}

for (const v of vectors.composeKeystrokes) {
  let doc = "";
  let state = { preBase: "" };
  for (const ch of v.keys) {
    const res = composeMyanmarKeystroke(ch, v.lang, v.method, state, doc.slice(-24));
    if (res.replacePrevChars > 0) {
      doc = doc.slice(0, doc.length - res.replacePrevChars);
    }
    doc += res.emit;
    state = res.nextState;
  }
  if (state.preBase) {
    const tail = flushMyanmarPreBase(doc, state.preBase, "");
    doc += tail.emit;
  }
  assert.equal(doc, v.expected, `${v.id}: composeKeystrokes failed`);
  passed++;
}

console.log(`Neko Myanmar Standard v${NEKO_MYANMAR_STANDARD_VERSION}: ${passed}/${passed} conformance vectors passed!`);
