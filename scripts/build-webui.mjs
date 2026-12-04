/**
 * Unnori 标准内容哈希 WebUI 构建脚本。
 *
 * 宿主按 package version + basename 对扩展 WebUI 资产缓存一年；
 * 12 位 SHA-256 内容哈希文件名可彻底规避旧缓存，无需改动宿主代码。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const entryTs = new URL('src/webui/client.ts', root);
const entryCss = new URL('src/webui/style.css', root);
const distDir = new URL('dist/', root);

const normalizeLf = (text) => text.replace(/\r\n?/g, '\n');
const digest12 = (text) => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 12);

async function compileClient() {
  const esbuild = await import('esbuild');
  const result = await esbuild.build({
    absWorkingDir: fileURLToPath(root),
    entryPoints: ['src/webui/client.ts'],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: ['chrome120'],
    sourcemap: false,
    external: ['cortico', 'cortico/*'],
    loader: { '.css': 'empty' },
  });
  const jsFile = result.outputFiles.find((f) => f.path.endsWith('.js')) ?? result.outputFiles[0];
  if (!jsFile) throw new Error('esbuild produced no JavaScript output');
  const output = normalizeLf(jsFile.text);
  if (/\bfrom\s*['"]cortico(?:\/|['"])/.test(output) || /\bimport\s*\(\s*['"]cortico(?:\/|['"])/.test(output)) {
    throw new Error('Browser bundle must not contain runtime imports from cortico/* (use import type only)');
  }
  return output;
}

const jsText = await compileClient();
const cssText = existsSync(entryCss) ? normalizeLf(readFileSync(entryCss, 'utf8')) : '';

const jsName = `webui-${digest12(jsText)}.js`;
const cssName = cssText ? `webui-${digest12(cssText)}.css` : null;

mkdirSync(distDir, { recursive: true });
writeFileSync(new URL(jsName, distDir), jsText, 'utf8');
if (cssName) writeFileSync(new URL(cssName, distDir), cssText, 'utf8');

const manifestPath = new URL('package.json', root);
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.cortico = manifest.cortico ?? {};
manifest.cortico.webUiClient = `dist/${jsName}`;
if (cssName) manifest.cortico.webUiStyle = `dist/${cssName}`;
else delete manifest.cortico.webUiStyle;

if (Array.isArray(manifest.files)) {
  manifest.files = manifest.files.filter((p) => p !== 'dist' && !p.startsWith('dist/'));
  const distEntries = cssName ? [manifest.cortico.webUiClient, manifest.cortico.webUiStyle] : [manifest.cortico.webUiClient];
  const insertAt = manifest.files.indexOf('src') >= 0 ? manifest.files.indexOf('src') + 1 : 1;
  manifest.files.splice(insertAt, 0, ...distEntries);
}

const tmpManifest = new URL('package.json.webui-tmp', root);
writeFileSync(tmpManifest, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
renameSync(tmpManifest, manifestPath);

for (const name of readdirSync(distDir)) {
  if (/^webui-.*\.(?:js|css)$/.test(name) && name !== jsName && name !== cssName) {
    unlinkSync(new URL(name, distDir));
  }
}

console.log(`Built dist/${jsName}${cssName ? ` and dist/${cssName}` : ''}`);
