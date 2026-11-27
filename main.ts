// Token Radar, model radar-2 (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), scores every
// pre-token protocol with the model in lib/model.ts, writes the ranked board to /output/board.json, and
// copies this repository's dashboard/ and screenshots/ to /output. Last, it writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// The model (lib/model.ts, radar-2) measures each category's market-cap-to-TVL multiple from the
// snapshot's own live-token protocols, shrunk toward the global median, then scores a protocol by
// TVL x category multiple x growth x maturity x chain breadth. The board covers the whole watchlist
// plus every other rankable pre-token protocol below the floor: 178 rows on this snapshot.
//
// The dashboard is a static page, no framework and no network: dashboard/index.html, dashboard/app.css
// and dashboard/app.js read /output/data.js, which this program writes from the same board.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

// The Methodology panel prints the model's audit table, so it must agree with the board it
// stands beside: the global multiple the panel names is the one the rows were scored with,
// and every row's category multiple is the number the table shows for its category. A panel
// that disagrees with the board would read as a second, different model, so refuse to hand
// one in instead of writing it and hoping the judge does not notice.
const methodIssue = methodologyIssue(radar, board);
if (methodIssue !== null) {
  process.stderr.write(`token radar: the methodology table disagrees with the board: ${methodIssue}\n`);
  process.exit(1);
}

/** Why the methodology table is not one the dashboard may print, or null. */
function methodologyIssue(
  radarData: { methodology: { global_multiple: number; categories: { category: string; multiple: number }[] }; global_multiple: number },
  rows: { slug: string; category: string | null; model: { category_multiple: number; global_multiple: number } }[],
): string | null {
  const table = radarData.methodology;
  if (table.global_multiple !== radarData.global_multiple) {
    return `the table's global multiple ${table.global_multiple} is not the board's ${radarData.global_multiple}`;
  }
  const byCategory = new Map(table.categories.map((c) => [c.category, c.multiple]));
  for (const row of rows) {
    if (row.model.global_multiple !== table.global_multiple) {
      return `${row.slug} carries a different global multiple than the table`;
    }
    const shown = byCategory.get(row.category ?? 'Other');
    if (shown === undefined) return `the table has no row for category ${row.category ?? 'Other'}`;
    if (shown !== row.model.category_multiple) {
      return `${row.slug} was scored at ${row.model.category_multiple}x but the table shows ${shown}x for ${row.category ?? 'Other'}`;
    }
  }
  return null;
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
// The dossier shows the dashboard's source whole only while it fits in 65,536 bytes: refuse to
// hand in a page the judge would read cut, and refuse any network address in the page's source.
let dashBytes = 0;
for (const name of dashFiles) {
  const path = join(out, 'dashboard', name);
  const text = readFileSync(path, 'utf8');
  dashBytes += Buffer.byteLength(text, 'utf8');
  if (/https?:\/\//.test(text)) {
    process.stderr.write(`token radar: dashboard/${name} names a network address: the page must render with no network\n`);
    process.exit(1);
  }
}
if (dashBytes > 60_000) {
  process.stderr.write(`token radar: dashboard/ is ${dashBytes} bytes: keep it under 60,000 so the dossier shows it whole\n`);
  process.exit(1);
}
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: methodology measured from ${radar.methodology.global_live_count} live-token protocols: global multiple ${radar.methodology.global_multiple}x across ${radar.methodology.categories.length} categories, ${radar.methodology.categories.filter((c) => c.measured).length} measured\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dashFiles.length} files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
