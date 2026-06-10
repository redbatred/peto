const fs = require('fs');
const raw = fs.readFileSync('src/i18n/locales/en.json', 'utf8');
const lines = raw.split('\n');
const keyPattern = /^\s+"(\w+)":/;
const seen = {};
const dupes = [];
lines.forEach((line, i) => {
  const m = line.match(keyPattern);
  if (m) {
    const key = m[1];
    if (seen[key]) dupes.push(key + ' at lines: ' + seen[key] + ', ' + (i+1));
    else seen[key] = i+1;
  }
});
console.log('Duplicate keys:', dupes.length);
dupes.forEach(d => console.log(d));
