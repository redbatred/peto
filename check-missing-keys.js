const fs = require('fs');
const { execSync } = require('child_process');

const en = JSON.parse(fs.readFileSync('src/i18n/locales/en.json', 'utf8'));
const flat = {};
function flatten(obj, prefix) {
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? prefix + '.' + k : k;
    if (typeof v === 'string') flat[p] = v;
    else flatten(v, p);
  }
}
flatten(en, '');

const out = execSync("find src -name '*.tsx' -o -name '*.ts' | xargs grep -oh \"t('[^']*'\" 2>/dev/null").toString();
const rawKeys = out.match(/t\('([^']+)'/g) || [];
const keys = [...new Set(rawKeys.map(m => m.replace(/t\('/, '').replace(/'$/, '')))];
const missing = keys.filter(k => !flat[k] && !k.includes('{{') && !k.includes('.'));
const missingWithDot = keys.filter(k => !flat[k] && k.includes('.'));

console.log('Missing keys with namespace:', missingWithDot.length);
missingWithDot.forEach(k => console.log(' ', k));
