import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('All modules resolve without cycles and only the GitHub client uses fetch', () => {
  const seen = new Set();
  function visit(file, parents = []) {
    const name = file.pathname;
    assert.ok(!parents.includes(name), [...parents, name].join(' -> '));
    if (seen.has(name)) return;
    seen.add(name);
    const source = readFileSync(file, 'utf8');
    if (!name.endsWith('/core/github.js')) assert.doesNotMatch(source, /\bfetch\s*\(/);
    for (const [, dep] of source.matchAll(/^import .* from ['"]([^'"]+)['"]/gm)) {
      if (name.includes('/core/')) assert.ok(dep.startsWith('./'));
      visit(new URL(dep, file), [...parents, name]);
    }
  }
  for (const app of ['veckoplanering', 'guldstigen']) {
    const url = new URL('../../' + app + '/', import.meta.url);
    const html = readFileSync(new URL('index.html', url), 'utf8');
    const entries = Array.from(html.matchAll(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/g),
      m => new URL(m[1], url));
    assert.ok(entries.some(entry => entry.pathname === url.pathname + 'app.js'), app);
    for (const entry of entries) visit(entry);
  }
});

test('Mobilmenyer använder inte simulerade klick eller syntetiska ändringshändelser', () => {
  for (const path of ['../mobile-tools.js', '../../guldstigen/mobile-gold.js']) {
    const source = readFileSync(new URL(path, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\.(click|dispatchEvent)\s*\(/);
  }
});

test('Alla lokala CSS- och modulreferenser använder en kanonisk sökväg', () => {
  for (const app of ['veckoplanering','guldstigen']) {
    const root=new URL('../../'+app+'/',import.meta.url);
    const html=readFileSync(new URL('index.html',root),'utf8');
    assert.doesNotMatch(html,/<style[\s>]/);
    for (const [, href] of html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)) {
      const url=new URL(href,root);
      assert.equal(url.search,'');
      assert.ok(readFileSync(url,'utf8').trim());
    }
    const seen=new Set();
    function walk(url) {
      assert.equal(url.search,'');
      if(seen.has(url.href))return;
      seen.add(url.href);
      for(const [,path] of readFileSync(url,'utf8').matchAll(/^import .* from ['"]([^'"]+)['"]/gm))
        walk(new URL(path,url));
    }
    for(const [,src] of html.matchAll(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/g))walk(new URL(src,root));
  }
});
