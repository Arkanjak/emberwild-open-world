// AURELIA VALE — entry builder.
// Copies game/ and screenshots/ into the output directory and writes dossier.json
// via the vendored buildDossier. Deterministic: sorted walks, fixed caps, and the
// dossier builder emits canonical JSON, so two runs are byte-identical.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const here = import.meta.dirname;
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

mkdirSync(out, { recursive: true });
for (const dir of ['game', 'screenshots']) {
  rmSync(join(out, dir), { recursive: true, force: true });
  cpSync(join(here, dir), join(out, dir), { recursive: true });
}

const dossier = buildDossier(here, {
  text_max_bytes: 262144,
  screenshots: { max: 4, max_bytes: 900000 },
  game_max_files: 64,
  game_max_bytes: 4 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`aurelia-vale: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${out}`);
