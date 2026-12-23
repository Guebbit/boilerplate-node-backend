/**
 * @module
 * Audit actions this module emits, declared by augmentation — see `modules/account/audit.ts` for
 * why. Making and revoking a token are the writes an incident question gets asked about later.
 * An act done WITH a token is recorded by the request's own context: the owner as `actorUserId`,
 * the token as `actorCredentialId` (`pat_` + 8).
 */

/** The audit action vocabulary this module owns. */
export const personalTokensAuditActions = {
    AUTH_PERSONAL_TOKEN_CREATED: 'auth.personal_token.created',
    AUTH_PERSONAL_TOKEN_REVOKED: 'auth.personal_token.revoked',
    ADMIN_PERSONAL_TOKEN_REVOKED: 'admin.personal_token.revoked',
    /** Every live token a person made was revoked because their sessions ended (`metadata.reason` says how). */
    SYSTEM_PERSONAL_TOKENS_REVOKED_ON_COMPROMISE: 'system.personal_tokens.revoked_on_compromise'
} as const;

/** Registers this module's actions into the app-wide `AuditActionMap` union. */
declare module '@infrastructure/observability/audit' {
    interface AuditActionMap {
        personalTokens: (typeof personalTokensAuditActions)[keyof typeof personalTokensAuditActions];
    }
}
