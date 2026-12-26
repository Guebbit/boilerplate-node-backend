/**
 * @module
 * `personal-tokens`' configuration: where its mails point in the paired frontend.
 *
 * @see docs/operate/configuration.md#who-owns-what
 */

import { defineConfig } from '@infrastructure/config/define';
import { text } from '@infrastructure/config/fields';
import { frontendLink, linkTemplate, ownLinkRows } from '@infrastructure/http/frontend-link';

/** This module's row of the shared link file; a missing or misspelt row stops the boot. */
const LINKS = ownLinkRows('links', { personalTokens: linkTemplate });

/** The module's slice of the environment. */
export const personalTokensConfig = defineConfig({
    name: 'personal-tokens',
    shape: {
        NODE_FRONTEND_LINK_PERSONAL_TOKENS: text({ default: LINKS.personalTokens })
    }
});

/**
 * A link to the reader's own tokens page. It opens the page and does nothing by itself.
 *
 * @param locale - the language the mail is written in
 */
export const personalTokensLink = (locale: string): string =>
    frontendLink(personalTokensConfig().NODE_FRONTEND_LINK_PERSONAL_TOKENS, locale);
