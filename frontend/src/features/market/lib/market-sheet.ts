import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

/** Opens the market on a game the reader watches, and settles once it is closed. */
export async function openMarket(match: string)
{
    try
    {
        const module = await import('../components/market-sheet.component.ts');

        await useOverlay().open(module.default, { match }, { label: useLocale().t('market.title'), id: 'market-sheet' }).closed;
    }
    catch (error)
    {
        useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'market-sheet' });
    }
}
