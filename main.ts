// EMBER CIRCUIT — entry program for the make.fun best racing game bounty
// (Node 22, standard library only). The game is this directory's game/
// folder: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library and no network request).
// The program hands it in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// makefun anchor 6f624fdef3a3f792bd6a9f7844503e6d822a8ace round 34480910
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      found.push(`dossier: ${path} cannot be read`);
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };
  const walk = (path: string, shown: string, depth: number): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    for (const entry of listing(path, shown)) {
      const child = join(path, entry.name);
      const shownChild = `${shown}/${entry.name}`;
      if (entry.isDirectory()) {
        files += 1;
        const sub = walk(child, shownChild, depth + 1);
        files += sub.files;
        bytes += sub.bytes;
      } else if (entry.isFile()) {
        files += 1;
        let size = 0;
        try {
          size = lstatSync(child).size;
        } catch {
          found.push(`dossier: ${shownChild} cannot be read`);
        }
        bytes += size;
        if (shownChild.length > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          found.push(`dossier cap: ${shownChild} is ${n(shownChild.length)} bytes, over the ${n(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)}-byte path cap`);
        }
      }
    }
    return { files, bytes };
  };
  const game = walk(join(dir, root), root, 0);
  const maxFiles = cap('max_files');
  if (maxFiles !== undefined && game.files > maxFiles) {
    found.push(`dossier cap: ${root}/ holds ${n(game.files)} files, over the ${n(maxFiles)} cap`);
  }
  const maxBytes = cap('max_bytes');
  if (maxBytes !== undefined && game.bytes > maxBytes) {
    found.push(`dossier cap: ${root}/ holds ${n(game.bytes)} bytes, over the ${n(maxBytes)}-byte cap`);
  }
  const index = join(dir, root, 'index.html');
  try {
    const size = lstatSync(index).size;
    if (size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: ${root}/index.html is ${n(size)} bytes, over the ${n(INDEX_HTML_MAX_BYTES)}-byte cap`);
    }
  } catch {
    found.push(`dossier: ${root}/index.html is missing`);
  }
  const shots = join(dir, 'screenshots');
  if (existsSync(shots)) {
    for (const entry of listing(shots, 'screenshots')) {
      if (entry.isFile()) {
        const child = join(shots, entry.name);
        let size = 0;
        let magic = Buffer.alloc(0);
        try {
          size = lstatSync(child).size;
          const fd = openSync(child, 'r');
          try {
            magic = Buffer.alloc(8);
            readSync(fd, magic, 0, 8, 0);
          } finally {
            closeSync(fd);
          }
        } catch {
          found.push(`dossier: screenshots/${entry.name} cannot be read`);
        }
        if (size > (caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES)) {
          found.push(`dossier cap: screenshots/${entry.name} is ${n(size)} bytes, over the ${n(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES)}-byte cap`);
        }
        const isPng = magic.length >= 8 && magic[0] === 0x89 && magic[1] === 0x50 && magic[2] === 0x4e && magic[3] === 0x47;
        const isJpeg = magic.length >= 2 && magic[0] === 0xff && magic[1] === 0xd8;
        if (!isPng && !isJpeg) found.push(`dossier: screenshots/${entry.name} is not a PNG or JPEG`);
      }
    }
  }
  const shotCount = existsSync(shots) ? listing(shots, 'screenshots').filter((e) => e.isFile()).length : 0;
  if (shotCount > (caps.screenshots?.max ?? DOSSIER_MAX_IMAGES)) {
    found.push(`dossier cap: screenshots/ holds ${n(shotCount)} files, over the ${n(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES)} cap`);
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  if (lines.length === 0) lines.push(`dossier: ${err.message}`);
  return lines.join('\n');
}
