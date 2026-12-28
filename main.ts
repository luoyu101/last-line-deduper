import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Scan backward by bytes, using an open-addressing table with full byte comparisons
// so hash collisions are safe. Compact in place while keeping only last occurrences.

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

for (const name of readdirSync(inputDir)) {
  if (!name.endsWith('.in')) continue;
  const buf = readFileSync(inputDir + '/' + name);
  const n = buf.length;
  let capacity = 1024;
  while (capacity < 524288 && capacity * 8 < n) capacity *= 2;
  let mask = capacity - 1;
  let hashes = new Uint32Array(capacity);
  let starts = new Uint32Array(capacity);
  let lens = new Uint32Array(capacity);
  let count = 0;
  let w = n;

  for (let e = n; e > 0;) {
    let hash = 0x811c9dc5;
    let i = e - 2;
    while (i >= 0 && buf[i] !== 10) {
      hash = Math.imul(hash, 0x01000193) ^ buf[i];
      i--;
    }
    const s = i + 1;
    const len = e - s;
    const key = (Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) | 1) >>> 0;

    let slot = key & mask;
    let step = 0;
    let slotHash = hashes[slot];
    while (slotHash !== 0) {
      if (slotHash === key && lens[slot] === len) {
        let same = true;
        for (let j = 0; j < len - 1; j++) {
          if (buf[starts[slot] + j] !== buf[s + j]) {
            same = false;
            break;
          }
        }
        if (same) break;
      }
      slot = (slot + (++step)) & mask;
      slotHash = hashes[slot];
    }

    if (slotHash === 0 && (count + 1) * 10 > capacity * 9) {
      const oldHashes = hashes;
      const oldStarts = starts;
      const oldLens = lens;
      capacity *= 2;
      mask = capacity - 1;
      hashes = new Uint32Array(capacity);
      starts = new Uint32Array(capacity);
      lens = new Uint32Array(capacity);
      for (let j = 0; j < oldHashes.length; j++) {
        const oldHash = oldHashes[j];
        if (oldHash !== 0) {
          let oldSlot = oldHash & mask;
          let oldStep = 0;
          while (hashes[oldSlot] !== 0) oldSlot = (oldSlot + (++oldStep)) & mask;
          hashes[oldSlot] = oldHash;
          starts[oldSlot] = oldStarts[j];
          lens[oldSlot] = oldLens[j];
        }
      }
      slot = key & mask;
      step = 0;
      slotHash = hashes[slot];
      while (slotHash !== 0) {
        slot = (slot + (++step)) & mask;
        slotHash = hashes[slot];
      }
    }

    if (hashes[slot] === 0) {
      const dest = w - len;
      for (let j = len - 1; j >= 0; j--) buf[dest + j] = buf[s + j];
      hashes[slot] = key;
      starts[slot] = dest;
      lens[slot] = len;
      count++;
      w = dest;
    }
    e = s;
  }

  writeFileSync(outputDir + '/' + name.slice(0, -3) + '.out', buf.subarray(w, n));
}
