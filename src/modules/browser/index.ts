/**
 * @module
 * Browser — public barrel; the only surface a sibling module may import (the rule is linked below).
 * Publishes `renderHtmlToPdf` and nothing else.
 *
 * Contract: OUR OWN HTML ONLY. Chromium runs here with `--no-sandbox` and `--disable-setuid-sandbox`
 * (a container grants no kernel privileges for its own sandbox), so a page from anyone else would
 * run unsandboxed. Callers pass the output of our own templates; JavaScript is off and every
 * request but an inline `data:` URL is refused as a second line, not a licence.
 *
 * @see docs/modules/browser.md#our-own-html-only
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 */

export * from './services';
