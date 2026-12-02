import type { GameId } from '../../../shared/data/games.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

export function findGame(game: GameId)
{
    void import('../components/quick-finder.component.ts')
        .then((module) => useOverlay().open(module.default, { game }, { label: useLocale().t('quickMatch.title'), id: 'quick-finder' }))
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'quick-finder' }));
}
