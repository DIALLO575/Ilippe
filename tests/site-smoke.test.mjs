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
      assert.match(html, /<span(?: class="live")?>Live<\/span>/);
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

test('Canonical URLs, redirects, dates and crawlable site links agree', () => {
  const xml = read('sitemap.xml');
  const expected = routes.map(route=>'https://illipe.org'+route);
  const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m=>m[1]);
  assert.deepEqual(urls, expected);
  const dates = Array.from(xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g), m=>m[1]);
  assert.equal(dates.length, urls.length);
  for (const date of dates) assert.equal(new Date(date).toISOString().slice(0,10), date);
  const config = JSON.parse(read('vercel.json'));
  assert.equal(config.trailingSlash,true);
  const titles=new Set(), descriptions=new Set();
  for (const route of routes) {
    const html=htmlFor(route);
    const title=html.match(/<title>(.+?)<\/title>/)[1];
    const description=html.match(/name="description" content="([^"]+)"/)[1];
    titles.add(title);
    descriptions.add(description);
    assert.ok(html.includes('property="og:url" content="https://illipe.org'+route+'"'));
    assert.ok(html.includes('name="twitter:description" content="'+description+'"'));
    for (const url of routes) assert.ok(html.includes('href="'+url+'"'));
    assert.ok(config.redirects.some(r=>r.source===route+'index.html'&&r.destination===route&&r.permanent));
    assert.doesNotMatch(html,/noindex|nofollow/);
  }
  assert.equal(titles.size,routes.length);
  assert.equal(descriptions.size,routes.length);
});
test('Graph connects Illipe, its website, the product and real breadcrumbs', () => {
  for (const route of routes) {
    const html=htmlFor(route);
    const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const find=t=>graph.find(n=>n['@type']===t);
    const site=find('WebSite'), company=find('Organization');
    const page=graph.find(n=>n['@id']==='https://illipe.org'+route+'#webpage');
    assert.equal(site.name,'Illipe');
    assert.equal(page.isPartOf['@id'],site['@id']);
    assert.equal(site.publisher['@id'],company['@id']);
    const icon=fs.readFileSync(local(new URL(company.logo.url).pathname));
    assert.equal(icon.readUInt32BE(16),512);
    assert.equal(icon.readUInt32BE(20),512);
    if (route!=='/') {
      const crumb=find('BreadcrumbList');
      assert.equal(page.breadcrumb['@id'],crumb['@id']);
      assert.deepEqual(crumb.itemListElement.map(i=>i.item),[site.url,page.url]);
      assert.match(html,/class="crumb"/);
    }
    if (route==='/work/') assert.equal(find('Service').provider['@id'],company['@id']);
  }
});
test('All pages use the system theme, the brand kit and the shared picker', () => {
  for (const route of routes) {
    const html=htmlFor(route);
    assert.match(html,/prefers-color-scheme: dark/);
    assert.match(html,/src="\/theme.js"/);
    assert.equal((html.match(/<option value="(auto|light|dark)">/g)||[]).length,3);
    assert.match(html,/rel="apple-touch-icon"/);
  }
  assert.match(read('assets/aplunio-logo-inverse.svg'),/#ED9B71/i);
  assert.match(read('dark.css'),/color-scheme: dark/);
});
