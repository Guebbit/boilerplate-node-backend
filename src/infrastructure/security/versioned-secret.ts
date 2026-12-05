/**
 * @module
 * AES-256-GCM at rest, versioned so a key rotation can decrypt an old row against the key it was
 * written under while signing new ones with the new key. Shared by `account/two-factor/totp.ts`
 * (`NODE_TOTP_ENCRYPTION_KEY`) and `webhooks/secrets.ts` (`NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`) —
 * same format, different keys, so the crypto is written once.
 *
 * Rotation is a RING, the same shape `account/session/config.ts`'s `parseKeyRing` gives the JWT
 * secrets: newest first, encrypt always with `ring[0]`, decrypt by looking up the ciphertext's own
 * stamped label among every entry the ring carries. The label is the key's own fingerprint (as the
 * login-token `keyId` is), so an operator cannot reuse or swap one.
 *
 * @see docs/understand/security.md#database-credential-and-key-rotation
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { deriveSubkey } from './subkey';

/** An operator-configured encryption key, tagged with the label stamped on ciphertext it produces. */
export interface VersionedKey {
    /** The key's fingerprint, stamped on every ciphertext it produces; decrypt looks the key up by it. */
    version: string;
    /** The secret the AES key is derived from. */
    key: string;
}

/**
 * The label a key stamps on its ciphertext: the first 16 hex characters of an HKDF subkey of the
 * key under its own purpose label, so it never publishes a plain hash of the key. Hex, so it
 * holds no `:`.
 */
const fingerprintOf = (key: string): string =>
    deriveSubkey(key, 'key-label').export().toString('hex').slice(0, 16);

/**
 * `NODE_TOTP_ENCRYPTION_KEY`/`NODE_WEBHOOK_SECRET_ENCRYPTION_KEY`'s wire format: keys,
 * comma-separated, newest first — `<new-secret>,<old-secret>` while a rotation is in flight, one
 * entry once it's done. The label of each entry is derived from the key, never written.
 *
 * A `name:` prefix on an entry is accepted and dropped. `:` is safe as that delimiter:
 * `randomBytes(...).toString('base64'|'hex')`, the two shapes an operator is expected to generate
 * this with, contain neither `:` nor `,`.
 */
export const parseVersionedKeyRing = (raw: string | undefined): VersionedKey[] =>
    (raw ?? '')
        .split(',')
        .filter((entry) => entry.length > 0)
        .map((entry) => {
            const key = entry.slice(entry.indexOf(':') + 1);
            return { version: fingerprintOf(key), key };
        });

/**
 * Which ring a ciphertext belongs to. It is the HKDF `info` label, so the three rings derive
 * unrelated keys even if an operator reuses one secret for two of them.
 */
export type SecretPurpose = 'pii' | 'totp' | 'webhook-secret';

/**
 * What binds a ciphertext to its place.
 *
 * Fields:
 *   purpose - the ring (HKDF label).
 *   aad     - GCM associated data, e.g. `users:phone:<user _id>`. A ciphertext copied to another row
 *             or field fails its auth tag instead of decrypting.
 */
export interface SecretBinding {
    purpose: SecretPurpose;
    aad: string;
}

/** GCM authentication tag length, in bytes — the full 128 bits, and the only length accepted back. */
const AUTH_TAG_BYTES = 16;

/**
 * Encrypt a secret for storage, always under the ring's newest (first) key.
 *
 * Format: `<key-version>:<iv-hex>:<auth-tag-hex>:<ciphertext-hex>` — versioned so a future key
 * rotation can decrypt old rows against their own key while signing new ones with the new key,
 * rather than a migration that cannot tell which key a row used.
 *
 * @param ring - newest key first; see {@link parseVersionedKeyRing}
 * @param binding - the ring's HKDF label and the row/field this value is bound to
 */
export const encryptVersionedSecret = (
    plaintext: string,
    ring: readonly VersionedKey[],
    binding: SecretBinding
): string => {
    const { version, key } = ring[0];
    const iv = randomBytes(12);
    /**
     * AES-256-GCM needs a 32-byte key; the configured value is an operator-chosen string of any
     * length, so it is stretched with HKDF-SHA256 (`purpose` is the HKDF `info`, the domain
     * separation between rings) — see `./subkey`.
     */
    const cipher = createCipheriv('aes-256-gcm', deriveSubkey(key, binding.purpose), iv);
    // Associated data: authenticated but not stored, so it must be re-supplied to decrypt.
    cipher.setAAD(Buffer.from(binding.aad, 'utf8'));
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return `${version}:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${ciphertext.toString('hex')}`;
};

/**
 * The key version a stored ciphertext was written under — what a rotation job counts by.
 *
 * @param stored - a value written by {@link encryptVersionedSecret}
 */
export const keyVersionOf = (stored: string): string => stored.split(':', 1)[0];

/**
 * Decrypt a stored secret, against whichever ring entry wrote it.
 *
 * @param ring - every key this deployment still holds, in any order — lookup is by the
 *   ciphertext's own stamped label, not by position
 * @param binding - must equal the one it was encrypted under, or the auth tag fails
 * @param label - what to name the secret in the version-mismatch error, e.g. `'TOTP'` or
 *   `'webhook secret'`
 * @throws when the format is malformed, the stamped version names no key in the ring, or the auth
 *   tag does not match (tampering, or a key version this deployment has since dropped)
 */
export const decryptVersionedSecret = (
    stored: string,
    ring: readonly VersionedKey[],
    binding: SecretBinding,
    label: string
): string => {
    const [version, ivHex, tagHex, ciphertextHex] = stored.split(':', 4);
    const configured = ring.find((entry) => entry.version === version);
    if (!configured) throw new Error(`Unknown ${label} key version: ${version}`);

    const decipher = createDecipheriv(
        'aes-256-gcm',
        deriveSubkey(configured.key, binding.purpose),
        Buffer.from(ivHex, 'hex'),
        /**
         * The full 16-byte tag `encryptVersionedSecret` writes. Unset, Node also accepts a tag
         * truncated to as little as 4 bytes, which is far easier to forge.
         * https://nodejs.org/api/crypto.html#cryptocreatedecipherivalgorithm-key-iv-options
         */
        { authTagLength: AUTH_TAG_BYTES }
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    decipher.setAAD(Buffer.from(binding.aad, 'utf8'));
    return Buffer.concat([
        decipher.update(Buffer.from(ciphertextHex, 'hex')),
        decipher.final()
    ]).toString('utf8');
};

/**
 * Moves a stored secret onto the ring's newest key, under the same binding. A value already on
 * `ring[0]` comes back unchanged — byte for byte, since a fresh IV would make a no-op look like a
 * write — which is what makes a re-encryption job idempotent.
 *
 * @param stored - the value to move
 * @param ring - every key this deployment holds; the newest is the target
 * @param binding - the one `stored` was written under, and the one the result is written under
 * @param label - what to name the secret in an error, as for {@link decryptVersionedSecret}
 * @throws as {@link decryptVersionedSecret} does, so a corrupt row stops the job instead of being skipped
 */
export const rewrapVersionedSecret = (
    stored: string,
    ring: readonly VersionedKey[],
    binding: SecretBinding,
    label: string
): string =>
    keyVersionOf(stored) === ring[0].version
        ? stored
        : encryptVersionedSecret(
              decryptVersionedSecret(stored, ring, binding, label),
              ring,
              binding
          );
