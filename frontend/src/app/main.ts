import { bootClient } from '@azerothjs/kit/client';

import App from './App.ts';
import { watchChunks } from '../shared/lib/chunks.ts';
import { setRuntime } from '../shared/lib/runtime.ts';
import { isAndroid } from '../shared/lib/webkit.ts';
import { isLocale, loadCatalogue } from '../shared/i18n/locale.store.ts';

if (import.meta.env.DEV)
{
    const seed = Number(new URLSearchParams(window.location.search).get('seed'));
    if (Number.isFinite(seed) && seed > 0)
    {
        setRuntime({ seed });
    }

    try
    {
        const { installDevtools } = await import('@azerothjs/devtools');
        installDevtools();
    }
    catch (error)
    {
        console.warn('[dev] devtools unavailable; continuing without the panel.', error);
    }
}

watchChunks();

if (isAndroid())
{
    document.documentElement.dataset.os = 'android';
}

const lang = document.documentElement.lang;

if (isLocale(lang) && lang !== 'en')
{
    await loadCatalogue(lang);
}

bootClient(App);
