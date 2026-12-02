import { Dynamic, type MountNode, createSignal, onMount, Show, componentScope } from 'azerothjs';

import type { GameId } from '../../../shared/data/games.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

type Looks = (props: { game: GameId }) => MountNode;

/** The shop's strip on a game's page, fetched after the page is drawn so the page's chunk carries none of the shop. */
export default function LazyGameLooks(props: { game: GameId })
{
    return componentScope(() =>
    {
        let Looks: Looks | null = null;
        const [loaded, setLoaded] = createSignal(false);
        onMount(() => {
            void import('../../shop/components/game-looks.component.ts').then((module) =>
            {
                Looks = module.default as Looks;
                setLoaded.set(true);
            }, () => undefined);
        });

        return Show({
            get when() { return loaded(); },
            children: () => Dynamic({ component: () => asDynamic(Looks!), props: () => ({ game: props.game }) })
        });
    });
}
