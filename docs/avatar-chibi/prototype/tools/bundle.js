// Inlines the avatar catalogue (manifests + textures as data URIs) and the engine sources for self-contained pages.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
function catalogue() {
  const out = {};
  for (const id of fs.readdirSync(path.join(ROOT, 'assets'))) {
    const dir = path.join(ROOT, 'assets', id);
    if (!fs.existsSync(path.join(dir, 'manifest.json'))) continue;
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const files = {};
    for (const f of Object.values(manifest.textures)) files[f] = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
    out[manifest.id] = { manifest, files };
  }
  return out;
}
const engine = () => ['src/recolor.js', 'src/manifest.js', 'src/renderer.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
module.exports = { catalogue, engine };
