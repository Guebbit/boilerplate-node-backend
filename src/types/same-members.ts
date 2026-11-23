/**
 * @module
 * The compile-time "these two unions name the same members" check, written once. A pair that must
 * not drift — a list the app tier owns and the contract's enum of the same values — asserts it as
 * `const X: SameMembers<A, B> = true`, so a member added on one side fails `tsc`.
 */

/** Resolves to `true` only when two unions name exactly the same members. */
export type SameMembers<TA, TB> = [TA] extends [TB] ? ([TB] extends [TA] ? true : false) : false;
