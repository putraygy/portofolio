import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

function fail(message) {
  errors.push(message);
}

function walkFiles(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

// 1. Strict TypeScript checks for app and node configs
const tscBin = path.resolve(root, 'node_modules/typescript/bin/tsc');
for (const config of ['tsconfig.app.json', 'tsconfig.node.json']) {
  try {
    execFileSync(process.execPath, [tscBin, '--noEmit', '-p', config], {
      cwd: root,
      stdio: 'pipe',
      encoding: 'utf8',
    });
  } catch (err) {
    const detail = [err.stdout, err.stderr].filter(Boolean).join('\n').trim();
    fail(`TypeScript check failed for ${config}:\n${detail || err.message}`);
  }
}

// 2. Source hygiene scan (conflict markers, debugger, console.log)
const srcDir = path.join(root, 'src');
const srcFiles = walkFiles(srcDir, ['.ts', '.tsx', '.css']);
const conflictMarkerRe = /^(<{7}|={7}|>{7})(\s|$)/;
const debuggerRe = /\bdebugger\b/;
const consoleLogRe = /\bconsole\.log\s*\(/;

for (const file of srcFiles) {
  const rel = path.relative(root, file).replaceAll('\\', '/');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const isCode = file.endsWith('.ts') || file.endsWith('.tsx');
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    if (conflictMarkerRe.test(line)) {
      fail(`${rel}:${lineNo}: Merge conflict marker detected`);
    }
    if (isCode && debuggerRe.test(line)) {
      fail(`${rel}:${lineNo}: Forbidden debugger statement`);
    }
    if (isCode && consoleLogRe.test(line)) {
      fail(`${rel}:${lineNo}: Forbidden console.log() statement`);
    }
  });
}

// 3. Design token integrity (src/styles/tokens.css)
const tokensPath = path.join(root, 'src/styles/tokens.css');
if (!fs.existsSync(tokensPath)) {
  fail('src/styles/tokens.css is missing');
} else {
  const tokensCss = fs.readFileSync(tokensPath, 'utf8');
  for (const requiredToken of [':root', '--col-bg', '--col-blue', '--font-display', '--font-body']) {
    if (!tokensCss.includes(requiredToken)) {
      fail(`src/styles/tokens.css is missing required token/selector: ${requiredToken}`);
    }
  }
}

// 4. Local asset references in src/data/profile.ts, src/data/portfolio.ts, and src/data/experience.ts
const assetRe = /['"](\/assets\/[^'"]+)['"]/g;
for (const dataRel of ['src/data/profile.ts', 'src/data/portfolio.ts', 'src/data/experience.ts']) {
  const dataPath = path.join(root, dataRel);
  if (!fs.existsSync(dataPath)) {
    fail(`${dataRel} is missing`);
    continue;
  }
  const content = fs.readFileSync(dataPath, 'utf8');
  const matches = new Set();
  for (const match of content.matchAll(assetRe)) {
    matches.add(match[1]);
  }
  for (const assetUrl of matches) {
    const diskPath = path.join(root, 'public', assetUrl.replace(/^\//, ''));
    if (!fs.existsSync(diskPath)) {
      fail(`${dataRel}: referenced asset not found on disk -> ${assetUrl} (expected ${path.relative(root, diskPath)})`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Lint failed with ${errors.length} issue(s):`);
  for (const issue of errors) {
    console.error(`  - ${issue}`);
  }
  process.exit(1);
}

console.log(`Lint passed: tsconfig.app/node strict, ${srcFiles.length} src files scanned, design tokens & assets verified.`);
