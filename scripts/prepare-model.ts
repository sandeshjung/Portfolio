/**
 * One-off: shrink minishlab/potion-base-4M (MIT) into public/model/.
 *
 *   node scripts/prepare-model.ts <dir with model.safetensors + tokenizer.json>
 *
 * Keeps ASCII tokens and quantises the 128-d float vectors to int8.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2]!;
const file = readFileSync(join(dir, 'model.safetensors'));
const headerLen = Number(file.readBigUInt64LE(0));
const header = JSON.parse(file.subarray(8, 8 + headerLen).toString());
const [, tensor] = Object.entries<any>(header).find(([k]) => k !== '__metadata__')!;
if (tensor.dtype !== 'F32') throw new Error(`expected F32, got ${tensor.dtype}`);
const dims: number = tensor.shape[1];
const start = 8 + headerLen + tensor.data_offsets[0];
const at = (row: number, d: number) => file.readFloatLE(start + (row * dims + d) * 4);

const vocab: Record<string, number> = JSON.parse(readFileSync(join(dir, 'tokenizer.json'), 'utf8')).model.vocab;
const keep = Object.entries(vocab).filter(([t]) => /^(##)?[a-z0-9]+$|^[!-~]$/.test(t));

let max = 0;
for (const [, id] of keep) for (let d = 0; d < dims; d++) max = Math.max(max, Math.abs(at(id, d)));

const out = new Int8Array(keep.length * dims);
keep.forEach(([, id], row) => {
  for (let d = 0; d < dims; d++) out[row * dims + d] = Math.round(at(id, d) / max * 127);
});

writeFileSync('public/model/vectors.bin', out);
writeFileSync('public/model/vocab.txt', keep.map(([t]) => t).join('\n'));
console.log(`${keep.length} tokens × ${dims} dims, ${(out.length / 1e6).toFixed(2)} MB`);
