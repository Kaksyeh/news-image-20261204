// News-image entry: copies the composed front page to the grader's output dir.
// Run locally: MAKEFUN_OUTPUT_DIR=out node main.ts
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const src = new URL('./entry.png', import.meta.url);
mkdirSync(outDir, { recursive: true });
const dst = join(outDir, 'entry.png');
copyFileSync(src, dst);

const { size } = statSync(dst);
if (size > 1048576) {
  console.error(`entry.png is ${size} bytes, over the 1 MiB cap`);
  process.exit(1);
}
// Copy integrity: the output must be the exact file from the repo.
const srcSize = statSync(src).size;
if (size !== srcSize) {
  console.error(`copy mismatch: wrote ${size} bytes, source is ${srcSize}`);
  process.exit(1);
}
const digest = (p: string) =>
  createHash('sha256').update(readFileSync(p)).digest('hex');
if (digest(src.pathname) !== digest(dst)) {
  console.error('copy mismatch: output bytes differ from the source image');
  process.exit(1);
}
const head = readFileSync(dst).subarray(0, 24);
const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const isPng = pngMagic.every((v, i) => head[i] === v) && head.toString('ascii', 12, 16) === 'IHDR';
const w = head.readUInt32BE(16);
const h = head.readUInt32BE(20);
if (!isPng || w > 1024 || h > 1024) {
  console.error(`entry.png failed its self-check (png=${isPng}, ${w}x${h})`);
  process.exit(1);
}
console.log(`wrote ${dst} (${size} bytes, ${w}x${h} PNG)`);
