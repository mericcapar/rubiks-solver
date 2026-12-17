// The cubejs solver needs big lookup tables. Building them on a phone takes up
// to a minute, so scripts/build-solver-tables.js builds them once on a computer
// and saves them in assets/solver-tables.bin. Here we read that file back.

import Cube from "@/vendor/cubejs";

type TableInfo = {
  name: string;
  kind: "move" | "pruning";
  type: "uint16" | "int16" | "uint32" | "int32";
  rows: number;
  cols: number;
  offset: number; // where the table starts, counted from the end of the header
};

const ARRAYS = { uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array, int32: Int32Array };

// Give cubejs the tables from the file's bytes. After this, Cube#solve() works.
export function setSolverTables(buffer: ArrayBuffer) {
  const headerLength = new DataView(buffer).getUint32(0, true);
  const header: TableInfo[] = JSON.parse(
    String.fromCharCode(...new Uint8Array(buffer, 4, headerLength)),
  );
  const dataStart = 4 + headerLength;

  for (const t of header) {
    // A view on the file's bytes: nothing is copied, so this is fast.
    const values = new ARRAYS[t.type](buffer, dataStart + t.offset, t.rows * t.cols);
    if (t.kind === "pruning") {
      Cube.pruningTables[t.name] = values;
    } else {
      // Move tables are used as table[row][move]: split the numbers into rows.
      const rows = new Array(t.rows);
      for (let r = 0; r < t.rows; r++) rows[r] = values.subarray(r * t.cols, (r + 1) * t.cols);
      Cube.moveTables[t.name] = rows;
    }
  }
}
