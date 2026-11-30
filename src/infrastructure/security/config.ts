/**
 * @module
 * The keys and switches the security helpers read: the pseudonymisation root, the PII field
 * encryption ring.
 *
 * Relative imports only: `pseudonymise.ts` is on the logger's import chain, which jest's
 * `globalSetup` loads outside path-alias resolution.
 *
 * @see docs/operate/configuration.md#who-owns-what
 */

import { defineConfig } from '../config/define';
import { secret, versionedKeyRing } from '../config/fields';

/** The root secret every HMAC pseudonym is derived from. */
export const pseudonymConfig = defineConfig({
    name: 'pseudonymisation',
    shape: {
        NODE_PSEUDONYM_KEY: secret({
            minLength: 16,
            minBytes: 32,
            placeholder: 'your-pseudonym-key-here',
            productionOnly: true
        })
    }
});

/**
 * The PII field-encryption ring. Shape-only here: which module REQUIRES it is that module's
 * decision (`users`), so deleting the module deletes the requirement.
 */
export const PII_ENCRYPTION_KEY_FIELD = versionedKeyRing();

/** The slice the encryption helper reads. */
export const piiConfig = defineConfig({
    name: 'pii-encryption',
    shape: { NODE_PII_ENCRYPTION_KEY: PII_ENCRYPTION_KEY_FIELD }
});
