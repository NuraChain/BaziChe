import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

export function addFriend()
{
    void import('../components/add-friend.component.ts')
        .then((module) => useOverlay().open(module.default, {}, { label: useLocale().t('friends.add.title'), id: 'add-friend' }))
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'add-friend' }));
}
