/**
 * @module
 * The product list finds a product by the word it has in the language the request picks — the
 * shop's own entity for a rule `tests/integration/language-negotiation.test.ts` proves on the example.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api } from '@tests/http';
import { givenLocale } from '@modules/locales/tests/factories';
import { localeService } from '@modules/locales';
import { resolveTranslatables } from '@kernel/registry';
import { enabledModules } from '../../../../modules';
import {
    refreshLocaleOverrides,
    registerLocaleOverrideProvider,
    resetLocaleOverrides
} from '@infrastructure/i18n';
import { createProduct } from '../factories';

setupTestDb();

beforeAll(() => {
    localeService.setTranslatables(resolveTranslatables(enabledModules));
    registerLocaleOverrideProvider(() => localeService.readLocaleOverlay());
});

afterEach(() => {
    resetLocaleOverrides();
});

afterAll(() => {
    localeService.setTranslatables({});
    registerLocaleOverrideProvider(undefined);
});

describe('a language that exists only as database rows', () => {
    it('finds a product by the word it has in that language', async () => {
        await givenLocale('es');
        const product = await createProduct({ title: 'Lamp' });
        await localeService.updateEntityTranslations('product', String(product._id), {
            es: { fields: { title: 'Lámpara' } }
        });
        await refreshLocaleOverrides();

        const response = await api()
            .get('/products')
            .query({ text: 'lámpara' })
            .set('Accept-Language', 'es');

        expect(response.status).toBe(200);
        expect((response.body.items as { id: string }[]).map((item) => item.id)).toEqual([
            String(product._id)
        ]);
    });
});
