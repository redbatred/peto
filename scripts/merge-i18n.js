/* eslint-disable */
// Merges src/i18n/_pending/*.json fragments into the 12 locale files.
// Each fragment: { "<section>": { "<key>": { "en": "...", "es": "...", ... } } }
const fs = require('fs');
const path = require('path');

const LANGS = ['en', 'es', 'fr', 'de', 'it', 'sq', 'tr', 'pl', 'hr', 'el', 'mk', 'cnr'];
const ROOT = path.join(__dirname, '..', 'src', 'i18n');
const LOCALES = path.join(ROOT, 'locales');
const PENDING = path.join(ROOT, '_pending');

if (!fs.existsSync(PENDING)) {
  console.log('No _pending dir; nothing to merge.');
  process.exit(0);
}

const locales = {};
for (const l of LANGS) locales[l] = JSON.parse(fs.readFileSync(path.join(LOCALES, `${l}.json`), 'utf8'));

let added = 0;
const files = fs.readdirSync(PENDING).filter((f) => f.endsWith('.json'));
for (const f of files) {
  const frag = JSON.parse(fs.readFileSync(path.join(PENDING, f), 'utf8'));
  for (const [section, keys] of Object.entries(frag)) {
    for (const [key, byLang] of Object.entries(keys)) {
      for (const l of LANGS) {
        locales[l][section] = locales[l][section] || {};
        locales[l][section][key] = byLang[l] != null ? byLang[l] : byLang.en;
      }
      added++;
    }
  }
  console.log(`merged ${f}`);
}

for (const l of LANGS) {
  fs.writeFileSync(path.join(LOCALES, `${l}.json`), JSON.stringify(locales[l], null, 2) + '\n', 'utf8');
}
console.log(`Done: ${added} keys merged into ${LANGS.length} locales.`);
