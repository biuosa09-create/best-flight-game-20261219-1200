// Dawn Patrol hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with the vendored make.fun library, so the dossier is byte for byte the one
// the gate rebuilds.
//
// The output directory itself is never removed: in the grader it is a mount
// point, and removing it would fail. Only the named entries this program owns
// (game/, screenshots/, dossier.json) are cleared, and a read-only copy left
// by an earlier run is made writable first so the second run succeeds too.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function makeWritable(path: string): void {
  let stat;
  try { stat = lstatSync(path); } catch { return; }
  try { chmodSync(path, stat.isDirectory() ? 0o755 : 0o644); } catch { /* best effort */ }
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) makeWritable(join(path, name));
  }
}

function clearEntry(name: string): void {
  const target = join(out, name);
  if (!existsSync(target)) return;
  makeWritable(target);
  rmSync(target, { recursive: true, force: true });
}

// Screenshot pre-flight: the gate wants 3–4 whole PNG/JPEG files, each at
// most 256 KiB. Fail here with a plain message rather than at the gate.
function checkScreenshots(): string[] {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) return ['screenshots/ is missing'];
  const names = readdirSync(dir).filter((n) => !n.startsWith('.')).sort();
  const problems: string[] = [];
  if (names.length < 3 || names.length > 4) {
    problems.push(`screenshots/ holds ${names.length} files, the gate wants 3 or 4`);
  }
  for (const name of names) {
    const path = join(dir, name);
    const size = statSync(path).size;
    if (size > caps.screenshots.max_bytes) {
      problems.push(`${name} is ${size} bytes, over the 256 KiB cap`);
    }
    const head = readFileSync(path).subarray(0, 8);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    if (!isJpeg && !isPng) problems.push(`${name} is neither a JPEG nor a PNG`);
  }
  return problems;
}

const shotProblems = checkScreenshots();
if (shotProblems.length > 0) {
  for (const problem of shotProblems) console.error(`screenshot pre-flight: ${problem}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  for (const name of ['game', 'screenshots', 'dossier.json']) clearEntry(name);

  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
    const shots = readdirSync(join(out, 'screenshots')).sort().join(', ');
    console.log(`hand-in ready: ${gameFiles} game entries, screenshots ${shots}, ` +
      `dossier.json ${dossier.length} bytes`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
