// Builds out/avatar-lab-v3.html: engine, test catalogue and reference thumbnails inlined in one page.
const fs = require('fs');
const path = require('path');
const B = require('../tools/bundle.js');
const refs = {};
for (const f of fs.readdirSync(path.join(__dirname, 'ref'))) refs[f.replace('.png', '')] = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'ref', f)).toString('base64');
const html = fs.readFileSync(path.join(__dirname, 'lab.html'), 'utf8')
  .replace('/*ENGINE*/', () => B.engine()).replace('/*CATALOG*/', () => JSON.stringify(B.catalogue())).replace('/*REFS*/', () => JSON.stringify(refs));
fs.mkdirSync(path.join(__dirname, '..', 'out'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'out', 'avatar-lab-v3.html'), html);
console.log(`avatar-lab-v3.html ${(html.length / 1024).toFixed(0)} KB`);
