import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = new URL('../', import.meta.url);
const local = p => new URL(p.replace(/^\//,''), root);
const read = p => fs.readFileSync(local(p), 'utf8');
const routes = ['/', '/company/', '/work/', '/contact/'];
const htmlFor = route => read(route + 'index.html');
const styles = read('styles.css') + read('pages.css');

for (const route of routes) {
  const html = htmlFor(route);
  const url = 'https://illipe.org' + route;
  test(route + ' — identity, product, indexability', () => {
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<meta name="viewport"/);
    assert.match(html, /<main id="main">/);
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
    assert.ok(html.includes('rel="canonical" href="' + url + '"'));
    assert.match(html, /name="robots" content="index,follow/);
    assert.match(html, /illipe-wordmark\.svg/);
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, /href="https:\/\/aplunio\.com\/"/);
    assert.match(html, /property="og:image" content="https:\/\/illipe.org\/assets\/share.jpg"/);
    assert.ok(read('sitemap.xml').includes('<loc>'+url+'</loc>'));
    assert.doesNotMatch(html, /in development|early product development|being developed|admin@|fonts\.google/i);
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(data['@context'],'https://schema.org');
    assert.ok(data['@graph'].some(node => node.url === url && node.name && node.description));
    if (route === '/' || route === '/work/') {
      assert.match(html, /<span>Live<\/span>/);
      assert.ok(data['@graph'].some(node => node.name === 'Aplunio' && node.url === 'https://aplunio.com/'));
    }
    for (const [image] of html.matchAll(/<img\b[^>]*>/g)) {
      for (const attr of ['alt','width','height']) assert.ok(image.includes(attr + '="'), image);
    }
  });

  test(route + ' — local destinations and navigation', () => {
    assert.ok(html.includes('href="' + route + '" aria-current="page"'));
    assert.equal(html.match(/aria-current="page"/g).length,1);
    assert.ok(html.includes('href="/contact/"'));
    assert.ok(!html.includes('href="/#contact"'));
    assert.ok(html.includes('href="mailto:contact@illipe.org"'));
    assert.equal(html.includes('href="mailto:partnerships@illipe.org"'),route==='/contact/');
    for (const [,href] of html.matchAll(/(?:srcset|href|src)="([/#][^"]*)"/g)) {
      const [path,fragment] = href.split('#');
      const target = !path ? route + 'index.html' : path.endsWith('/') ? path + 'index.html' : path;
      assert.ok(fs.existsSync(local(target)),fileURLToPath(local(target)));
      if (fragment) assert.ok(read(target).includes('id="'+fragment+'"'), href);
    }
  });
}
test('Brand assets, styles, motion, site map and bookmarks', () => {
  for (const [,path] of styles.matchAll(/url\("([^"]+)"\)/g)) assert.ok(fs.existsSync(local(path)),path);
  for (const path of ['assets/share.jpg','assets/illipe-brandmark.svg','assets/fonts/OFL.txt']) {
    assert.ok(fs.existsSync(local(path)));
  }
  for (const logo of ['logo','symbole']) {
    const svg = read('assets/aplunio-' + logo + '.svg');
    assert.match(svg, /#ED9B71/i);
    assert.doesNotMatch(svg, /#145BFF/i);
  }
  assert.match(styles,/prefers-reduced-motion: reduce/);
  assert.match(read('main.js'),/Escape/);
  assert.match(read('main.js'),/window.location.replace\("\/contact\/"\)/);
  assert.match(htmlFor('/work/'), /id="aplunio"/);
  assert.match(read('robots.txt'), /Sitemap:\s*https:\/\/illipe\.org\/sitemap\.xml/);
});
