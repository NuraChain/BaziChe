import { createMemo, onMount, Show, h, For, componentScope } from 'azerothjs';

import { GAMES, type GameId } from '../../../shared/data/games.ts';
import { openLook } from '../lib/look-sheet.ts';
import { looksForGame } from '../lib/shop.ts';
import '../../../locales/shop-catalogue.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useShop } from '../stores/shop.store.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import LookCard from './look-card.component.ts';

export default function GameLooks(props: { game: GameId })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const shop = useShop();
        const held = createMemo(() => shop.state());
        const open = createMemo(() => held() !== null);
        const looks = createMemo(() =>
        {
            const heldNow = held();
            return heldNow === null ? [] : looksForGame(props.game, heldNow.featured);
        });
        const name = createMemo(() => locale.t(GAMES.find((game) => game.id === props.game)?.nameKey ?? 'app.nav.games'));
        onMount(() => {
            return shop.listen();
        });

        return Show({
            get when() { return open(); },
            children: () => h('section', { 'aria-labelledby': 'game-looks', 'data-game-looks': () => props.game },
                SectionHeading({
                    id: 'game-looks',
                    get title() { return locale.t('shop.strip.title', { game: name() }); },
                    get more() { return locale.t('common.seeAll'); },
                    get to() { return `/app/shop?for=${ props.game }`; }
                }),
                h('ul', { class: 'grid grid-cols-2 gap-3 @xl:grid-cols-4' },
                    For({
                        get each() { return looks(); },
                        key: (look) => look,
                        children: (look) => h('li', { class: 'min-w-0' },
                            LookCard({ get item() { return look(); }, onOpen: (item) => void openLook(item) })
                        )
                    })
                )
            )
        });
    });
}
