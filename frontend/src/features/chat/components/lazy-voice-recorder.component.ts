import { Dynamic, type MountNode, createSignal, createMemo, onMount, Show, h, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Row = (props: { room: string }) => MountNode;

/** Kept once it has come, so every recording after the first draws its row at once. */
let arrived: Row | null = null;

/** The recorder's row, a chunk of its own fetched at the first press on a microphone. */
export default function LazyVoiceRecorder(props: { room: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [Row, setRow] = createSignal(arrived);
        const ready = createMemo(() => Row() !== null);
        onMount(() => {
            if (Row() === null)
            {
                void import('./voice-recorder.component.ts').then(
                    (module) =>
                    {
                        arrived = module.default as Row;
                        setRow.set(arrived);
                    },
                    () => undefined
                );
            }
        });

        return Show({
            get when() { return ready(); },
            fallback: () => h('div', { class: 'flex h-12 items-center gap-2 px-3 text-ui-sm text-muted' },
                Spinner({ get size() { return 16; }, class: 'shrink-0' }),
                () => locale.t('chat.voice.asking')
            ),
            children: () => Dynamic({ component: () => asDynamic(Row()!), props: () => ({ room: props.room }) })
        });
    });
}
