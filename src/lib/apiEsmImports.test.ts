import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

interface EsbuildTransformResult {
  code: string;
}

interface EsbuildModule {
  transformSync: (
    input: string,
    options: {
      loader: 'ts';
      format: 'esm';
      target: string;
      sourcefile?: string;
    }
  ) => EsbuildTransformResult;
}

const require = createRequire(import.meta.url);
const esbuild = require('esbuild') as EsbuildModule;

const PROJECT_ROOT = process.cwd();
const API_DIR = path.join(PROJECT_ROOT, 'api');
const FIREBASE_CONFIG_PATH = path.join(PROJECT_ROOT, 'firebase-applet-config.json');

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function extractRelativeSpecifiers(sourceText: string): string[] {
  const specifiers: string[] = [];
  // Matches: import ... from '...', export ... from '...', import '...', dynamic import('...')
  const pattern =
    /(?:(?:import|export)\s+(?:[^'"]*?\s+from\s+)?|import\s*\(\s*)(['"])(\.\.?\/[^'"]+)\1/g;
  for (const match of sourceText.matchAll(pattern)) {
    specifiers.push(match[2]);
  }
  return specifiers;
}

test('every relative import/export in api/**/*.ts specifies an explicit ESM file extension', () => {
  const apiFiles = collectTsFiles(API_DIR);
  assert.ok(apiFiles.length > 0, 'Expected at least one .ts file under api/');

  const missingExtensions: string[] = [];

  for (const filePath of apiFiles) {
    const sourceText = fs.readFileSync(filePath, 'utf8');
    for (const specifier of extractRelativeSpecifiers(sourceText)) {
      if (!/\.(js|mjs|cjs|json)$/.test(specifier)) {
        missingExtensions.push(`${path.relative(PROJECT_ROOT, filePath)} -> "${specifier}"`);
      }
    }
  }

  assert.deepEqual(
    missingExtensions,
    [],
    `Relative imports in api/ missing explicit extension:\n${missingExtensions.join('\n')}`
  );
});

test('every api/**/*.ts compiles individually to JS without bundling and imports cleanly in Node ESM', () => {
  const apiFiles = collectTsFiles(API_DIR);
  assert.ok(apiFiles.length > 0, 'Expected at least one .ts file under api/');

  const tmpRoot = fs.mkdtempSync(path.join(PROJECT_ROOT, '.tmp-api-esm-test-'));

  try {
    // Mirror Vercel /var/task ESM layout: type: module + firebase-applet-config.json at root
    fs.writeFileSync(
      path.join(tmpRoot, 'package.json'),
      JSON.stringify({ type: 'module' }, null, 2),
      'utf8'
    );
    if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
      fs.copyFileSync(FIREBASE_CONFIG_PATH, path.join(tmpRoot, 'firebase-applet-config.json'));
    }

    const compiledFiles: Array<{ relPath: string; jsPath: string; isRoute: boolean }> = [];

    for (const tsFile of apiFiles) {
      const relFromRoot = path.relative(PROJECT_ROOT, tsFile);
      const outPath = path.join(tmpRoot, relFromRoot.replace(/\.ts$/, '.js'));
      fs.mkdirSync(path.dirname(outPath), { recursive: true });

      const sourceText = fs.readFileSync(tsFile, 'utf8');
      // Single-file transpile (no bundling): preserves all import specifiers verbatim
      const { code } = esbuild.transformSync(sourceText, {
        loader: 'ts',
        format: 'esm',
        target: 'node22',
        sourcefile: relFromRoot,
      });

      fs.writeFileSync(outPath, code, 'utf8');

      const relFromApi = path.relative(API_DIR, tsFile).replace(/\\/g, '/');
      const isRoute = !relFromApi.startsWith('_lib/');
      compiledFiles.push({ relPath: relFromRoot, jsPath: outPath, isRoute });
    }

    // Import each compiled JS file in a real Node ESM process without bundling
    const importSpecs = compiledFiles.map((entry) => ({
      relPath: entry.relPath,
      url: pathToFileURL(entry.jsPath).href,
      isRoute: entry.isRoute,
    }));

    const runnerScript = `
      const specs = JSON.parse(process.argv[1]);
      for (const spec of specs) {
        const mod = await import(spec.url);
        if (spec.isRoute && typeof mod.default !== 'function') {
          throw new Error('Route ' + spec.relPath + ' did not export a default function handler');
        }
      }
      console.log('IMPORTED_COUNT=' + specs.length);
    `;

    const stdout = execFileSync(
      process.execPath,
      ['--input-type=module', '-e', runnerScript, JSON.stringify(importSpecs)],
      {
        cwd: tmpRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    assert.match(stdout, new RegExp(`IMPORTED_COUNT=${compiledFiles.length}`));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
