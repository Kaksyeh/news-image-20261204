import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const IMAGE_NAME = "entry.png";

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const PNG_IEND_TAIL = Buffer.from([
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

function digestHex(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function checkWholePng(data: Buffer, path: string): void {
  if (data.length < PNG_SIGNATURE.length + PNG_IEND_TAIL.length) {
    throw new Error(`image too short to be a whole PNG: ${path}`);
  }
  if (!data.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    throw new Error(`source is not a PNG (bad signature): ${path}`);
  }
  if (!data.subarray(data.length - PNG_IEND_TAIL.length).equals(PNG_IEND_TAIL)) {
    throw new Error(`source PNG is truncated (no IEND trailer): ${path}`);
  }
}

function run(): number {
  // The image sits next to this script in the repository. Derive its path
  // from this module's own location, never from the working directory: the
  // grader runs the program from / while the repository lives at /bot.
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(scriptDir, IMAGE_NAME);
  if (!existsSync(sourcePath)) {
    console.error(`error: ${IMAGE_NAME} not found next to main.ts (${sourcePath})`);
    return 1;
  }

  const picture = readFileSync(sourcePath);
  try {
    checkWholePng(picture, sourcePath);
  } catch (err) {
    console.error(`error: ${(err as Error).message}`);
    return 1;
  }

  const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(targetDir, { recursive: true });
  const targetPath = join(targetDir, IMAGE_NAME);

  copyFileSync(sourcePath, targetPath);

  // The copy inherits the source's mode, and the grader reads /output as a
  // different user: make the delivered file explicitly world-readable.
  chmodSync(targetPath, 0o644);

  const delivered = readFileSync(targetPath);
  if (delivered.length !== picture.length) {
    console.error(
      `error: size mismatch after copying to ${targetPath} (got ${delivered.length}, expected ${picture.length})`,
    );
    return 1;
  }
  const expectedDigest = digestHex(picture);
  if (digestHex(delivered) !== expectedDigest) {
    console.error(`error: sha256 mismatch after copying to ${targetPath}`);
    return 1;
  }

  console.log(`wrote ${targetPath} (${picture.length} bytes, sha256 ${expectedDigest})`);
  return 0;
}

process.exit(run());
