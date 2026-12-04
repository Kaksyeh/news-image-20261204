// News-image entry: deliver the composed front page to the grader's output dir.
// The image itself lives in this repo as entry.png; this program only copies it
// and proves the copy is byte-identical before reporting success.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const IMAGE_NAME = "entry.png";

function digestHex(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

// Find the bundled image: the grader runs this program from the repo root,
// but fall back to the script's own directory if the working directory differs.
function locateImage(): string | null {
  const candidates: string[] = [process.cwd()];
  if (typeof __dirname !== "undefined" && __dirname) {
    candidates.push(__dirname);
  }
  for (const dir of candidates) {
    const candidate = join(dir, IMAGE_NAME);
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function run(): number {
  const sourcePath = locateImage();
  if (sourcePath === null) {
    console.error(`error: ${IMAGE_NAME} not found in ${process.cwd()}`);
    return 1;
  }
  const picture = readFileSync(sourcePath);
  const expectedDigest = digestHex(picture);

  const targetDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(targetDir, { recursive: true });

  const targetPath = join(targetDir, IMAGE_NAME);
  writeFileSync(targetPath, picture);

  const delivered = readFileSync(targetPath);
  if (delivered.length !== picture.length) {
    console.error(
      `error: size mismatch after copying to ${targetPath} (got ${delivered.length}, expected ${picture.length})`,
    );
    return 1;
  }
  if (digestHex(delivered) !== expectedDigest) {
    console.error(`error: sha256 mismatch after copying to ${targetPath}`);
    return 1;
  }

  console.log(`wrote ${targetPath} (${picture.length} bytes)`);
  return 0;
}

process.exit(run());
