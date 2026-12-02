import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Door = (props: { match: string }) => MountNode;

/** The way to a watched game's market, fetched once the page is drawn so the play page's chunk carries none of it. */
export default function LazyMarketDoor(props: { match: string })
{
    return componentScope(() =>
    {
        let Door: Door | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('../../market/components/market-door.component.ts').then((module) =>
            {
                Door = module.default as Door;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({ component: () => asDynamic(Door!), props: () => ({ match: props.match }) })
        });
    });
}
