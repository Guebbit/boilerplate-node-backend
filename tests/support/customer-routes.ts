/**
 * The routes only the caller's own account may call, and the role that reaches them.
 *
 * The spec-walking suites send as an administrator so that a refusal is the controller's own and
 * never a permission gate. Enrolling a second factor acts on the caller's own account: an armed
 * administrator would be asked for a code first, so it is sent as a plain user.
 */
import type { Operation } from './spec-walk';

/** Enrolling a second factor on the caller's own account. */
const CUSTOMER_ROUTE_PREFIX = '/account/2fa';

/**
 * The seeded role that reaches an operation's controller.
 *
 * @param operation - the operation about to be called
 * @returns `user` for such a route, `admin` for every other
 */
export const roleReaching = (operation: Pick<Operation, 'path'>): 'user' | 'admin' =>
    operation.path.startsWith(CUSTOMER_ROUTE_PREFIX) ? 'user' : 'admin';
