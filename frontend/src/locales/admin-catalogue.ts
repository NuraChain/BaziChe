import { registerCatalogue } from '../shared/i18n/locale.store.ts';
import { admin as adminEn } from './en/admin.ts';
import { admin as adminFa } from './fa/admin.ts';

registerCatalogue({ en: adminEn, fa: adminFa });
