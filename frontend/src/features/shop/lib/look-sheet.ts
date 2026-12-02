import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { itemName } from './shop.ts';

/** Opens the sheet about a look or a bundle, and settles once it is closed. */
export async function openLook(item: string)
{
    try
    {
        const module = await import('../components/look-sheet.component.ts');

        await useOverlay().open(module.default, { item }, { label: itemName(item, useLocale()), id: 'look-sheet' }).closed;
    }
    catch (error)
    {
        useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'look-sheet' });
    }
}
