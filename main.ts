// Emberkeeper — the hand-in program.
//
// Run by the grader as `node main.ts` from the repository root, twice,
// with a writable /output (or MAKEFUN_OUTPUT_DIR outside the grader).
// It copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
//
// The grader runs as uid 65534 with a read-only repository and a
// root-owned /output mount point, so this program never removes,
// renames or re-modes the output directory itself: it only clears the
// directory's contents, and it widens the modes of anything it copied
// before deleting it (copies keep their source 0444/0555 modes).

import {
  chmodSync,
  cpSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The dossier caps are this competition's gate: 160 KiB of source text,
// at most 4 screenshots of 256 KiB each, game/ at most 993 entries and
// 48 MiB, paths at most 1000 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// Widen every mode under a path so a read-only copied tree can be
// emptied: a directory must be writable to unlink inside it, and a
// read-only file inside a read-only directory cannot be removed.
function makeWritable(path) {
  let st;
  try {
    st = lstatSync(path);
  } catch {
    return;
  }
  if (st.isDirectory()) {
    try {
      chmodSync(path, 0o755);
    } catch {
      // A mode we cannot change is left alone; the delete below reports it.
    }
    let kids;
    try {
      kids = readdirSync(path);
    } catch {
      return;
    }
    for (const kid of kids) makeWritable(join(path, kid));
  } else {
    try {
      chmodSync(path, 0o644);
    } catch {
      // Same: leave it and let the delete report.
    }
  }
}

// Clear the output directory's contents only — never the directory
// itself, which the grader owns and mounts read-only for us.
function clearContents(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    makeWritable(path);
    rmSync(path, { recursive: true, force: true });
  }
}

function countFiles(dir) {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

function main() {
  mkdirSync(outDir, { recursive: true });
  clearContents(outDir);
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), {
    recursive: true,
  });
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const gameFiles = countFiles(join(outDir, 'game'));
  const shots = readdirSync(join(outDir, 'screenshots')).filter(
    (name) => !name.startsWith('.'),
  );
  console.log(
    `emberkeeper: wrote ${outDir} — game/ ${gameFiles} files, ` +
      `screenshots/ ${shots.length} (${shots.join(', ')}), ` +
      `dossier.json ${dossier.length} bytes`,
  );
}

main();
