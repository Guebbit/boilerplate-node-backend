import path from 'node:path';
import type { EmailContent } from '@infrastructure/adapters/mailer';
import { translator } from '@infrastructure/i18n';
import { registerTemplateDirectories } from '@infrastructure/adapters/template-registry';

/**
 * A mail template of the tests' own, because this tier ships none: the mailer's rules (named
 * fields, transport choice, queue or inline, one language per mail) are proven through it, and
 * a fork's first real template is proven the same way.
 */

/** Where `fixture.notice.ejs` lives. */
export const FIXTURE_MAIL_DIRECTORY = path.join(__dirname, 'fixtures', 'mail');

/** The outbox name of the one fixture template: `<owner>.<mail-name>`, as every template is. */
export const FIXTURE_TEMPLATE = 'fixture.notice';

/**
 * Every variable the fixture template interpolates, the finished copy a producer would resolve.
 * A missing one is an EJS ReferenceError, not a blank line.
 */
export const FIXTURE_DATA = {
    locale: 'en',
    pageMetaTitle: 'Notice',
    greeting: 'Hello, Ada!',
    body: 'Something happened to your note.',
    footer: 'Sent by our team.'
};

/** The number the footer's copy interpolates, so the footer is a string of its own. */
export const FIXTURE_BODY_MAXIMUM = 10;

/** Makes {@link FIXTURE_TEMPLATE} a registered template for the rest of the file. */
export const registerFixtureMail = (): void => {
    registerTemplateDirectories([FIXTURE_MAIL_DIRECTORY]);
};

/**
 * The copy of the fixture mail in one language, resolved into finished strings as every module's
 * `emails.ts` does: the template renders later, with no locale store to resolve against, so the
 * language is an explicit argument. Subject, body and footer are three different dictionary entries, so each locale has its
 * own and a swap of two fields shows.
 *
 * @param locale - the recipient's language
 * @param name - the display name for the greeting
 */
export const fixtureNoticeEmail = (locale: string, name: string): EmailContent => {
    const t = translator(locale);
    return {
        template: FIXTURE_TEMPLATE,
        subject: t('notes.not-found'),
        data: {
            locale,
            pageMetaTitle: t('notes.not-found'),
            greeting: name,
            body: t('notes.cover-missing'),
            footer: t('notes.error-body-too-long', { maximum: FIXTURE_BODY_MAXIMUM })
        }
    };
};
