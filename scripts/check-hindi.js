// Fails when English text shown through the `t` pipe has no Hindi in src/assets/i18n/hi.json.
// Run: node scripts/check-hindi.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const hi = JSON.parse(fs.readFileSync(path.join(root, 'src/assets/i18n/hi.json'), 'utf8'));

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.(html|ts)$/.test(f) && !p.includes('/i18n/')) files.push(p);
  }
})(path.join(root, 'src/app'));

const missing = new Set();
const piped = /(['"])((?:(?!\1)[^\\]|\\.)+)\1\s*\|\s*t\b/g;
// Fixed texts given to ShowpopupService, which translates every popup.
const popup = /\.(?:showSuccess|showError|showWarning|showInfo|showPermissionDenied|showResponsePopup)\(\s*(['"])((?:(?!\1)[^\\]|\\.)+)\1\s*[,)]/g;
const fallback = /\.(?:showApiError|extractApiError)\([^,()]+,\s*(['"])((?:(?!\1)[^\\]|\\.)+)\1\s*\)/g;
const unescape = (s) => s.replace(/\\(['"])/g, '$1');
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(piped)) if (!(unescape(m[2]) in hi)) missing.add(`${path.relative(root, f)}: ${unescape(m[2])}`);
  for (const re of [popup, fallback]) {
    for (const m of src.matchAll(re)) if (!(unescape(m[2]) in hi)) missing.add(`${path.relative(root, f)}: ${unescape(m[2])}`);
  }
}
for (const k of ['Close', 'Something went wrong', "You don't have permission to perform this action."]) {
  if (!(k in hi)) missing.add(`showpopup: ${k}`);
}
// Every {placeholder} in English stays in the Hindi.
for (const [en, h] of Object.entries(hi)) {
  const a = (en.match(/\{\w+\}/g) || []).sort().join();
  const b = (h.match(/\{\w+\}/g) || []).sort().join();
  if (a !== b) missing.add(`placeholders differ: ${en}`);
}
// Menu and dashboard cards are shown with `item.label | t` / `item.subtitle | t`.
const menu = fs.readFileSync(path.join(root, 'src/app/services/access-menu.service.ts'), 'utf8');
for (const m of menu.matchAll(/(?:label|subtitle): '([^']+)'/g)) if (!(m[1] in hi)) missing.add(`access-menu: ${m[1]}`);
const dash = fs.readFileSync(path.join(root, 'src/app/component/dashboard/dashboard.component.ts'), 'utf8');
for (const m of dash.matchAll(/buildStat\('[^']*', '([^']+)'/g)) if (!(m[1] in hi)) missing.add(`dashboard: ${m[1]}`);

if (missing.size) {
  console.error('Missing Hindi in src/assets/i18n/hi.json:\n  ' + [...missing].join('\n  '));
  process.exitCode = 1;
  return;
}
console.log('Hindi phrases complete.');
