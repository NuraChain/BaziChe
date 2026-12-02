import { Dynamic, type MountNode, createSignal, onMount, Show, h, componentScope } from 'azerothjs';

import Spinner from '../../../shared/ui/spinner.component.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Picker = (props: { onPick: (emoji: string) => void; focus?: boolean; class?: string }) => MountNode;

export default function LazyEmojiPicker(props: { onPick: (emoji: string) => void; focus?: boolean; class?: string })
{
    return componentScope(() =>
    {
        let Picker: Picker | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('./emoji-picker.component.ts').then((module) =>
            {
                Picker = module.default as Picker;
                setLoaded.set(true);
            });
        });

        return Show({
            get when() { return loaded(); },
            fallback: () => h('div',
                {
                    class: 'flex h-[21rem] w-full items-center justify-center rounded-panel border border-line-strong bg-lifted'
                },
                Spinner({ get size() { return 20; }, class: 'text-muted' })
            ),
            children: () => Dynamic({
                component: () => asDynamic(Picker!),
                props: () => ({ onPick: props.onPick, focus: props.focus === true, ...(props.class === undefined ? {} : { class: props.class }) })
            })
        });
    });
}
