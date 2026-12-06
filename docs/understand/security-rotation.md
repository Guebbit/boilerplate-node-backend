---
type: concept
audience: [developer, architect]
---

# Security: key and credential rotation

How the encryption-key ring works. The steps to rotate are in [Rotate keys and credentials](../operate/key-rotation.md).

## Encryption-key rings

`NODE_PII_ENCRYPTION_KEY` is a **ring**: `<new-secret>,<old-secret>`, newest first, `parseVersionedKeyRing` in
`@infrastructure/security/versioned-secret`. Each key's label is the fingerprint of an HKDF subkey of
the key (so it never publishes a hash of the key), `versioned-secret.ts` stamps every ciphertext it
writes with the label of the entry that wrote it, and a decrypt looks up the STORED label rather than
assuming `ring[0]`. An operator writes no label; a `name:` prefix on an entry is accepted and ignored.
Two keys written without labels, or with the same one, therefore can no longer make old data unreadable.

The database passwords and the restic password are not rings: how to change them is in
[Rotate keys and credentials](../operate/key-rotation.md#database-and-backup-credentials).

## Read next

- [security](./security.md): the hub this page belongs to.
