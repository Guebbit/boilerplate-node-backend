/**
 * `scripts/eslint/comment-links` still fires — a LIVENESS check, not a case table.
 *
 * The exhaustive cases are gone on purpose. Each local rule runs against this repo's own ~1,000
 * files on every `npm run lint`, so a FALSE POSITIVE surfaces in seconds and needs no test. What
 * `lint` cannot show is the other direction: a rule that has quietly stopped matching anything
 * looks exactly like a clean run. One known-bad input per check is what tells the two apart.
 */
import { RuleTester } from 'eslint';
import { commentLinks } from '../../../../scripts/eslint/comment-links';

/** Runs the rule against its valid and invalid snippets. */
const tester = new RuleTester({
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
});

tester.run('comment-links', commentLinks as never, {
    valid: [
        // A tracked name passes, wherever in the tree it sits. So does the folder named on its own.
        '// See CLAUDE.md and RULES.md.\nconst a = 1;',
        '// Lint skips `.work/`.\nconst a = 1;'
    ],
    invalid: [
        {
            code: '// Built by src/infrastructure/adapters/no-such-file.ts.\nconst a = 1;',
            errors: [{ messageId: 'stale' }]
        },
        {
            code: '// The steps are in .work/notes.txt.\nconst a = 1;',
            errors: [{ messageId: 'private' }]
        },
        {
            code: '// The float dust NO_SUCH_PLAN.md flags.\nconst a = 1;',
            errors: [{ messageId: 'private' }]
        }
    ]
});
