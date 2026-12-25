/**
 * @module
 * Email adapter: EJS template rendering + delivery through the named transport, optionally via the
 * queue.
 *
 * @see docs/understand/email-and-rendering.md#email-pipeline
 */

/**
 * EJS = the HTML templating engine used for email bodies. `Data` is its type for the
 * variables interpolated into a template (`<%= user.name %>`).
 */
import ejs, { type Data } from 'ejs';
/**
 * nodemailer: `SendMailOptions` is `sendMail`'s own envelope shape — https://nodemailer.com/message/
 * The sending itself is a transport's job (`./mail-transports`); `smtp` is `./smtp-transport`.
 */
import type { SendMailOptions } from 'nodemailer';
/**
 * OTel semantic-convention keys for messaging spans — using the standard names lets tracing
 * backends render this as a messaging operation instead of an opaque span. Still incubating,
 * hence the `/incubating` subpath: the older `SEMATTRS_*` aliases are deprecated.
 */
import { ATTR_MESSAGING_SYSTEM } from '@opentelemetry/semantic-conventions/incubating';
import type { EmailJobPayload } from '@types';
import { logger } from '@infrastructure/adapters/logger';
import { mailConfig, supportEmail } from '@infrastructure/adapters/config';
import { resolveMailTransport } from '@infrastructure/adapters/mail-transports';
import { withSpan } from '@infrastructure/observability/tracer';
/**
 * The queue name comes from the adapter, not from the worker that drains it: producer and
 * consumer must agree on the spelling, and `infrastructure` may not import application code to get it.
 */
import { EMAIL_QUEUE, EMAIL_URGENT_QUEUE } from '@infrastructure/adapters/queue';
import { dispatchJob } from '@infrastructure/adapters/job-dispatch';
/**
 * Split into its own leaf module, with no `ejs`/`nodemailer` import of its own — see that
 * file's own header for why `tests/support/setup.ts` needs it kept that way. Re-exported below so
 * every OTHER caller keeps importing from this one file, the mail adapter's own public surface.
 */
import { templateFile } from '@infrastructure/adapters/template-registry';

export {
    registerTemplateDirectories,
    templateFile,
    registeredTemplateNames
} from '@infrastructure/adapters/template-registry';

/**
 * Renders one email into the complete envelope nodemailer takes: the EJS template becomes the HTML
 * body and the sender is the configured one.
 *
 * The message is built from NAMED fields, never by spreading the job's request: a forged job
 * cannot add `from`, `cc`, `bcc`, `headers`, `list`, `envelope` or anything else nodemailer reads.
 *
 * @param request - the job's request; only its named fields are read
 * @param templateName - the outbox name, without extension
 * @param data - variables interpolated into the EJS template
 */
const renderMessage = (
    request: EmailJobPayload['request'],
    templateName: string,
    data: Data
): Promise<SendMailOptions> =>
    /**
     * `renderFile` reads the template from disk and returns the interpolated HTML.
     * EJS caches compiled templates internally, so repeat sends skip recompilation.
     */
    /**
     * `data` is the WHOLE render context — no `t`, no locale lookup, nothing
     * ambient. Every string a template prints was translated by the producer while
     * the request that asked for the email was still alive, so this function (and
     * the worker that calls it, possibly in another process, hours later) does not
     * need to know what a locale is.
     */
    /**
     * `root: process.cwd()` — a template's own `/shared/templates/layouts/...`
     * include is root-relative (EJS: a leading `/` resolves against `root`, not
     * against the including file's own directory), so this stays correct however
     * deep under `src/modules/<name>/templates` the file itself now lives.
     * https://ejs.co/#docs (Includes)
     */
    ejs
        .renderFile(templateFile(templateName), { ...data }, { root: process.cwd() })
        .then((html) => ({
            // Always the configured sender: the job's own `from` is never read.
            from: mailConfig().NODE_SMTP_SENDER,
            to: request.to,
            subject: request.subject,
            text: request.text,
            /**
             * nodemailer `replyTo`: sets the Reply-To header — https://nodemailer.com/message/
             * A mail that names none gets the support address, so a customer's reply reaches a person
             * (the sender is a `noreply@` by default). `noReplyTo` sends none: a mail whose replies
             * must reach nobody.
             */
            ...(request.noReplyTo ? {} : { replyTo: request.replyTo ?? supportEmail() }),
            /**
             * nodemailer `messageId`, `inReplyTo` and `references`: the thread headers.
             * `References` repeats the one parent, which is all a two-mail thread needs.
             */
            ...(request.messageId === undefined ? {} : { messageId: request.messageId }),
            ...(request.inReplyTo === undefined
                ? {}
                : { inReplyTo: request.inReplyTo, references: request.inReplyTo }),
            // A producer that supplied its own HTML keeps it; otherwise the rendered template.
            html: request.html ?? html
        }));

/**
 * Send an email through the configured transport for the requested template and options.
 *
 * Sends synchronously — the caller's promise doesn't settle until the transport accepts the
 * message. Prefer `enqueueEmail` below on request paths, so a slow SMTP server can't stretch
 * out an HTTP response.
 *
 * @param request - the job's envelope (to, subject, ...). `from` is always the configured sender;
 *                  an `html` passed in replaces the rendered template.
 * @param templateName - the outbox name, without extension — see {@link EmailContent.template}
 * @param data - variables interpolated into the EJS template
 * @throws {Error} (as a rejection) when `NODE_MAIL_TRANSPORT` names a transport this process
 *   does not register
 */
