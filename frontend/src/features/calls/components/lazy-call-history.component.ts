import { Dynamic, type MountNode, createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import ErrorState from '../../../shared/ui/error-state.component.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type History = (props: { pane: boolean }) => MountNode;

/**
 * The Calls tab's list, fetched once the tab is chosen so the chat page's chunk carries none of the
 * calls. A chunk that would not come says so with Try again, never an empty tab.
 */
export default function LazyCallHistory(props: { pane: boolean })
{
    return componentScope(() =>
    {
        let History: History | null = null;
        const [loaded, setLoaded] = createSignal(false);
        const [failure, setFailure] = createSignal(null as unknown);
        const failed = createMemo(() => failure() !== null);
        const fetchList = () =>
        {
            setFailure.set(null);

            void import('./call-history.component.ts').then((module) =>
            {
                History = module.default as History;
                setLoaded.set(true);
            }).catch((error: unknown) =>
            {
                setFailure.set(error);
            });
        };
        onMount(() => {
            fetchList();
        });

        return h('div', { class: 'contents' },
            Show({
                get when() { return loaded(); },
                children: () => Dynamic({ component: () => asDynamic(History!), props: () => ({ pane: props.pane }) })
            }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({ get error() { return failure(); }, get onRetry() { return fetchList; } })
            })
        );
    });
}
