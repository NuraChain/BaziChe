import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Head = (props: { room: string; joins: boolean }) => MountNode;

/** A group's voice chat under the head of its thread, fetched once the thread is drawn so the chat page's chunk carries none of the calls. */
export default function LazyVoiceChatHead(props: { room: string; joins: boolean })
{
    return componentScope(() =>
    {
        let Head: Head | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('./voice-chat-head.component.ts').then((module) =>
            {
                Head = module.default as Head;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({ component: () => asDynamic(Head!), props: () => ({ room: props.room, joins: props.joins }) })
        });
    });
}
