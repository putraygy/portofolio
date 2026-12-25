// E2E Gate for m0-bootstrap
// Verifies built SPA + Vercel rewrite fallback over a real local HTTP server,
// portfolio data/asset integrity, and storageService.ts flows.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { build } from 'esbuild';
import { educationList, experienceList } from '../../src/data/experience.ts';
import { achievements, certificates, projects, techMap, techStack } from '../../src/data/portfolio.ts';
import { profile } from '../../src/data/profile.ts';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const PUBLIC_DIR = path.join(ROOT, 'public');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
};

function createLocalStorageShim() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe('m0-bootstrap: Built SPA & Vercel rewrite smoke (dist/)', () => {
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

      let fileToServe = indexPath;
      if (safeRel && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        fileToServe = candidate;
      }

      const ext = path.extname(fileToServe).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      fs.createReadStream(fileToServe).pipe(res);
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string', 'HTTP server must bind to a TCP port');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('vercel.json configures catch-all SPA rewrite to /index.html', () => {
    const vercelPath = path.join(ROOT, 'vercel.json');
    assert.ok(fs.existsSync(vercelPath), 'vercel.json must exist');
    const cfg = JSON.parse(fs.readFileSync(vercelPath, 'utf8')) as {
      rewrites?: { source: string; destination: string }[];
    };
    const hasCatchAll = cfg.rewrites?.some(
      (rule) => rule.source === '/(.*)' && rule.destination === '/index.html'
    );
    assert.ok(hasCatchAll, 'vercel.json must rewrite /(.*) to /index.html');
  });

  it('serves GET / with root mount and reachable JS/CSS bundle assets', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<div id="root">/);

    const assetRefs = Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g), (m) => m[1]);
    assert.ok(assetRefs.length >= 2, 'index.html should reference built JS/CSS assets');

    for (const assetPath of assetRefs) {
      const assetRes = await fetch(`${baseUrl}${assetPath}`);
      assert.equal(assetRes.status, 200, `Expected 200 for built asset ${assetPath}`);
    }
  });

  it('serves SPA fallback for /project/ud-surya-grafika-company-profile and static assets', async () => {
    const routeRes = await fetch(`${baseUrl}/project/ud-surya-grafika-company-profile`);
    assert.equal(routeRes.status, 200);
    const routeHtml = await routeRes.text();
    assert.match(routeHtml, /<div id="root">/);

    const imgRes = await fetch(`${baseUrl}/assets/profile.jpg`);
    assert.equal(imgRes.status, 200);
    assert.match(imgRes.headers.get('content-type') ?? '', /^image\/jpeg/);

    const projImgRes = await fetch(`${baseUrl}/assets/project-surya-grafika.png`);
    assert.equal(projImgRes.status, 200);
    assert.match(projImgRes.headers.get('content-type') ?? '', /^image\/png/);

    const suryaKasRouteRes = await fetch(`${baseUrl}/project/suryakas`);
    assert.equal(suryaKasRouteRes.status, 200);
    const suryaKasHtml = await suryaKasRouteRes.text();
    assert.match(suryaKasHtml, /<div id="root">/);

    const suryaKasImgRes = await fetch(`${baseUrl}/assets/project-suryakas.png`);
    assert.equal(suryaKasImgRes.status, 200);
    assert.match(suryaKasImgRes.headers.get('content-type') ?? '', /^image\/png/);
  });
});

