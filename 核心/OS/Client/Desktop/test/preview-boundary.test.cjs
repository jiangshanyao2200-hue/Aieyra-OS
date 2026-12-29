const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function isOutsideFolder(folder, target, pathImpl = path) {
  const rel = pathImpl.relative(folder, target);
  return rel !== '' && (pathImpl.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + pathImpl.sep));
}

test('artifact preview confinement blocks Windows cross-drive escapes and sibling prefix paths', () => {
  const winFolder = 'E:\\workspace\\artifacts';
  // Cross-drive escape: path.win32.relative returns 'C:\\Users\\...' which does not start with '..'.
  assert.equal(isOutsideFolder(winFolder, 'C:\\Users\\alice\\CoreData\\config.json', path.win32), true);
  // Sibling prefix directory must not pass startsWith checks.
  assert.equal(isOutsideFolder(winFolder, 'E:\\workspace\\artifacts2\\index.html', path.win32), true);
  assert.equal(isOutsideFolder(winFolder, 'E:\\workspace\\other.html', path.win32), true);
  // Same folder and nested assets remain allowed.
  assert.equal(isOutsideFolder(winFolder, 'E:\\workspace\\artifacts', path.win32), false);
  assert.equal(isOutsideFolder(winFolder, 'E:\\workspace\\artifacts\\index.html', path.win32), false);
  assert.equal(isOutsideFolder(winFolder, 'E:\\workspace\\artifacts\\sub\\app.js', path.win32), false);
});

test('main.cjs guards cross-drive preview escapes, subframe navigation, and avoids dialogPages window leaks', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'host', 'main.cjs'), 'utf8');
  assert.match(src, /pathMod\.isAbsolute\(rel\)\|\|rel==='\.\.'\|\|rel\.startsWith\('\.\.'\+pathMod\.sep\)/);
  assert.match(src, /preview\.webContents\.on\('will-navigate',guardNavigation\)/);
  assert.match(src, /preview\.webContents\.on\('will-frame-navigate',guardNavigation\)/);
  assert.match(src, /const dialogPages=new WeakMap\(\)/);
});
