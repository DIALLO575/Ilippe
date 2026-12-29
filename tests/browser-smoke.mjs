/* Real Chrome smoke checks at representative breakpoints. Zero app framework required. */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mime = { ".html":"text/html", ".css":"text/css", ".js":"application/javascript",
 ".svg":"image/svg+xml", ".woff2":"font/woff2", ".jpg":"image/jpeg", ".webp":"image/webp", ".png":"image/png", ".txt":"text/plain", ".xml":"application/xml" };
const server = createServer((request, response) => {
  let requested = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (requested.endsWith("/")) requested += "index.html";
  const file = path.resolve(root, "." + requested);
  if (!file.startsWith(root + path.sep) || !existsSync(file)) {
    response.writeHead(404); response.end("Not found"); return;
  }
  response.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
  response.end(readFileSync(file));
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const baseURL = "http://127.0.0.1:" + server.address().port;
const binaries = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable",
 "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean);
const chromePath = binaries.find(existsSync);
let browser;
try {
  browser = await chromium.launch(chromePath
    ? { executablePath: chromePath, headless: true, args: ["--no-sandbox"] }
    : { headless: true, args: ["--no-sandbox"] });
  for (const width of [320, 390, 720, 721, 768, 1280, 1440]) {
    const page = await browser.newPage({viewport:{width,height:820}, reducedMotion:"reduce"});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const route of ["/", "/company/", "/work/", "/contact/"]) {
      const response = await page.goto(baseURL + route);
      assert.equal(response.status(), 200);
      await page.evaluate(() => document.fonts.ready);
      const checks = await page.evaluate(() => {
        const header = document.querySelector('header').getBoundingClientRect();
        const title = document.querySelector('h1').getBoundingClientRect();
        const nav = document.querySelector('header [aria-current]');
        const css = getComputedStyle(nav);
        const cta = document.querySelector('main a[href="https://aplunio.com/"]');
        return {
          height: document.documentElement.scrollHeight,
          overflow: document.documentElement.scrollWidth - innerWidth,
          belowHeader: title.top >= header.bottom - 1 && title.width > 100,
          images: [...document.images].every(img => img.complete && img.naturalWidth),
          navReadable: css.color !== css.backgroundColor,
          cta: cta.getBoundingClientRect().bottom,
          art: document.querySelector('.art img')?.currentSrc,
        };
      });
      const context = route + ' at ' + width;
      if (process.env.CI && [390, 1440].includes(width)) {
        const name = route.split("/")[1] || "home";
        await page.screenshot({ path: `test-results/layouts/${name}-${width}.jpg`, fullPage: true, quality: 90 });
      }
      assert.ok(checks.overflow <= 1 && checks.images && checks.belowHeader, context);
      assert.equal(await page.locator("h1").count(), 1);
      if (route === "/" || route === "/work/") assert.ok(checks.cta < 820, context);
      if (route === "/") assert.ok(checks.art.endsWith(width<=720?'form-small.webp':'form.webp'));
      if (route === "/contact/") {
        assert.equal(await page.locator("main a[href^='mailto:']").count(),2);
        assert.ok(await page.locator('.email').first().evaluate(a=>a.getBoundingClientRect().top < 820));
        if (width>720) assert.ok(checks.navReadable,context);
      }
      const menu = page.locator('.toggle');
      const nav = page.locator('#navigation');
      assert.equal(await menu.isVisible(), width<=720);
      assert.equal(await nav.isVisible(), width>720);
      if (width<=720) {
        await menu.click();
        assert.equal(await menu.getAttribute('aria-expanded'),'true');
        assert.ok(await nav.isVisible());
        await page.keyboard.press("Escape");
        assert.equal(await menu.getAttribute('aria-expanded'),'false');
        assert.ok(await nav.isHidden());
        assert.ok(await menu.evaluate(el=>el===document.activeElement));
      }
      console.log("PASS", context, "page", checks.height, "cta", checks.cta, "overflow", checks.overflow);
    }
    await page.goto(baseURL + '/work/#aplunio');
    await page.getByText('Online store', {exact:true}).click();
    assert.ok(await page.locator('details[open] blockquote').filter({hasText:/ceramics/}).isVisible());
    if (width<=720) await page.locator('.toggle').click();
    await page.locator('header .nav-contact').click();
    await page.waitForURL('**/contact/');
    assert.deepEqual(errors,[]);
    await page.close();
  }
  const basic = await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:700}});
  await basic.goto(baseURL+'/');
  assert.ok(await basic.locator('header .nav-work').isVisible());
  await basic.locator('header .nav-work').click();
  await basic.waitForURL('**/work/');
  await basic.close();
  const page = await browser.newPage();
  await page.goto(baseURL+'/#contact');
  await page.waitForURL('**/contact/');
  await page.close();
} finally {
  if (browser) await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
