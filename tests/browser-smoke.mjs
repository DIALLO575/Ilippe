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
  for (const colorScheme of ["dark","light"]) for (const width of [320, 390, 720, 721, 768, 1280, 1440]) {
    const page = await browser.newPage({colorScheme,viewport:{width,height:width===390?844:width===1440?900:820}, reducedMotion:"reduce"});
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
          scheme: getComputedStyle(document.body).colorScheme,
          logo: document.querySelector(".ap-logo")?.currentSrc,
          height: document.documentElement.scrollHeight,
          overflow: document.documentElement.scrollWidth - innerWidth,
          belowHeader: title.top >= header.bottom - 1 && title.width > 100,
          images: [...document.images].every(img => img.complete && img.naturalWidth),
          navReadable: css.color !== css.backgroundColor,
          cta: cta.getBoundingClientRect().bottom,
          art: document.querySelector('.art img')?.currentSrc,
        };
      });
      const context = colorScheme + " " + route + ' at ' + width;
      if (process.env.CI && [320, 390, 720, 721, 1440].includes(width)) {
        const name = route.split("/")[1] || "home";
        await page.screenshot({ path: `test-results/layouts/${name}-${colorScheme}-${width}.jpg`, fullPage: true, quality: 90 });
      }
      assert.ok(checks.overflow <= 1 && checks.images && checks.belowHeader, context);
      assert.equal(await page.locator("h1").count(), 1);
      if (route === "/" || route === "/work/") assert.ok(checks.cta < 820, context);
      assert.equal(checks.scheme, colorScheme);
      const art = 'form' + (colorScheme==='dark'?'':'-light') + (width<=720?'-small':'') + '.webp';
      if (route === '/' || route === '/company/') assert.ok(checks.art.endsWith(art), context);
      if (route === '/' || route === '/work/') assert.ok(checks.logo.endsWith(colorScheme==='dark'?'logo-inverse.svg':'logo.svg'));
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
  // In a fresh test profile, check actual copied text, keyboard traversal,
  // the normal animation setting and the top-of-page product link.
  for (const width of [390, 1440]) {
    const user = await browser.newPage({
      viewport:{width,height:844}, reducedMotion:"no-preference",
      permissions:["clipboard-read","clipboard-write"],
    });
    await user.goto(baseURL + '/');
    const direct = user.locator('.hero a[href="https://aplunio.com/"]');
    assert.ok(await direct.isVisible());
    if (width < 721) {
      await user.getByRole('button',{name:'Menu'}).press('Enter');
      await user.keyboard.press('Tab');
      assert.ok(await user.locator('header .nav-home').evaluate(a=>document.activeElement===a));
    }
    await user.locator('header .nav-work').click();
    await user.waitForURL('**/work/');
    for (const option of ['Website','App','Online store']) {
      const item = user.locator('details').filter({has:user.getByText(option,{exact:true})});
      if (!(await item.evaluate(el=>el.open))) await item.locator('summary').click();
      const expected = (await item.locator('blockquote').innerText()).trim();
      await item.getByRole('button',{name:'Copy prompt'}).click();
      await item.getByText('Copied',{exact:true}).waitFor({timeout:3000});
      assert.equal(await user.evaluate(()=>navigator.clipboard.readText()),expected);
    }
    await user.goto(baseURL + '/contact/');
    for (const email of ['contact@illipe.org','partnerships@illipe.org']) {
      const row = user.locator('.channel').filter({hasText:email});
      await row.getByRole('button',{name:'Copy email'}).click();
      await row.getByText('Copied',{exact:true}).waitFor({timeout:3000});
      assert.equal(await user.evaluate(()=>navigator.clipboard.readText()),email);
    }
    await user.close();
    console.log('PASS product, keyboard and clipboard',width);
  }
  for (const width of [390, 1440]) {
    const view = await browser.newPage({viewport:{width,height:844},colorScheme:'light',reducedMotion:'reduce'});
    const control = view.getByLabel("Color theme");
    async function check(mode, scheme) {
      await view.waitForFunction(expected => {
        const logo = document.querySelector('.ap-logo');
        const art = document.querySelector('.art img');
        return getComputedStyle(document.body).colorScheme === expected &&
          (!logo || (logo.complete && logo.naturalWidth && logo.currentSrc.endsWith(expected==='dark'?'logo-inverse.svg':'logo.svg'))) &&
          (!art || (art.complete && art.naturalWidth && art.currentSrc.includes('form-light') === (expected==='light')));
      }, scheme, {timeout:5000});
      assert.equal(await control.inputValue(),mode);
    }
    await view.goto(baseURL + '/');
    await check('auto','light');
    // Hold the actual dark images back while the user switches themes.
    // The previous artwork must disappear immediately, even on a slow link.
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await view.route(/\/(form(-small)?\.webp|aplunio-logo-inverse\.svg)$/, async route => {
      await gate;
      await route.continue();
    });
    try {
      await control.selectOption('dark');
      await view.waitForFunction(() => getComputedStyle(document.body).colorScheme === 'dark');
      const during = await view.locator('picture img').evaluateAll(images =>
        images.map(img => img.currentSrc));
      assert.equal(during.length, 2);
      assert.ok(during.every(url => !url.includes("form-light") && !url.endsWith("aplunio-logo.svg")));
    } finally { release(); }
    await check('dark','dark');
    await control.selectOption('auto');
    await check('auto','light');
    console.log('PASS switch while artwork is loading', width);
    await view.emulateMedia({colorScheme:'dark'});
    await check('auto','dark');
    await control.selectOption('light');
    await check('light','light');
    await view.reload();
    await check('light','light');
    await view.goto(baseURL + '/work/');
    await check('light','light');
    await control.selectOption('dark');
    await view.emulateMedia({colorScheme:'light'});
    await check('dark','dark');
    await control.selectOption('auto');
    await check('auto','light');
    await view.close();
    console.log('PASS OS change, manual choice, reload, navigation and Auto',width);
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
