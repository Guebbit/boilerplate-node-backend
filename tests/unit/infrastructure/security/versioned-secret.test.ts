/**
 * AES-256-GCM at rest, versioned — see `src/infrastructure/security/versioned-secret.ts`.
 * Each module's thin wrapper over it is tested by the module for a
 * round trip; the crypto, the ring lookup and the version-mismatch behaviour underneath are
 * tested once, here.
 */

import {
    encryptVersionedSecret,
    decryptVersionedSecret,
    parseVersionedKeyRing,
    rewrapVersionedSecret,
    keyVersionOf,
    type SecretBinding,
    type VersionedKey
} from '@infrastructure/security/versioned-secret';

/** One key of the ring. */
const KEY: VersionedKey = { version: 'v1', key: 'test-key-material' };

/** A ring holding only KEY. */
const RING: VersionedKey[] = [KEY];

/** The binding the secrets are encrypted under. */
const BIND: SecretBinding = { purpose: 'pii', aad: 'tests:field:1' };

describe('encryptVersionedSecret / decryptVersionedSecret', () => {
    it('round-trips a plaintext secret', () => {
        const ciphertext = encryptVersionedSecret('hello-world', RING, BIND);
        expect(decryptVersionedSecret(ciphertext, RING, BIND, 'test')).toBe('hello-world');
    });

    it('never stores the plaintext inside the ciphertext', () => {
        const ciphertext = encryptVersionedSecret('a-very-guessable-secret', RING, BIND);
        expect(ciphertext).not.toContain('a-very-guessable-secret');
    });

    it('stamps the ciphertext with the key version, colon-delimited from iv/tag/data', () => {
        const ciphertext = encryptVersionedSecret('x', RING, BIND);
        expect(ciphertext.split(':')).toHaveLength(4);
        expect(ciphertext.startsWith('v1:')).toBe(true);
    });

    it('produces a different ciphertext each time (a fresh IV), same plaintext', () => {
        const a = encryptVersionedSecret('same-plaintext', RING, BIND);
        const b = encryptVersionedSecret('same-plaintext', RING, BIND);
        expect(a).not.toBe(b);
        expect(decryptVersionedSecret(a, RING, BIND, 'test')).toBe(
            decryptVersionedSecret(b, RING, BIND, 'test')
        );
    });

    it('throws on an unknown key version rather than silently misreading the row', () => {
        const ciphertext = encryptVersionedSecret('x', RING, BIND).replace(/^v1:/, 'v99:');
        expect(() => decryptVersionedSecret(ciphertext, RING, BIND, 'widget')).toThrow(
            /Unknown widget key version: v99/
        );
    });

    it('throws when the ciphertext or auth tag has been tampered with', () => {
        const ciphertext = encryptVersionedSecret('tamper-me', RING, BIND);
        const [version, iv, tag, data] = ciphertext.split(':', 4);
        const flippedData = data.slice(0, -2) + (data.at(-2) === '0' ? '1' : '0') + data.at(-1);
        expect(() =>
            decryptVersionedSecret(`${version}:${iv}:${tag}:${flippedData}`, RING, BIND, 'test')
        ).toThrow(/unable to authenticate data/);
    });

    it('refuses a truncated auth tag, which would be far easier to forge', () => {
        const ciphertext = encryptVersionedSecret('JBSWY3DPEHPK3PXP', RING, BIND);
        const [version, iv, tag, data] = ciphertext.split(':', 4);

        expect(() =>
            decryptVersionedSecret(
                `${version}:${iv}:${tag.slice(0, 8)}:${data}`,
                RING,
                BIND,
                'TOTP'
            )
        ).toThrow(/authentication tag length/);
    });

    it('rotation: encrypts under the newest (first) ring entry, decrypts old rows against the entry they were written under', () => {
        const oldRing = [KEY];
        const oldCiphertext = encryptVersionedSecret('written-before-rotation', oldRing, BIND);

        // Rotate: prepend the new key, keep the old one so its ciphertexts still decrypt.
        const rotatedRing = [{ version: 'v2', key: 'rotated-key-material' }, KEY];
        const newCiphertext = encryptVersionedSecret('written-after-rotation', rotatedRing, BIND);

        expect(newCiphertext.startsWith('v2:')).toBe(true);
        expect(decryptVersionedSecret(oldCiphertext, rotatedRing, BIND, 'test')).toBe(
            'written-before-rotation'
        );
        expect(decryptVersionedSecret(newCiphertext, rotatedRing, BIND, 'test')).toBe(
            'written-after-rotation'
        );
    });

    it('rotation: a row under a key dropped from the ring fails loudly instead of misreading', () => {
        const ciphertext = encryptVersionedSecret('x', [KEY], BIND);
        const droppedRing = [{ version: 'v2', key: 'rotated-key-material' }];
        expect(() => decryptVersionedSecret(ciphertext, droppedRing, BIND, 'widget')).toThrow(
            /Unknown widget key version: v1/
        );
    });
});

