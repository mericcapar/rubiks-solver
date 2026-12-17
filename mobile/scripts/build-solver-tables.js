// Builds assets/solver-tables.bin: the lookup tables the cubejs solver needs.
//
// cubejs normally builds these tables itself when the app starts (Cube.initSolver()).
// That takes about 3 seconds on a PC, but up to a minute on a phone, so we build
// them once here and ship the result with the app. The phone only loads the file.
//
// Run it again only if the cubejs version changes:
//   node scripts/build-solver-tables.js
//
// File layout (read by src/logic/solverTables.ts):
//   4 bytes: length of the header (a number, little-endian)
//   header:  JSON list of tables: { name, kind, type, rows, cols, offset }
//   data:    the numbers of every table, one after the other

const fs = require("fs");
const path = require("path");
const Cube = require("../src/vendor/cubejs");

const started = Date.now();
Cube.initSolver();
console.log(`Built the tables in ${Date.now() - started} ms`);

// The smallest number type that fits every value of the table.
function typeFor(values) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min >= 0 && max <= 0xffff) return "uint16";
  if (min >= -0x8000 && max <= 0x7fff) return "int16";
  if (min >= 0 && max <= 0xffffffff) return "uint32";
  return "int32";
}

const ARRAYS = { uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array, int32: Int32Array };

const tables = [];
// Move tables: rows of numbers (one row per state, one number per move).
for (const [name, rows] of Object.entries(Cube.moveTables)) {
  const values = rows.flat();
  tables.push({ name, kind: "move", rows: rows.length, cols: rows[0].length, values });
}
// Pruning tables: one long list of numbers.
for (const [name, values] of Object.entries(Cube.pruningTables)) {
  tables.push({ name, kind: "pruning", rows: values.length, cols: 1, values });
}

// Place the tables one after the other. Every table starts at a multiple of 4,
// so the app can read it directly (typed arrays need that).
let offset = 0;
const header = tables.map((t) => {
  const type = typeFor(t.values);
  const entry = { name: t.name, kind: t.kind, type, rows: t.rows, cols: t.cols, offset };
  offset += Math.ceil((t.values.length * ARRAYS[type].BYTES_PER_ELEMENT) / 4) * 4;
  return entry;
});

const data = Buffer.alloc(offset);
tables.forEach((t, i) => {
  const { type, offset: start } = header[i];
  new ARRAYS[type](data.buffer, data.byteOffset + start, t.values.length).set(t.values);
});

// The header is padded with spaces so the data also starts at a multiple of 4.
let json = JSON.stringify(header);
json += " ".repeat((4 - ((4 + json.length) % 4)) % 4);
const size = Buffer.alloc(4);
size.writeUInt32LE(json.length);

const out = path.join(__dirname, "..", "assets", "solver-tables.bin");
fs.writeFileSync(out, Buffer.concat([size, Buffer.from(json), data]));
console.log(`Wrote ${out} (${((4 + json.length + offset) / 1e6).toFixed(1)} MB)`);
