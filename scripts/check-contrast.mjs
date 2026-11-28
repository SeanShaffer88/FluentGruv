// scripts/check-contrast.mjs
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHex, contrastRatio, hexTokens } from './lib/color.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && !['--json', '--help'].includes(args[0]))) {
  console.error('Usage: node scripts/check-contrast.mjs [--json|--help]');
  process.exit(2);
}
if (args[0] === '--help') {
  console.log('Usage: node scripts/check-contrast.mjs [--json]\nUse --json for a machine-readable contrast report.');
  process.exit(0);
}
const asJson = args[0] === '--json';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(resolve(root, 'tokens.json'), 'utf8'));
const { pairs } = JSON.parse(readFileSync(resolve(root, 'contrast-pairs.json'), 'utf8'));
const colors = hexTokens(tokens);

let failed = 0;
const rows = [];
const results = [];

for (const { id, fg, bg, min, use } of pairs) {
  const fgHex = colors[fg];
  const bgHex = colors[bg];

  if (!fgHex || !bgHex) {
    results.push({ id, fg, bg, minimum: min, use, status: 'missing', missing: [!fgHex && fg, !bgHex && bg].filter(Boolean) });
    rows.push(`MISSING  ${id.padEnd(34)} unresolved token: ${!fgHex ? fg : bg}`);
    failed++;
    continue;
  }

  const ratio = contrastRatio(parseHex(fgHex), parseHex(bgHex));
  const ok = ratio >= min;
  if (!ok) failed++;
  results.push({ id, fg, bg, fgHex, bgHex, ratio, minimum: min, use, status: ok ? 'pass' : 'fail' });
  rows.push(
    `${ok ? 'PASS' : 'FAIL'}     ${id.padEnd(34)} ${ratio.toFixed(2)}:1  (min ${min})  ${fgHex} on ${bgHex}  — ${use}`
  );
}

if (asJson) {
  console.log(JSON.stringify({ passed: pairs.length - failed, failed, pairs: results }));
  process.exitCode = failed ? 1 : 0;
} else {
  console.log(rows.join('\n'));
  console.log(`\n${pairs.length - failed}/${pairs.length} pairs pass.`);
  if (failed) {
    console.error(`\n${failed} contrast pair(s) below threshold.`);
    process.exitCode = 1;
  }
}
