// E2E Gate for m7-seo-perf-i18n
// Verifies favicon, OG banner (1200x630), apple-touch-icon (180x180), robots.txt, sitemap.xml,
// JSON-LD Person schema, lazy-splitting of supabase-vendor, Tech Stack usage notes, and ID/EN i18n.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { build } from 'esbuild';
import { techStack } from '../../src/data/portfolio.ts';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function readPngDimensions(filePath: string) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.subarray(0, 8).equals(PNG_SIGNATURE), `Invalid PNG signature: ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

async function bundleAndImport<T>(entryRel: string): Promise<T> {
  const bundled = await build({
    entryPoints: [path.join(ROOT, entryRel)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
  });
  const code = bundled.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return (await import(dataUrl)) as T;
}

describe('m7-seo-perf-i18n: Static SEO assets & image dimensions', () => {
  it('public/ contains favicon, apple-touch-icon (180x180), og-image (1200x630), robots.txt, and sitemap.xml', () => {
    for (const rel of ['favicon.svg', 'apple-touch-icon.png', 'og-image.png', 'robots.txt', 'sitemap.xml']) {
      assert.ok(fs.existsSync(path.join(PUBLIC_DIR, rel)), `Missing public/${rel}`);
    }

    const icon = readPngDimensions(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));
    assert.deepEqual(icon, { width: 180, height: 180 });

    const og = readPngDimensions(path.join(PUBLIC_DIR, 'og-image.png'));
    assert.deepEqual(og, { width: 1200, height: 630 });

    const robots = fs.readFileSync(path.join(PUBLIC_DIR, 'robots.txt'), 'utf8');
    assert.match(robots, /Sitemap:\s*https:\/\/www\.dewaputu\.my\.id\/sitemap\.xml/);

    const sitemap = fs.readFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), 'utf8');
    assert.match(sitemap, /<loc>https:\/\/www\.dewaputu\.my\.id\/<\/loc>/);
  });
});

describe('m7-seo-perf-i18n: Built dist/ SEO tags, HTTP serving & lazy-load split', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const indexPath = path.join(DIST_DIR, 'index.html');
    assert.ok(fs.existsSync(indexPath), 'dist/index.html must exist (run npm run build first)');

    server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
      const rawPath = decodeURIComponent(reqUrl.pathname);
      const safeRel = path.normalize(rawPath).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
      const candidate = path.join(DIST_DIR, safeRel);
      const fileToServe = safeRel && fs.existsSync(candidate) && fs.statSync(candidate).isFile() ? candidate : indexPath;
      const ext = path.extname(fileToServe).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      fs.createReadStream(fileToServe).pipe(res);
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  it('dist/index.html contains OG/Twitter/canonical/icon/JSON-LD and defers supabase-vendor', () => {
    const html = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
    assert.match(html, /rel="icon"[^>]+href="\/favicon\.svg"/);
    assert.match(html, /rel="apple-touch-icon"[^>]+href="\/apple-touch-icon\.png"/);
    assert.match(html, /rel="canonical"[^>]+href="https:\/\/www\.dewaputu\.my\.id\/"/);
    assert.match(html, /property="og:image"[^>]+content="https:\/\/www\.dewaputu\.my\.id\/og-image\.png"/);
    assert.match(html, /name="twitter:card"[^>]+content="summary_large_image"/);

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch, 'Missing JSON-LD script in dist/index.html');
    const jsonLd = JSON.parse(ldMatch[1]) as { '@type'?: string; name?: string };
    assert.equal(jsonLd['@type'], 'Person');
    assert.equal(jsonLd.name, 'Dewa Putu Putra Adnyana');

    assert.equal(
      /rel="modulepreload"[^>]+supabase-vendor/.test(html),
      false,
      'supabase-vendor should not be eagerly modulepreloaded from dist/index.html'
    );
  });

  it('serves all SEO assets with HTTP 200', async () => {
    for (const asset of ['/favicon.svg', '/apple-touch-icon.png', '/og-image.png', '/robots.txt', '/sitemap.xml']) {
      const res = await fetch(`${baseUrl}${asset}`);
      assert.equal(res.status, 200, `Expected 200 for ${asset}`);
    }
  });
});

describe('m7-seo-perf-i18n: Tech Stack usage notes & ID/EN i18n parity', () => {
  it('every techStack item includes non-empty usageId and usageEn', () => {
    assert.ok(techStack.length > 0);
    for (const item of techStack) {
      assert.ok(item.usageId && item.usageId.trim().length > 10, `Missing usageId for ${item.key}`);
      assert.ok(item.usageEn && item.usageEn.trim().length > 10, `Missing usageEn for ${item.key}`);
    }
  });

  it('UI_COPY has key parity across id/en, formats relative time, and translates MiniTerminal', async () => {
    const i18n = await bundleAndImport<{
      UI_COPY: { id: Record<string, unknown>; en: Record<string, unknown> };
      formatRelativeTime: (iso: string, lang: 'id' | 'en') => string;
    }>('src/utils/i18n.ts');

    const idSections = Object.keys(i18n.UI_COPY.id).sort();
    const enSections = Object.keys(i18n.UI_COPY.en).sort();
    assert.deepEqual(enSections, idSections);

    const nowIso = new Date().toISOString();
    assert.equal(i18n.formatRelativeTime(nowIso, 'id'), 'Baru saja');
    assert.equal(i18n.formatRelativeTime(nowIso, 'en'), 'Just now');

    const term = await bundleAndImport<{
      executeTerminalCommand: (raw: string, lang?: 'id' | 'en') => { lines: { text: string }[] };
    }>('src/utils/terminalCommands.ts');
    const enWho = term.executeTerminalCommand('whoami', 'en');
    assert.ok(enWho.lines.some((l) => l.text.includes('Location:')));
    assert.ok(enWho.lines.some((l) => l.text.includes('Focus:')));
  });
});
