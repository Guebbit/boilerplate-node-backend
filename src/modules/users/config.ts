/**
 * @module
 * `users`' configuration: the key its personal fields are encrypted under, and the privacy-notice
 * link other modules' mails carry into the paired frontend.
 *
 * The adapter that reads the ring is shape-only (`infrastructure/security/config.ts`); the
 * requirement that it be set is this module's, so deleting the module deletes it.
 *
 * @see docs/operate/configuration.md#who-owns-what
 */

import { defineConfig } from '@infrastructure/config/define';
import { text, withPresence } from '@infrastructure/config/fields';
import { frontendLink, linkTemplate, ownLinkRows } from '@infrastructure/http/frontend-link';
import { PII_ENCRYPTION_KEY_FIELD } from '@infrastructure/security/config';

/** The privacy link row, which `site` declares; a missing or misspelt row stops the boot. */
const LINKS = ownLinkRows('links', { privacy: linkTemplate });

/**
 * A phone number encrypted under the shipped placeholder is recoverable by anyone who has read
 * this repository — same failure shape `NODE_TOTP_ENCRYPTION_KEY` guards against, same fix.
 * `addresses` (`tier:shop`) encrypts under the same key, and every tier that has `addresses`
 * has `users`, so requiring it here covers both.
 */
export const usersConfig = defineConfig({
    name: 'users',
    shape: {
        NODE_PII_ENCRYPTION_KEY: withPresence(PII_ENCRYPTION_KEY_FIELD, {
            minLength: 16,
            minBytes: 32,
            placeholder: 'your-pii-encryption-key-here'
        }),
        NODE_FRONTEND_LINK_PRIVACY: text({ default: LINKS.privacy })
    }
});

/**
 * A link into the paired frontend's privacy notice.
 *
 * @param locale - the language the mail is written in
 */
export const privacyFrontendLink = (locale: string): string =>
    frontendLink(usersConfig().NODE_FRONTEND_LINK_PRIVACY, locale);