describe('parseVersionedKeyRing', () => {
    it('treats an unset env var as an empty ring', () => {
        expect(parseVersionedKeyRing(undefined)).toEqual([]);
    });

    it('labels each key by its own fingerprint: stable for one key, different between two, never holding a colon', () => {
        const [first] = parseVersionedKeyRing('plain-secret');
        const [again, other] = parseVersionedKeyRing('plain-secret,another-secret');

        expect(first).toEqual({ version: again.version, key: 'plain-secret' });
        expect(other.version).not.toBe(again.version);
        expect(first.version).toMatch(/^[\da-f]{16}$/);
    });

    it('reads the ring newest first, without a written label', () => {
        const ring = parseVersionedKeyRing('new-secret,old-secret');

        expect(ring.map((entry) => entry.key)).toEqual(['new-secret', 'old-secret']);
    });

    it('ignores a written name: prefix, so a key reads the same with or without it', () => {
        expect(parseVersionedKeyRing('v2:new-secret,v1:old-secret')).toEqual(
            parseVersionedKeyRing('new-secret,old-secret')
        );
    });

    it('opens the rows of two keys the operator wrote with the same prefix (they no longer collide)', () => {
        const ring = parseVersionedKeyRing('v1:new-secret,v1:old-secret');
        const oldOnly = parseVersionedKeyRing('old-secret');
        const written = encryptVersionedSecret('written-by-old', oldOnly, BIND);

        expect(decryptVersionedSecret(written, ring, BIND, 'test')).toBe('written-by-old');
        expect(keyVersionOf(encryptVersionedSecret('x', ring, BIND))).toBe(ring[0].version);
    });

    it('refuses a ciphertext moved to another row or field (different AAD)', () => {
        const ciphertext = encryptVersionedSecret('bound', RING, BIND);
        const elsewhere: SecretBinding = { purpose: 'pii', aad: 'tests:field:2' };

        expect(() => decryptVersionedSecret(ciphertext, RING, elsewhere, 'test')).toThrow(
            /unable to authenticate data/
        );
    });

    it('refuses a ciphertext read under another ring purpose (different HKDF label)', () => {
        const ciphertext = encryptVersionedSecret('bound', RING, BIND);
        const otherRing: SecretBinding = { purpose: 'totp', aad: BIND.aad };

        expect(() => decryptVersionedSecret(ciphertext, RING, otherRing, 'test')).toThrow(
            /unable to authenticate data/
        );
    });
});

describe('keyVersionOf / rewrapVersionedSecret', () => {
    const rotated: VersionedKey[] = [{ version: 'v2', key: 'rotated-key-material' }, KEY];

    it('reads the stamped version', () => {
        expect(keyVersionOf(encryptVersionedSecret('x', RING, BIND))).toBe('v1');
    });

    it('moves a value onto the newest key, same plaintext, same binding', () => {
        const old = encryptVersionedSecret('keep-me', RING, BIND);

        const moved = rewrapVersionedSecret(old, rotated, BIND, 'test');

        expect(keyVersionOf(moved)).toBe('v2');
        expect(decryptVersionedSecret(moved, rotated, BIND, 'test')).toBe('keep-me');
    });

    it('returns a value already on the newest key untouched, byte for byte', () => {
        const current = encryptVersionedSecret('keep-me', rotated, BIND);

        expect(rewrapVersionedSecret(current, rotated, BIND, 'test')).toBe(current);
    });

    it('refuses a value whose binding is wrong instead of re-encrypting it under the right one', () => {
        const old = encryptVersionedSecret('keep-me', RING, BIND);
        const elsewhere: SecretBinding = { purpose: 'pii', aad: 'tests:field:2' };

        expect(() => rewrapVersionedSecret(old, rotated, elsewhere, 'test')).toThrow(
            /unable to authenticate data/
        );
    });
});
