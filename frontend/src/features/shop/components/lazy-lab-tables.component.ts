import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';

import type { Collection } from '../../../engine/looks/table.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Tables = (props: { collection: Collection }) => MountNode;

/** The fitting room's tables, a chunk of their own, fetched once the room is open, so the room's own chunk carries none of the boards' drawing. */
export default function LazyLabTables(props: { collection: Collection })
{
    return componentScope(() =>
    {
        let Tables: Tables | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('./lab-tables.component.ts').then((module) =>
            {
                Tables = module.default as Tables;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({ component: () => asDynamic(Tables!), props: () => ({ collection: props.collection }) })
        });
    });
}
