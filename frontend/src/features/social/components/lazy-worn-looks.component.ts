import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';

import type { SeatLook } from '../../shop/components/worn-looks.component.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Worn = (props: { look: SeatLook; name: string; onOpen: () => void }) => MountNode;

/** A player's looks in the sheet about them, fetched only when they wear one, so the sheet carries none of the shop. */
export default function LazyWornLooks(props: { look: SeatLook; name: string; onOpen: () => void })
{
    return componentScope(() =>
    {
        let Worn: Worn | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('../../shop/components/worn-looks.component.ts').then((module) =>
            {
                Worn = module.default as Worn;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({
                component: () => asDynamic(Worn!),
                props: () => ({ look: props.look, name: props.name, onOpen: props.onOpen })
            })
        });
    });
}
