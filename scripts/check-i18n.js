/* eslint-disable */
// Reports translation keys referenced in code but missing from en.json.
const fs = require('fs');
const cp = require('child_process');
const path = require('path');

const en = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src/i18n/locales/en.json'), 'utf8'));
const has = (k) => {
  const i = k.indexOf('.');
  const section = k.slice(0, i);
  const rest = k.slice(i + 1);
  return en[section] && Object.prototype.hasOwnProperty.call(en[section], rest);
};

// Grep every t('section.key') usage (single or double quotes).
const raw = cp.execSync(
  `grep -rhoE "t\\((['\\"])[a-zA-Z]+\\.[a-zA-Z0-9_]+\\1" src --include=*.tsx --include=*.ts || true`,
  { cwd: path.join(__dirname, '..'), maxBuffer: 1 << 24 },
).toString();

const keys = [...new Set(
  raw.split('\n')
    .map((l) => { const m = l.match(/t\((['"])([a-zA-Z]+\.[a-zA-Z0-9_]+)\1/); return m && m[2]; })
    .filter(Boolean),
)];

// account for plural suffixes: key referenced as `key` may exist as key_one/key_other
const hasPlural = (k) => has(k) || has(k + '_one') || has(k + '_other');

const missing = keys.filter((k) => !hasPlural(k));
const bySection = {};
for (const k of missing) { const s = k.split('.')[0]; (bySection[s] = bySection[s] || []).push(k); }

for (const s of Object.keys(bySection).sort()) {
  console.log(`\n[${s}] ${bySection[s].length} missing:`);
  console.log('  ' + bySection[s].sort().join('\n  '));
}
console.log(`\nTOTAL referenced: ${keys.length}  MISSING: ${missing.length}`);
