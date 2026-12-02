import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';

const SHEET = 'voice-manager';

export function manageVoice(table: string)
{
    void import('../components/voice-manager.component.ts')
        .then((module) => useOverlay().open(module.default, { table }, { label: useLocale().t('voice.manager.open'), id: SHEET }))
        .catch((error: unknown) => useToasts().show({ kind: 'warning', text: useLocale().t(whyFailed(error)), dedupe: SHEET }));
}
