import type { GameId } from '../../../data/games.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../stores/overlay.store.ts';
import { useToasts } from '../../../stores/toasts.store.ts';
import { whyFailed } from '../../../lib/failure.ts';

export function findGame(game: GameId)
{
    void import('../components/quick-finder.component.ts')
        .then((module) => useOverlay().open(module.default, { game }, { label: useLocale().t('quickMatch.title'), id: 'quick-finder' }))
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'quick-finder' }));
}
