import type { GameId } from '../../../shared/data/games.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

/**
 * Opens a game's full rules. The sheet and its words are fetched on the first open, so neither the
 * game's page nor its table carries every game's rule book before anybody asks for one.
 */
export async function openRules(game: GameId)
{
    try
    {
        const module = await import('../components/rules-sheet.component.ts');

        await useOverlay().open(module.default, { game }, { label: useLocale().t('rules.title'), id: 'rules-sheet' }).closed;
    }
    catch (error)
    {
        useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'rules-sheet' });
    }
}