describe('m0-bootstrap: Portfolio data & asset integrity', () => {
  it('has unique, URL-safe project slugs and valid techStack keys', () => {
    assert.ok(projects.length > 0, 'projects list should not be empty');
    const seen = new Set<string>();
    for (const project of projects) {
      assert.match(project.slug, /^[a-z0-9-]+$/, `Invalid slug: ${project.slug}`);
      assert.ok(!seen.has(project.slug), `Duplicate project slug: ${project.slug}`);
      seen.add(project.slug);
      for (const techKey of project.techStack) {
        assert.ok(techKey in techMap, `Unknown techStack key "${techKey}" in project "${project.slug}"`);
      }
    }
    assert.equal(techStack.length, Object.keys(techMap).length);

    const suryaKas = projects.find((p) => p.slug === 'suryakas');
    assert.ok(suryaKas, 'suryakas project must exist');
    assert.equal(suryaKas.isPrivate, true);
    assert.equal(suryaKas.liveUrl, '');
    assert.equal(suryaKas.repoUrl, '');
  });

  it('references existing local asset files under public/', () => {
    const urls = new Set<string>([
      profile.portraitMain,
      profile.portraitAlt,
      ...educationList.map((e) => e.logo),
      ...experienceList.map((e) => e.logo),
      ...projects.map((p) => p.image),
      ...certificates.map((c) => c.image),
      ...achievements.map((a) => a.image),
    ]);

    for (const url of urls) {
      if (!url.startsWith('/assets/')) continue;
      const diskPath = path.join(PUBLIC_DIR, url.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing asset on disk for ${url}`);
    }
  });

  it('keeps Education entries without descriptions and Experience entries concise', () => {
    assert.ok(educationList.length > 0, 'educationList should not be empty');
    for (const item of educationList) {
      assert.equal(item.description, undefined, `Education entry ${item.id} should not include description`);
    }

    assert.ok(experienceList.length > 0, 'experienceList should not be empty');
    for (const item of experienceList) {
      assert.ok(
        item.description && item.description.trim().length > 0,
        `Experience entry ${item.id} should have a concise description`
      );
    }
  });
});

describe('m0-bootstrap: storageService.ts end-to-end flows', () => {
  let service: {
    submitContactMessage: (p: { name: string; email: string; message: string }) => Promise<{
      id: string;
      name: string;
      email: string;
      message: string;
      createdAt: string;
    }>;
    getComments: () => Promise<
      { id: string; author: string; message: string; isAdmin?: boolean; likes: number; likedByMe?: boolean }[]
    >;
    addComment: (p: { author: string; message: string }) => Promise<{
      id: string;
      author: string;
      message: string;
      likes: number;
      likedByMe?: boolean;
    }>;
    toggleCommentLike: (
      id: string
    ) => Promise<{ id: string; likes: number; likedByMe?: boolean }[]>;
    formatRelativeTimeId: (isoString: string) => string;
  };
  let storageShim: ReturnType<typeof createLocalStorageShim>;

  before(async () => {
    storageShim = createLocalStorageShim();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: storageShim },
      configurable: true,
      writable: true,
    });

    const bundled = await build({
      entryPoints: [path.join(ROOT, 'src/services/storageService.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
    });

    const code = bundled.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    service = (await import(dataUrl)) as typeof service;
  });

  after(() => {
    Reflect.deleteProperty(globalThis, 'window');
  });

  it('submitContactMessage trims input, persists to localStorage, and rejects blank payloads', async () => {
    storageShim.clear();
    const saved = await service.submitContactMessage({
      name: '  Budi Santoso  ',
      email: '  budi@example.com ',
      message: '  Halo, tertarik kolaborasi!  ',
    });
    assert.equal(saved.name, 'Budi Santoso');
    assert.equal(saved.email, 'budi@example.com');
    assert.equal(saved.message, 'Halo, tertarik kolaborasi!');

    const persisted = JSON.parse(storageShim.getItem('portfolio_contact_messages') ?? '[]') as { id: string }[];
    assert.equal(persisted.length, 1);
    assert.equal(persisted[0].id, saved.id);

    await assert.rejects(
      () => service.submitContactMessage({ name: '   ', email: 'a@b.com', message: 'hi' }),
      /lengkapi nama, email, dan pesan/i
    );
  });

  it('guestbook starts empty, purges legacy dummy keys, prepends new comments, toggles likes, and rejects empty input', async () => {
    storageShim.clear();
    storageShim.setItem(
      'portfolio_guestbook_comments',
      JSON.stringify([{ id: 'seed-admin-1', author: 'Raka Pratama', message: 'dummy', likes: 24 }])
    );
    storageShim.setItem('portfolio_liked_comments', JSON.stringify(['seed-admin-1']));

    const initial = await service.getComments();
    assert.equal(initial.length, 0);
    assert.equal(storageShim.getItem('portfolio_guestbook_comments'), null);
    assert.equal(storageShim.getItem('portfolio_liked_comments'), null);

    const added = await service.addComment({ author: 'Tester', message: 'Keren sekali!' });
    assert.equal(added.author, 'Tester');
    assert.equal(added.likes, 0);
    assert.equal(added.likedByMe, false);

    const afterFirst = await service.getComments();
    assert.equal(afterFirst.length, 1);
    assert.equal(afterFirst[0].id, added.id);

    const second = await service.addComment({ author: 'Pengunjung', message: 'Mantap!' });
    const afterSecond = await service.getComments();
    assert.equal(afterSecond.length, 2);
    assert.equal(afterSecond[0].id, second.id);
    assert.equal(afterSecond[1].id, added.id);

    const likedOnce = await service.toggleCommentLike(added.id);
    const entryAfterLike = likedOnce.find((c) => c.id === added.id);
    assert.equal(entryAfterLike?.likes, 1);
    assert.equal(entryAfterLike?.likedByMe, true);

    const unliked = await service.toggleCommentLike(added.id);
    const entryAfterUnlike = unliked.find((c) => c.id === added.id);
    assert.equal(entryAfterUnlike?.likes, 0);
    assert.equal(entryAfterUnlike?.likedByMe, false);

    await assert.rejects(
      () => service.addComment({ author: '', message: '   ' }),
      /tidak boleh kosong/i
    );
  });

  it('formatRelativeTimeId returns Indonesian label for current timestamp', () => {
    assert.equal(service.formatRelativeTimeId(new Date().toISOString()), 'Baru saja');
  });
});

describe('m0-bootstrap: spotifyEmbed helper & playlist config', () => {
  let helper: {
    extractSpotifyUri: (urlOrUri: string) => string | null;
    formatDurationMs: (ms: number) => string;
    clampProgressPercent: (positionMs: number, durationMs: number) => number;
    isPreviewDuration: (durationMs: number) => boolean;
  };

  before(async () => {
    const bundled = await build({
      entryPoints: [path.join(ROOT, 'src/utils/spotifyEmbed.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
    });

    const code = bundled.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    helper = (await import(dataUrl)) as typeof helper;
  });

  it('extractSpotifyUri parses playlist embed/share URLs, raw URIs, track URLs, and rejects invalid input', () => {
    const expectedPlaylistUri = 'spotify:playlist:2dUv6rJnH6RJMyDW7K927e';
    assert.equal(helper.extractSpotifyUri(profile.spotify.embedUrl), expectedPlaylistUri);
    assert.equal(helper.extractSpotifyUri(profile.spotify.playlistUrl), expectedPlaylistUri);
    assert.equal(helper.extractSpotifyUri(expectedPlaylistUri), expectedPlaylistUri);
    assert.equal(
      helper.extractSpotifyUri('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc'),
      'spotify:track:4cOdK2wGLETKBW3PvgPWqT'
    );
    assert.equal(helper.extractSpotifyUri('https://example.com/playlist/123'), null);
    assert.equal(helper.extractSpotifyUri('not-a-url'), null);
    assert.equal(helper.extractSpotifyUri(''), null);
  });

  it('formatDurationMs formats milliseconds safely including hours and invalid numbers', () => {
    assert.equal(helper.formatDurationMs(0), '0:00');
    assert.equal(helper.formatDurationMs(5000), '0:05');
    assert.equal(helper.formatDurationMs(29900), '0:29');
    assert.equal(helper.formatDurationMs(230000), '3:50');
    assert.equal(helper.formatDurationMs(3661000), '1:01:01');
    assert.equal(helper.formatDurationMs(-1000), '0:00');
    assert.equal(helper.formatDurationMs(Number.NaN), '0:00');
  });

  it('clampProgressPercent guards zero duration and clamps within [0, 100]', () => {
    assert.equal(helper.clampProgressPercent(1000, 0), 0);
    assert.equal(helper.clampProgressPercent(15000, 30000), 50);
    assert.equal(helper.clampProgressPercent(-500, 30000), 0);
    assert.equal(helper.clampProgressPercent(45000, 30000), 100);
  });

  it('isPreviewDuration distinguishes ~30s previews from zero and full-length tracks', () => {
    assert.equal(helper.isPreviewDuration(0), false);
    assert.equal(helper.isPreviewDuration(29900), true);
    assert.equal(helper.isPreviewDuration(30000), true);
    assert.equal(helper.isPreviewDuration(31000), true);
    assert.equal(helper.isPreviewDuration(230000), false);
    assert.equal(helper.isPreviewDuration(Number.NaN), false);
  });
});
