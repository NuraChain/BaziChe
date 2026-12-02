import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

const SHEET = 'play-with';

export const playingWith = () => useOverlay().items().some((entry) => entry.id === SHEET && entry.phase !== 'closing');

export function playWith(personId: string, teamable: boolean)
{
    void import('../../social/components/play-with-sheet.component.ts')
        .then((module) => useOverlay().open(
            module.default,
            { personId, teamable },
            { label: useLocale().t('party.sheet.title', { name: usePeople().byHandle(personId)?.displayName ?? personId }), id: SHEET }
        ))
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: SHEET }));
}
