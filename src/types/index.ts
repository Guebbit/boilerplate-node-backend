/**
 * @module
 * The public type barrel: re-exports generated API models, generated AsyncAPI types, and the
 * hand-written auth context DTO, so consumers import from one path (`@types`) regardless of which
 * of the three a type actually comes from.
 */

export * from '@api/models';

/**
 * Re-export generated AsyncAPI types so consumers use a single import path. The file is named
 * after the spec it comes from — `npm run gen:asyncapi` writes it from `asyncapi.yaml` — and the
 * paired frontend names its own the same way, from its own copy of the shared half.
 */
export * from './asyncapi.generated';

// Auth context DTO (DIP: transport-safe user representation)
export type {
    AuthContext,
    AuthorizationScope,
    Caller,
    CallerContext,
    CredentialKind,
    Resolution,
    ResolveMissReason,
    ResolveOptions,
    SessionClock,
    PlatformCaller,
    TenantCaller,
    TenantCallerContext
} from './auth-context';

// The scopes, as a value a schema's `enum` can use.
export { AUTHORIZATION_SCOPES } from './auth-context';

// The compile-time "same members" check of two unions.
export type { SameMembers } from './same-members';

// The server-decided image half of a write (wire `imageUrl` is `null`-only).
export type { ServerImageFields, WithServerImage } from './server-image';

/**
 * A module's rate-limit budget data — shared between kernel/registry.ts's manifest field and
 * infrastructure's own limiter factory, which may not import kernel.
 */
export type { RateLimitBudget } from './rate-limit-budget';
