# Illipe

Static institutional site for the independent technology company behind Aplunio. No build step or framework. The default branch deploys to https://illipe.org/ via the Vercel project `illipe`.

## Pages

- `/` introduces Illipe and links to the live product at https://aplunio.com/.
- `/company/` explains Illipe’s role as parent company.
- `/work/` presents Aplunio, with three example prompts. The original `/work/#aplunio` link still works.
- `/contact/` keeps the two public mail links. Old `/#contact` bookmarks redirect here with JavaScript enabled.

## Design and assets

- `styles.css` holds the shared layout, typography, responsive navigation and controls. `pages.css` defines each section. Keep the header and footer consistent on all four pages.
- The existing Illipe wordmark and favicon are unchanged. The generated metal sculpture is decorative artwork inspired by the initial. It does not replace the official logo. Use `form.webp` for desktop and `form-small.webp` for smaller screens. Social previews use `share.jpg`.
- The original terracotta SVGs come from Aplunio’s 2026-12-20 brand guide, snapshot `25f28e3b`, `brand/01/`. Keep the original colors and proportions. The product motif is a separate SVG.
- Local DM Sans Latin fonts ship with their Open Font License in `assets/fonts/`.
- The older architecture generator and its sources are not part of the live design. They are excluded from Vercel along with the tests.

## Checks

Run `node --check main.js` and `node --test tests/site-smoke.test.mjs`. For the Chromium suite, install playwright-core as specified in the static checks workflow and run `node tests/browser-smoke.mjs`. Set CHROME_PATH if using a nonstandard browser location.

Check both contact links and the active navigation color on the preview. Email delivery is outside the scope of the browser tests. No clipboard text is read. Copying requires a user action and a secure context, and visible text can always be copied manually.

## Search and appearance

Each page has a unique description, canonical HTTPS URL and JSON-LD graph. The main site uses the apex domain, trailing slashes and a single XML sitemap. Update each lastmod date only when the corresponding content, internal links or structured data changes materially. The 96, 180 and 512 pixel PNGs use the existing Illipe brand mark.

The default Auto mode follows the system, including live changes. The optional Light and Dark preferences use local storage only. Theme-specific sources provide a separate silver sculpture and the official Aplunio inverse lockup on dark backgrounds. Without scripts, media queries select the stylesheet and images.
