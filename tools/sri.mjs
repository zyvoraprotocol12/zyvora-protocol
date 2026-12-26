// Writes Subresource Integrity hashes for every script a page loads. Use --check to only compare.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const pages = readdirSync(root, { recursive: true }).filter(f => f.endsWith('.html'));
export function addIntegrity(html, page) {
  return html.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*>|<link rel="modulepreload"[^>]*>/g, tag => {
    const url = /\b(?:src|href)="([^"?]+)/.exec(tag)[1];
    const file = url.startsWith('/') ? join(root, url) : join(root, dirname(page), url);
    const hash = 'sha384-' + createHash('sha384').update(readFileSync(file)).digest('base64');
    return tag.replace(/ integrity="[^"]*"/, '').replace(/>$/, ` integrity="${hash}">`);
  });
}
export const outdated = () => pages.filter(p => { const html = readFileSync(join(root, p), 'utf8'); return addIntegrity(html, p) !== html; });
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = outdated();
  if (process.argv.includes('--check')) { if (list.length) { console.error('Run npm run sri:', list.join(', ')); process.exit(1); } }
  else for (const p of list) { const f = join(root, p); writeFileSync(f, addIntegrity(readFileSync(f, 'utf8'), p)); console.log('Updated', p); }
}
