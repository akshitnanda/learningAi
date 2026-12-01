/* Build fail-closed static distribution from scripts/public-files.cjs. */
const fs = require('node:fs');
const path = require('node:path');
const { files } = require('./public-files.cjs');

/**
 * Copy only allowlisted public files into outDir, preserving exact file bytes.
 * @param {string} [outDir]
 * @returns {{ outDir: string, count: number }}
 */
function buildStatic(outDir = path.join(__dirname, '..', 'dist')) {
  const root = fs.realpathSync(path.resolve(__dirname, '..'));
  const target = path.resolve(outDir);
  if (target === root || root.startsWith(target + path.sep)) {
    throw new Error('Output directory must not be the repository root or a parent directory.');
  }

  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });

  for (const rel of files) {
    const requested = path.resolve(root, rel);
    const real = fs.realpathSync(requested);
    if (real !== requested || !real.startsWith(root + path.sep)) {
      throw new Error(`Refusing non-canonical public file: ${rel}`);
    }
    const stat = fs.statSync(real);
    if (!stat.isFile()) {
      throw new Error(`Public file is not a regular file: ${rel}`);
    }
    const dest = path.join(target, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(real, dest);
  }

  return { outDir: target, count: files.size };
}

if (require.main === module) {
  const result = buildStatic();
  console.log(`Built static distribution (${result.count} files) in ${path.relative(process.cwd(), result.outDir) || 'dist'}/`);
}

module.exports = { buildStatic };
