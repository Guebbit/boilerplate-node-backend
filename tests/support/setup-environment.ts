/**
 * @module
 * The worker's default environment — jest's `setupFiles`, imported FIRST by `setup.ts`.
 *
 * Why a file of its own: the config store reads `process.env` once, at the first read. `setup.ts`
 * imports i18n and the validation messages, which may read config as they load; a write that came
 * after those imports would land after the snapshot and never be seen. Imports evaluate in order,
 * so this file's writes come before anything that could read.
 *
 * Every line below is a default (`??=`): a real environment variable wins.
 *
 * Budgets are raised here; business rules (a cap, a per-line ceiling) never are. The scenario
 * suites build the demo shop in this environment, so a rule raised here passes a seed that
 * production refuses. A case that needs a looser rule sets it itself, with `withEnvironmentOverrides`.
 */

/**
 * 100x the live default (`DEFAULT_RATE_LIMIT_MAX` in `src/infrastructure/http/middlewares/rate-limit.ts`).
 *
 * Why:      a suite issues far more requests than a person, all from one source address, so the
 *           per-IP limiter sees one very busy client and later tests fail with 429s unrelated to
 *           what they assert.
 * Raised:   not disabled, so a runaway loop still terminates. A literal, not imported from
 *           `rate-limit.ts`: importing it here would evaluate `buildRateLimiter()` before this line
 *           sets the variable it reads.
 * Sized by: the FUZZ suite, which sets the floor. It fires `TEST_FUZZ_RUNS` requests at every
 *           non-multipart operation three times (admin, customer, anonymous) from one address, so
 *           more than a window's worth lands in a minute. The nightly raises `TEST_FUZZ_RUNS`;
 *           this sits well above what the gate's default needs.
 * Symptom:  a 429 is a status no endpoint declares, so the contract assertion fails and points
 *           here, not at anything real. If a new module tips it, raise it again.
 */
process.env.NODE_RATE_LIMIT_MAX ??= '100000';

/**
 * `uploadLimiter` needs the same treatment: it spends its budget on a SUCCESSFUL upload, and any
 * suite uploading an image more than `DEFAULT_UPLOAD_RATE_LIMIT_MAX` (20) times from one
 * address inside a window would trip it on an otherwise-passing run.
 */
process.env.NODE_UPLOAD_RATE_LIMIT_MAX ??= '1000';

/**
 * `createNoteLimiter` needs the same treatment: keyed on the ACCOUNT, and a contract suite
 * creates many notes as the one signed-in caller.
 */
process.env.NODE_NOTE_RATE_LIMIT_MAX ??= '1000';

/**
 * The shared window every limiter above measures against
 * (`NODE_RATE_LIMIT_WINDOW_MS`, one minute by default) — raised tenfold for the same reason as the
 * budgets themselves: a suite spends a window's worth of requests in milliseconds, so a
 * real one-minute window would roll over mid-run and leave two requests fired a heartbeat
 * apart reading inconsistent budgets.
 */
process.env.NODE_RATE_LIMIT_WINDOW_MS ??= '600000';

/**
 * `apiKeyLimiter` needs the same treatment: keyed on the credential rather than the address, so
 * a suite driving many requests under one seeded api-key would otherwise trip a 429 the fuzz
 * suite's spec check does not expect.
 */
process.env.NODE_API_KEY_RATE_LIMIT_MAX ??= '1000';

/** The one user-facing support address; mail config refuses to load without it. */
process.env.NODE_SUPPORT_EMAIL ??= 'support@example.com';

/**
 * The per-query time limit stays wired in, at a ceiling a contended machine cannot trip: the real
 * 5 s default is a production number, and a suite that fails when the host is busy is not testing
 * the code. `tests/integration/persistence/query-time-limit.test.ts` sets its own, small one.
 */
process.env.NODE_MONGO_MAX_TIME_MS ??= '60000';

/**
 * The pseudonymisation root. There is no built-in key: with it unset every
 * keyed digest (a logged email, a rate-limit identity, an idempotency fingerprint) throws.
 */
process.env.NODE_PSEUDONYM_KEY ??= 'test-pseudonym-key-for-the-suite';

/** The PII encryption ring (`src/infrastructure/security/pii-encryption.ts`). */
process.env.NODE_PII_ENCRYPTION_KEY ??= 'test-pii-encryption-key';

/**
 * The mail transport every suite runs on: the `log` double, which renders the message and opens no
 * socket. Assigned, not defaulted: a suite must never reach a real mail server whatever the shell
 * or `.env` says. A suite that wants another (`smtp` with a mocked nodemailer, `outbox`) names it
 * through `setEnvironment`.
 */
process.env.NODE_MAIL_TRANSPORT = 'log';

/**
 * Declares this environment mail-capable. Nothing is actually delivered — nodemailer runs on
 * `jsonTransport` under `NODE_ENV=test` — but a suite that sees no mail host would be testing the
 * deployment check rather than the code.
 */
process.env.NODE_SMTP_HOST ??= 'smtp.test.invalid';

/**
 * Mongoose prints a notice when it loads while a file has jest's mock timers on. Fake timers are
 * deliberate in the suites that use them, so the notice is not a finding.
 * https://mongoosejs.com/docs/jest.html
 */
process.env.SUPPRESS_JEST_WARNINGS ??= 'true';
