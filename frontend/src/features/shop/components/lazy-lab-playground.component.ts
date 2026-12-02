import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';

import type { Collection } from '../../../engine/looks/table.ts';
import type { Voiced } from '../../../engine/core/sound-files.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Playground = (props: { collection: Collection; say: (voiced: Voiced) => void }) => MountNode;

/** The fitting room's playground, a chunk of its own, fetched the first time somebody asks to tune a moment. */
export default function LazyLabPlayground(props: { collection: Collection; say: (voiced: Voiced) => void })
{
    return componentScope(() =>
    {
        let Playground: Playground | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('./lab-playground.component.ts').then((module) =>
            {
                Playground = module.default as Playground;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({ component: () => asDynamic(Playground!), props: () => ({ collection: props.collection, say: props.say }) })
        });
    });
}
