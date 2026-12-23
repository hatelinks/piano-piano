import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

async function filesIn(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(entries.map((e) => (e.isDirectory() ? filesIn(join(dir, e.name)) : [join(dir, e.name)])));
  return nested.flat();
}

/**
 * Работа без интернета: после сборки кладёт в dist файл sw.js со списком всех файлов и отпечатком каждого.
 * Изменился файл, изменился sw.js, и браузер скачивает новую версию.
 */
function offline(): Plugin {
  let out = 'dist';
  return {
    name: 'piano-piano-offline',
    apply: 'build',
    configResolved(config) {
      out = join(config.root, config.build.outDir);
    },
    async closeBundle() {
      const files: Record<string, string> = {};
      for (const file of (await filesIn(out)).sort()) {
        const path = relative(out, file).split(sep).join('/');
        if (path === 'sw.js' || path.endsWith('.DS_Store') || path.endsWith('.map')) continue;
        files[path] = createHash('sha256').update(await readFile(file)).digest('hex').slice(0, 12);
      }
      const template = await readFile(join(import.meta.dirname, 'tools/sw.js'), 'utf8');
      await writeFile(join(out, 'sw.js'), template.replace('__FILES__', JSON.stringify(files, null, 1)));
    },
  };
}

export default defineConfig({ base: './', plugins: [react(), offline()] });
