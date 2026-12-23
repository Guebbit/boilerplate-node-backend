/**
 * @module
 * The one collection this module owns: `apikeys`, one document per minted machine-to-machine
 * credential. The secret itself is never stored — only `hash`, a sha256 digest (see
 * `./credentials`) — so a database leak alone can never forge a credential.
 *
 * @see docs/reference/data.md#the-two-halves
 */

import { model, Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import { applySerialization } from '@infrastructure/persistence/serialize';

/** One minted machine-to-machine credential. */
export interface ApiKeyDocument extends Document {
    tenant: string;
    name: string;
    publicPrefix: string;
    hash: string;
    permissions: string[];
    createdByUserId?: string;
    /**
     * The account's session epoch the minting session was proved under, ms; absent once the owner's
     * account was erased. A key with none is revoked at the next event that ends sessions.
     */
    sessionEpoch?: number;
    lastUsedAt?: Date;
    expiresAt: Date;
    revokedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

/** Mongoose model type for {@link ApiKeyDocument}. */
export type ApiKeyModel = Model<ApiKeyDocument>;

/** Credential collection schema. */
export const apiKeySchema = new Schema<ApiKeyDocument, ApiKeyModel>(
    {
        // The organisation this key belongs to, as in `webhooks/model.ts`.
        tenant: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        name: {
            type: String,
            required: true,
            trim: true
        },
        /**
         * `unique: true` is a database fact, not just an index: two credentials sharing a prefix
         * would make `findActiveByPrefix` ambiguous about which hash to verify against.
         */
        publicPrefix: {
            type: String,
            required: true,
            unique: true
        },
        hash: {
            type: String,
            required: true
        },
        permissions: {
            type: [String],
            required: true,
            validate: {
                validator: (value: string[]) => value.length > 0,
                message: 'A credential must hold at least one permission.'
            }
        },
        // Absent once the owner's account was erased: the key keeps working, ownerless.
        createdByUserId: {
            type: String
        },
        // Cleared with the owner, like `createdByUserId`: see `revokeAllMintedBy`.
        sessionEpoch: {
            type: Number
        },
        lastUsedAt: {
            type: Date
        },
        // Every credential expires: required at mint, and kept between now and a year ahead by the service.
        expiresAt: {
            type: Date,
            required: true
        },
        revokedAt: {
            type: Date
        }
    },
    { timestamps: true }
);

// "This tenant's credentials, newest first" — the admin list's own read.
apiKeySchema.index({ tenant: 1, createdAt: -1 });

/**
 * Wire shape: `_id` → `id`, drops `tenant` (implicit in who is asking), `hash` (never leaves this
 * module — a serialized credential must never be the thing an attacker reads to forge one) and
 * `createdByUserId` (an internal detail the audit trail carries via `actorUserId`, not a field
 * this contract exposes) and `sessionEpoch` (which session made the key, for the revoke alone).
 */
export const applyApiKeyTransform = applySerialization(apiKeySchema, {
    omit: ['tenant', 'hash', 'createdByUserId', 'sessionEpoch']
});

/** Credential model entrypoint. Collection name `apikeys`. */
export const apiKeyModel = model<ApiKeyDocument, ApiKeyModel>('ApiKey', apiKeySchema);
