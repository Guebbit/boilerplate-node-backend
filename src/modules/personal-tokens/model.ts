/**
 * @module
 * The one collection this module owns: `personaltokens`, one document per token. The secret is
 * never stored, only `hash`, a sha256 digest (see `./credentials`), so a database leak alone can
 * never forge a token.
 *
 * @see docs/reference/data.md#the-two-halves
 */

import { model, Schema } from 'mongoose';
import type { Document, Model } from 'mongoose';
import { applySerialization } from '@infrastructure/persistence/serialize';

/** One personal token. */
export interface PersonalTokenDocument extends Document {
    tenant: string;
    userId: string;
    name: string;
    publicPrefix: string;
    hash: string;
    permissions: string[];
    /**
     * The account's session epoch (ms) the creating session was proved under: which login made this
     * token. A token without one is revoked at the next event. Never on the wire.
     */
    sessionEpoch: number;
    lastUsedAt?: Date;
    expiresAt: Date;
    revokedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

/** Mongoose model type for {@link PersonalTokenDocument}. */
export type PersonalTokenModel = Model<PersonalTokenDocument>;

/** Token collection schema. */
export const personalTokenSchema = new Schema<PersonalTokenDocument, PersonalTokenModel>(
    {
        tenant: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        // The person the token acts for, stored as a plain string like `apikeys.createdByUserId`.
        userId: {
            type: String,
            required: true,
            index: true
        },
        name: {
            type: String,
            required: true,
            trim: true
        },
        /** A database fact, as for api keys: two tokens sharing a prefix would make the lookup ambiguous. */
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
                message: 'A token must hold at least one permission.'
            }
        },
        // What lets the wholesale revoke take a token made by a session the change ended, however
        // late the row was stamped: see `revokeAllMadeBy`.
        sessionEpoch: {
            type: Number,
            required: true
        },
        lastUsedAt: {
            type: Date
        },
        // Every token expires: required at creation, kept between now and a year ahead by the service.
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

// "This tenant's tokens, newest first" — the staff list's own read.
personalTokenSchema.index({ tenant: 1, createdAt: -1 });

/**
 * Wire shape: `_id` → `id`, drops `tenant`, `hash` and `sessionEpoch` (neither leaves this module)
 * and `userId` (the list asks for the owner's name separately, and an own list needs no owner at all).
 */
export const applyPersonalTokenTransform = applySerialization(personalTokenSchema, {
    omit: ['tenant', 'hash', 'userId', 'sessionEpoch']
});

/** Token model entrypoint. Collection name `personaltokens`. */
export const personalTokenModel = model<PersonalTokenDocument, PersonalTokenModel>(
    'PersonalToken',
    personalTokenSchema
);
