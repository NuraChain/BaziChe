import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';

type Positions = (props: { class?: string }) => MountNode;

/** The wallet page's Markets, fetched after the page is drawn: a reader where markets are off is sent none of it. */
export default function LazyMarketPositions(props: { class?: string })
{
    return componentScope(() =>
    {
        let Positions: Positions | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('./market-positions.component.ts').then((module) =>
            {
                Positions = module.default as Positions;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({ component: () => Positions!, props: () => ({ class: props.class }) })
        });
    });
}
