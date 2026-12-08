/**
 * @module
 * How an invoice document is issued. The seller's own identity (legal name, VAT number, address)
 * lives in `site` (`services/operator-identity.ts`), and this module requires it at boot. Read
 * per call, so a test can vary it per case.
 */

import path from 'node:path';
import { defineConfig } from '@infrastructure/config/define';
import { int, text } from '@infrastructure/config/fields';
import { requireOperator } from '@modules/site';

/** How the invoice document is issued. */
export const invoicingConfig = defineConfig({
    name: 'invoicing',
    check: requireOperator('the invoicing module'),
    shape: {
        /** The e-invoicing provider the port resolves to. */
        NODE_EINVOICING_PROVIDER: text({ default: 'pdf', case: 'lower' }),
        /** Days a stored PDF is kept before the reaper removes it; 0 keeps none. */
        NODE_INVOICE_PDF_RETENTION_DAYS: int({ default: 30, min: 0 }),
        /** Years after the end of the issue year that the buyer block stays on a document. */
        NODE_INVOICE_BUYER_RETENTION_YEARS: int({ default: 10, min: 1 })
    }
});

/** The private directory the rendered PDFs are kept in until their retention window ends. */
export const documentStoreConfig = defineConfig({
    name: 'documentStore',
    shape: {
        NODE_DOCUMENT_STORE_PATH: text({ default: path.join('tmp', 'storage', 'documents') })
    }
});
