/**
 * @module
 * `NODE_FRONTEND_LINK_PERSONAL_TOKENS` moves the page the token mails point to. The default path is
 * held by the mails' own test.
 */

import { personalTokensLink } from '../../config';
import { setEnvironment, withoutEnvironmentInThisFile } from '@tests/environment';

withoutEnvironmentInThisFile(['NODE_FRONTEND_URL', 'NODE_FRONTEND_LINK_PERSONAL_TOKENS']);

it('builds the link from the path the deployment set', () => {
    setEnvironment({
        NODE_FRONTEND_URL: 'https://shop.example',
        NODE_FRONTEND_LINK_PERSONAL_TOKENS: 'me/tokens'
    });

    expect(personalTokensLink('it')).toBe('https://shop.example/it/me/tokens');
});
