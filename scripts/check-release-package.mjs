/**
 * Unnori 通用真实 .tgz 发布包验收脚本（零第三方依赖）。
 * 用法：node scripts/check-release-package.mjs <path-to-packed.tgz>
 *
 * 核验项：
 * 1. cortico 不在 dependencies 中；
 * 2. package.json 声明的入口、icon、describe、webUiClient/Style 与必带文档均在包内且非空；
 * 3. webUiClient/Style 采用 12 位 SHA-256 哈希命名，且内容哈希与文件名一致；
 * 4. 包内 TS/JS 文件的所有相对 import 目标均完整打包；
 * 5. 包内不混入 .tgz / .log / .env / data/ / screenshots/ 等冗余或私密文件；
 * 6. 检查实际图标子集、「樱夜来信」双尺寸配对、各套许可与根目录资产声明。
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { posix as path } from 'node:path';
import { gunzipSync } from 'node:zlib';

const tgzPath = process.argv[2];
if (!tgzPath) {
  console.error('Usage: node scripts/check-release-package.mjs <packed.tgz>');
  process.exit(2);
}

function readTarGz(filePath) {
  const buf = gunzipSync(readFileSync(filePath));
  const entries = new Map();
  let offset = 0;
  while (offset + 512 <= buf.length) {
    const header = buf.subarray(offset, offset + 512);
    if (header.every((b) => b === 0)) break;
    const rawName = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '');
    const fullName = (prefix ? `${prefix}/${rawName}` : rawName).replace(/^\.\//, '');
    const sizeOct = header.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim();
    const typeFlag = header[156];
    const size = sizeOct ? Number.parseInt(sizeOct, 8) : 0;
    const dataStart = offset + 512;
    const dataEnd = dataStart + size;
    if (typeFlag === 0 || typeFlag === 48) {
      const rel = fullName.replace(/^package\//, '');
      entries.set(rel, buf.subarray(dataStart, dataEnd));
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }
  return entries;
}

const files = readTarGz(tgzPath);
const errors = [];
const requireNonEmpty = (relPath, label) => {
  const normalized = String(relPath).replace(/^\.\//, '');
  const data = files.get(normalized);
  if (!data) errors.push(`Missing ${label}: ${normalized}`);
  else if (data.byteLength === 0) errors.push(`Empty ${label}: ${normalized}`);
  return data;
};

const pkgBytes = requireNonEmpty('package.json', 'manifest');
if (!pkgBytes) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const pkg = JSON.parse(pkgBytes.toString('utf8'));
if (pkg.dependencies && Object.prototype.hasOwnProperty.call(pkg.dependencies, 'cortico')) {
  errors.push('cortico must stay in devDependencies, never in dependencies');
}
if (pkg.main) requireNonEmpty(pkg.main, 'main entry');
if (pkg.cortico?.icon) requireNonEmpty(pkg.cortico.icon, 'cortico.icon');
if (pkg.cortico?.describe) requireNonEmpty(pkg.cortico.describe, 'cortico.describe');

for (const doc of ['README.md', 'README_en.md', 'CHANGELOG.md', 'ASSETS_LICENSE.md', 'LICENSE']) {
  requireNonEmpty(doc, 'release doc');
}

for (const field of ['webUiClient', 'webUiStyle']) {
  const rel = pkg.cortico?.[field];
  if (!rel) continue;
  const data = requireNonEmpty(rel, `cortico.${field}`);
  const hashMatch = /^dist\/webui-([a-f0-9]{12})\.(?:js|css)$/.exec(rel);
  if (!hashMatch) {
    errors.push(`cortico.${field} must use 12-hex content hash naming: ${rel}`);
  } else if (data) {
    const actual = createHash('sha256').update(data.toString('utf8').replace(/\r\n?/g, '\n'), 'utf8').digest('hex').slice(0, 12);
    if (actual !== hashMatch[1]) {
      errors.push(`Hash mismatch for ${rel}: filename=${hashMatch[1]}, actual=${actual}`);
    }
  }
}

for (const rel of files.keys()) {
  if (
    /\.(?:tgz|log|bak|tmp)$/i.test(rel) ||
    /(?:^|\/)\.env(?:\.|$)/i.test(rel) ||
    /^(?:data|scratch)\//.test(rel) ||
    /(?:^|\/)screenshots\//i.test(rel)
  ) {
    errors.push(`Forbidden artifact leaked into tarball: ${rel}`);
  }
}

const iconSvgDirs = new Set();
const noriStems = new Set();
const bundledNori = new Set();
const compiledNori = new Set();
for (const [rel, data] of files) {
  if (/^assets\/icons\/.+\.svg$/i.test(rel)) {
    iconSvgDirs.add(path.dirname(rel));
  }
  const nori = /^(.*\/(nori-[a-z0-9-]+?))(?:-mini)?\.svg$/.exec(rel);
  if (nori) {
    iconSvgDirs.add(path.dirname(rel));
    noriStems.add(nori[1]);
    bundledNori.add(nori[2]);
  }
  if (/\.[cm]?[jt]s$/.test(rel)) {
    for (const match of data.toString('utf8').matchAll(/["'](nori-[a-z0-9-]+)["']\s*:\s*\{\s*["']?std["']?\s*:/g)) {
      compiledNori.add(match[1]);
    }
  }
}
if (iconSvgDirs.size || compiledNori.size) requireNonEmpty('ASSETS_LICENSE.md', 'asset notice');
for (const id of compiledNori) {
  if (!bundledNori.has(id)) errors.push(`Missing bundled Nori SVG pair for compiled icon: ${id}`);
}
for (const stem of noriStems) {
  requireNonEmpty(`${stem}.svg`, 'Nori standard SVG');
  requireNonEmpty(`${stem}-mini.svg`, 'Nori mini SVG');
}
for (const dir of iconSvgDirs) {
  const notice = files.get(`${dir}/LICENSE.txt`) ?? files.get(`${dir}/LICENSE`);
  if (!notice?.length) {
    errors.push(`Missing or empty icon license alongside bundled SVG icons in ${dir}/`);
  } else if (dir === 'assets/icons/nori' && !/^LicenseRef-Unnori-Icons-1\.0$/m.test(notice.toString('utf8'))) {
    errors.push(`Expected the unified Sakura Night Letters Icon License 1.0 in ${dir}/LICENSE.txt`);
  }
}

const importRe = /(?:^|[\s;])(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/gm;
for (const [rel, data] of files.entries()) {
  if (!/\.(?:ts|mts|js|mjs)$/.test(rel) || rel.startsWith('dist/')) continue;
  const text = data.toString('utf8');
  for (const m of text.matchAll(importRe)) {
    const spec = m[1] || m[2];
    if (!spec) continue;
    const resolved = path.normalize(path.join(path.dirname(rel), spec));
    const candidates = [resolved, `${resolved}.ts`, `${resolved}.js`, path.join(resolved, 'index.ts'), path.join(resolved, 'index.js')];
    if (!candidates.some((c) => files.has(c))) {
      errors.push(`Broken relative import in ${rel}: ${spec} -> ${resolved}`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Release package check failed (${errors.length} issue(s)):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Release package OK: ${pkg.name}@${pkg.version} (${files.size} files)`);
