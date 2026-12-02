import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

export function inviteTo(tableId: string)
{
    void import('../components/invite-sheet.component.ts')
        .then((module) => useOverlay().open(module.default, { tableId }, { label: useLocale().t('play.lobby.invite') }))
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'invite-sheet' }));
}
