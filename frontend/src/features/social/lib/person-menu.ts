import type { MatchPlayer } from '../../../engine/core/match.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

const SHEET = 'person-menu';

/** Opens the sheet about a person; from their plate at a table it is handed what they wear there. */
export function aboutPerson(personId: string, look?: MatchPlayer['look'], ai?: boolean)
{
    void import('../components/person-actions.component.ts')
        .then((module) => useOverlay().open(module.default, { personId, ai, ...(look === undefined ? {} : { look }) }, { label: useLocale().t('actions.title'), id: SHEET }))
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: SHEET }));
}
