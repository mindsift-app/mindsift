import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Shown in the header. Tag and main builds get APP_VERSION as build argument (e.g. "v0.6.0");
// other builds show the package version with a "-dev" suffix (Semantic Versioning, see CHANGELOG.md).
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const appVersion = process.env.APP_VERSION || `v${pkg.version}-dev`;
// Every build gets its own ID; open pages compare it with version.json and reload themselves when it differs (lib/useUpdateCheck)
const appBuild = `${Date.now()}`;

// pdf.js and its worker (lib/pdf.ts, about 1.7 MB): loaded only when a note shows a PDF, so not precached
// with every release; the service worker keeps them once they were used
function onlyPdfJs(file: { type: string; fileName: string; moduleIds?: string[] }): boolean {
  if (file.type === 'chunk') return (file.moduleIds ?? []).length > 0 && file.moduleIds!.every((id) => id.replace(/\\/g, '/').includes('/node_modules/pdfjs-dist/'));
  return /^assets\/pdf\.worker\.min-[\w-]+\.mjs$/.test(file.fileName);
}

// Writes the files of the build under /assets/ into the service worker (PRECACHE in public/sw.js), which
// loads them all when it installs, so the app starts offline after the first visit (pdf.js aside)
function precacheList(): Plugin {
  let outDir = 'dist';
  let files: string[] = [];
  return {
    name: 'mindsift-precache-list',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      files = Object.entries(bundle)
        .filter(([name, file]) => name.startsWith('assets/') && !onlyPdfJs(file))
        .map(([name]) => name)
        .sort()
        .map((name) => `/${name}`);
    },
    closeBundle() {
      const path = resolve(outDir, 'sw.js');
      const sw = readFileSync(path, 'utf8');
      if (!sw.includes('const PRECACHE = [];')) throw new Error('public/sw.js: "const PRECACHE = [];" not found');
      writeFileSync(path, sw.replace('const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(files)};`));
    },
  };
}

// The texts of the start language are loaded before the first render (src/i18n/index.ts). A modulepreload link in
// index.html fetches their chunk together with the start chunk instead of after it: German as built, and a meta
// tag names every language's chunk, so the server swaps in the one of the language it serves the page in
// (localizeStatic in internal/api/server.go). Other languages no longer fetch the German texts as well.
function preloadStartTexts(): Plugin {
  return {
    name: 'mindsift-preload-texts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const chunks: Record<string, string> = {};
        for (const c of Object.values(ctx.bundle ?? {})) {
          const lang = c.type === 'chunk' ? c.facadeModuleId?.replace(/\\/g, '/').match(/\/src\/locales\/(\w+)\/index\.ts$/)?.[1] : undefined;
          if (lang) chunks[lang] = `/${c.fileName}`;
        }
        if (!chunks.de) throw new Error('mindsift-preload-texts: no chunk for src/locales/de/index.ts');
        const map = Object.entries(chunks)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([lang, href]) => `${lang}=${href}`)
          .join(' ');
        return [
          { tag: 'meta', attrs: { name: 'mindsift-texts', content: map }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: chunks.de }, injectTo: 'head' },
        ];
      },
    },
  };
}

// The app's chunk (src/app/mainViews.ts) and the chunks it imports, named in a meta tag of index.html: with a
// stored session main.tsx preloads them (modulepreload: fetched and parsed, not run) before the texts are
// loaded, instead of fetching them only once loadMainViews() runs. Visitors of a public note or the sign-in
// page do not load them.
function nameMainChunk(): Plugin {
  return {
    name: 'mindsift-name-main-chunk',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const bundle = ctx.bundle ?? {};
        const chunk = Object.values(bundle).find(
          (c) => c.type === 'chunk' && c.facadeModuleId?.replace(/\\/g, '/').endsWith('/src/app/mainViews.ts')
        );
        if (!chunk || chunk.type !== 'chunk') throw new Error('mindsift-name-main-chunk: no chunk for src/app/mainViews.ts');
        // Chunks the start chunk imports itself are loaded already
        const entry = Object.values(bundle).find((c) => c.type === 'chunk' && c.isEntry);
        const loaded = new Set(entry && entry.type === 'chunk' ? [entry.fileName, ...entry.imports] : []);
        const files = [chunk.fileName, ...chunk.imports].filter((f) => !loaded.has(f)).map((f) => `/${f}`);
        return [{ tag: 'meta', attrs: { name: 'mindsift-main-chunk', content: files.join(' ') }, injectTo: 'head' }];
      },
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'mindsift-version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: appVersion, build: appBuild }) });
      },
    },
    precacheList(),
    preloadStartTexts(),
    nameMainChunk(),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_BUILD__: JSON.stringify(appBuild),
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        ws: true,
      },
      // Served by the server (internal/api/licenses.go); a dev server without the file answers 404
      '/third-party-licenses.txt': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    // The app's chunk is one file on purpose (src/app/mainViews.ts), loaded right after signing in; a little over
    // 900 kB, the limit warns when something large (such as a library meant to load on demand) lands in it again.
    // ci/local-checks.sh also checks the compressed size of this chunk and of the start chunk.
    chunkSizeWarningLimit: 1000,
  },
});
