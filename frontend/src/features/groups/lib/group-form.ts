import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

/** Opens the form that makes a group, fetched at the press, and goes to the group it made. */
export function openGroupForm(go: (path: string) => void)
{
    void import('../components/group-form.component.ts')
        .then((module) => useOverlay().open(module.default, {}, { label: useLocale().t('groups.createTitle'), id: 'group-form' }).closed)
        .then((made) =>
        {
            if (made !== undefined && made !== null)
            {
                go(`/app/groups/${ (made as { slug: string }).slug }`);
            }
        })
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: 'group-form' }));
}
