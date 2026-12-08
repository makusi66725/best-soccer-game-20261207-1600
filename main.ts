// Senja Futsal entrypoint: hands the game in to the make.fun grader.
//
// What this program does, in order:
//   1. Copies the playable game (game/) and the screenshots (screenshots/) from
//      this repository into the grader's output directory.
//   2. Writes output/dossier.json with the make.fun dossier library, which
//      summarises the game files and screenshots for the judge.
//   3. If the dossier library refuses the entry (a cap is over, a file breaks a
//      rule), prints every refusal it can find and exits with code 1, so the
//      problem is visible in a local run instead of silently shipping.
//
// The grader runs this file with Node 22 and a fresh output directory. Outside
// the grader, MAKEFUN_OUTPUT_DIR stands in for that directory:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally while developing with `node serve.ts`, then open
// http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The caps the scorer enforces on the handed-in entry. These numbers come from
// the competition's gate: at most 4 screenshots of 256 KiB each, a game folder of
// at most 993 entries and 48 MiB, paths under game/ at most 1000 bytes, and the
// dossier text itself capped at 160 KiB. Keep them in step with the gate.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const ENTRY_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const GAME_DIR = join(ENTRY_DIR, 'game');
const SHOTS_DIR = join(ENTRY_DIR, 'screenshots');

function countBytes(n: number): string {
  return n.toLocaleString('en-US');
}

// Walk a directory tree and return every entry under it as a relative path.
function walkTree(dir: string, prefix: string): string[] {
  const found: string[] = [];
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${item.name}` : item.name;
    const full = join(dir, item.name);
    if (item.isDirectory()) found.push(...walkTree(full, rel));
    else found.push(rel);
  }
  return found;
}

// True when the first bytes look like a PNG or a JPEG image.
function looksLikeImage(path: string): boolean {
  const head = readFileSync(path).subarray(0, 8);
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  return png || jpeg;
}

// Every refusal the dossier library would raise for `dir`, one line each. The
// library itself stops at its first refusal; this scan reports all of them so a
// local run shows the whole picture at once. `root` is 'game' or 'screenshots',
// matching the caps keys the library reads.
function findAllRefusals(dir: string, root: 'game' | 'screenshots'): string[] {
  const problems: string[] = [];
  const maxFiles = root === 'game' ? CAPS.game_max_files : CAPS.screenshots.max;
  const maxBytes = root === 'game' ? CAPS.game_max_bytes : undefined;
  const maxPath = root === 'game' ? CAPS.game_path_max_bytes : undefined;

  if (!existsSync(dir)) {
    if (root === 'game') problems.push(`dossier: ${root}/ is missing`);
    return problems;
  }

  const entries = walkTree(dir, '');
  if (maxFiles !== undefined && entries.length > maxFiles) {
    problems.push(`dossier cap: ${root}/ holds ${countBytes(entries.length)} entries, over the cap of ${countBytes(maxFiles)}`);
  }

  let total = 0;
  for (const rel of entries) {
    const full = join(dir, rel);
    const size = lstatSync(full).size;
    total += size;
    if (maxPath !== undefined && Buffer.byteLength(rel, 'utf8') > maxPath) {
      problems.push(`dossier cap: ${root}/${rel} path is ${Buffer.byteLength(rel, 'utf8')} bytes, over the cap of ${countBytes(maxPath)}`);
    }
    if (root === 'screenshots') {
      if (size > CAPS.screenshots.max_bytes) {
        problems.push(`dossier cap: screenshots/${rel} is ${countBytes(size)} bytes, over the cap of ${countBytes(CAPS.screenshots.max_bytes)}`);
      }
      if (!looksLikeImage(full)) {
        problems.push(`dossier: screenshots/${rel} is not a PNG or JPEG image`);
      }
    }
  }
  if (maxBytes !== undefined && total > maxBytes) {
    problems.push(`dossier cap: ${root}/ totals ${countBytes(total)} bytes, over the cap of ${countBytes(maxBytes)}`);
  }

  const indexHtml = join(GAME_DIR, 'index.html');
  if (root === 'game') {
    if (!existsSync(indexHtml)) problems.push('dossier: game/index.html is missing');
    else if (lstatSync(indexHtml).size > 1048576) {
      problems.push(`dossier cap: game/index.html is ${countBytes(lstatSync(indexHtml).size)} bytes, over the cap of 1,048,576`);
    }
  }
  return problems;
}

function handIn(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  // Start from a clean slate so a stale file from an earlier run can never
  // ride along into the graded output.
  const outGame = join(OUTPUT_DIR, 'game');
  const outShots = join(OUTPUT_DIR, 'screenshots');
  rmSync(outGame, { recursive: true, force: true });
  rmSync(outShots, { recursive: true, force: true });
  cpSync(GAME_DIR, outGame, { recursive: true });
  mkdirSync(outShots, { recursive: true });
  if (existsSync(SHOTS_DIR)) cpSync(SHOTS_DIR, outShots, { recursive: true });

  try {
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), buildDossier(OUTPUT_DIR, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const all = [...findAllRefusals(GAME_DIR, 'game'), ...findAllRefusals(SHOTS_DIR, 'screenshots')];
    console.error(all.length > 0 ? all.join('\n') : `dossier: ${err.message}`);
    process.exitCode = 1;
  }
}

handIn();
