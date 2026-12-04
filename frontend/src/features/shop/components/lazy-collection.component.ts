import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';

import { asDynamic } from '../../../shared/lib/dynamic.ts';

/** The reader's collection, a chunk of its own, fetched the first time the profile's Collection tab is opened. */
export default function LazyCollection()
{
    return componentScope(() =>
    {
        let Collection: (() => MountNode) | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('./collection.component.ts').then((module) =>
            {
                Collection = module.default as () => MountNode;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({ component: () => asDynamic(Collection!), props: () => ({}) })
        });
    });
}