export const sendTemplatedEmail = (
    request: EmailJobPayload['request'],
    templateName: string,
    data: Data
): Promise<void> => {
    // Wrap the entire email operation in an OTel span to track latency and failures.
    return withSpan('email.send', (span) => {
        /**
         * Span attributes = searchable/filterable dimensions on the trace. These let you ask
         * "which template is slowest?" in the tracing backend. Never the recipient: a trace
         * backend applies none of the logger's personal-field redaction.
         */
        span.setAttributes({
            /**
             * `messaging.system` — the transport being used. Standard key, so backends group
             * this alongside other messaging spans.
             */
            [ATTR_MESSAGING_SYSTEM]: mailConfig().NODE_MAIL_TRANSPORT,
            // Custom attribute: email template used to render the body.
            'email.template': templateName
        });

        return (
            /**
             * Inside the chain: an unknown transport name throws, and a throw from a function
             * typed as returning a promise would need every caller to try/catch as well.
             */
            Promise.resolve()
                .then(resolveMailTransport)
                .then((transport) =>
                    transport.send({
                        request,
                        templateName,
                        data,
                        render: () => renderMessage(request, templateName, data)
                    })
                )
                .then((info) => {
                    /**
                     * `messageId` is the transport's identifier — the handle you need to trace a
                     * specific email through mail-server logs or a provider dashboard. A
                     * transport that keeps the mail for a test to read has no receipt to log.
                     */
                    // Stryker disable next-line all
                    if (info) logger.info({ message: 'Message sent.', messageId: info.messageId });
                })
            /**
             * No .catch(): a rejection propagates so `withSpan` can mark the span as errored
             * and the caller (or the queue worker's nack path) can react.
             */
        );
    });
};

/**
 * One email's finished content: which template, and every string it prints.
 *
 * What a module's `emails.ts` returns and a controller hands to `enqueueEmail` — naming it keeps
 * the template and the copy it needs travelling together, in the one file that builds it.
 */
export interface EmailContent {
    /**
     * The name of this mail, prefixed with the module that owns it — `<module>.<template>`. No
     * extension: the demo outbox publishes this field and the paired frontend's e2e specs read it
     * to identify which mail they're looking at, so it's shared with a backend that's never heard
     * of EJS. {@link templateFile} adds the suffix at the one point the name becomes a path.
     */
    template: string;
    /** Subject line, already translated. */
    subject: string;
    /** Everything the template interpolates, already translated. */
    data: Record<string, unknown>;
}

/**
 * Queue-aware email dispatch — the function controllers should call. The job goes to the broker;
 * with the broker configured but down it is held in the durable fallback queue, and a worker sends
 * it; with no broker configured at all it is sent inline, at the cost of request latency. Never
 * rejects: a failure is logged and resolved, so a caller may fire and forget.
 *
 * The queue carries template *name* + data, not rendered HTML — rendering happens on the consumer
 * side. Adds nothing to `data`: every string the template prints was already produced by the
 * `emails.ts` builder that knows the template.
 *
 * @param request - the envelope, typed as the AsyncAPI contract's shape rather than Nodemailer's.
 *   Every field in it survives `JSON.stringify`, which is what makes the queued and inline paths
 *   the same call.
 * @param templateName - the mail's name, without an extension
 * @param data - everything the template prints, already translated
 * @param options - `urgent`: the mail a person is sitting on a screen waiting for (a link or code
 *   with a short life) goes to `worker.email.urgent`, its own queue and consumer, so ordinary mail
 *   never waits ahead of it. Meaningless on the inline path.
 */
export const enqueueEmail = (
    request: EmailJobPayload['request'],
    templateName: string,
    data: Data,
    options: { urgent?: boolean } = {}
): Promise<void> => {
    const { urgent = false } = options;
    /**
     * No `isQueueEnabled()` pre-check: `dispatchJob` answers `inline` with no I/O when the broker is
     * unconfigured, which the branch below sends inline.
     *
     * The type argument is the point: this literal is checked against the very type the worker
     * declares, so producer and consumer cannot drift apart silently. It is the GENERATED contract
     * type — `asyncapi.workers.yaml` declares `request` with `additionalProperties: false`, so a
     * local widening would permit a field the contract forbids.
     */
    const dispatch = dispatchJob<EmailJobPayload>({
        queue: urgent ? EMAIL_URGENT_QUEUE : EMAIL_QUEUE,
        /**
         * Must be JSON-serializable — `dispatchJob` stringifies it. Anything non-plain
         * (streams, Buffers, functions) in `request` would not survive the round trip.
         */
        payload: { request, templateName, data }
    }).then((outcome) => {
        if (outcome === 'inline') {
            // No broker configured: send directly.
            return sendTemplatedEmail(request, templateName, data);
        }
        // `debug` level: enqueueing is routine, and the worker logs the actual delivery.
        // Stryker disable all
        logger.debug({
            message: outcome === 'held' ? 'Email job held for a worker.' : 'Email job enqueued.',
            // Under `email`, the key the logger's personal-field mode hashes or redacts.
            email: request.to,
            template: templateName
        });
        // Stryker restore all
    });

    /**
     * Callers fire and forget — a rejection here has nobody left to catch it, and would otherwise
     * surface as an unhandled rejection with no request id and no idea which email was lost. Logged with the two facts needed to find it
     * (which template, which recipient), then resolved: a lost email is never worth failing the
     * request that triggered it.
     */
    return dispatch.catch((error: unknown) => {
        logger.error({
            message: 'Email dispatch failed; the message was not delivered.',
            template: templateName,
            // Under `email`, the key the logger's personal-field mode hashes or redacts.
            email: request.to,
            error
        });
    });
};
