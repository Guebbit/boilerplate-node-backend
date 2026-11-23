/**
 * @module
 * Site — public barrel; the only surface a sibling module may import (the rule is linked below).
 * Publishes the operator identity that `invoicing`, `orders` and `shop` print; everything else
 * this module owns is wiring (`module.ts`, `config.ts`), which a barrel never publishes.
 *
 * @see docs/modules/site.md#operator-identity
 * @see docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel
 */

export * from './services';
