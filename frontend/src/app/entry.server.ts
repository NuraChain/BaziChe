import { createPageRenderer } from '@azerothjs/kit/ssr';

import App from './App.ts';
import { site as arSite } from '../locales/ar/site.ts';
import { site as esSite } from '../locales/es/site.ts';
import { site as faSite } from '../locales/fa/site.ts';
import { site as frSite } from '../locales/fr/site.ts';
import { site as hiSite } from '../locales/hi/site.ts';
import { site as ptSite } from '../locales/pt/site.ts';
import { site as ruSite } from '../locales/ru/site.ts';
import { site as trSite } from '../locales/tr/site.ts';
import { site as zhSite } from '../locales/zh/site.ts';
import { routes } from './routes.ts';
import { registerCatalogue } from '../shared/i18n/locale.store.ts';

registerCatalogue({ fa: faSite, ar: arSite, es: esSite, pt: ptSite, hi: hiSite, zh: zhSite, ru: ruSite, fr: frSite, tr: trSite });

export { routes };
export const renderPage = createPageRenderer(App, routes);
