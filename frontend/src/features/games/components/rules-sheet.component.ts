import { createMemo, h, For, componentScope } from 'azerothjs';

import { GAME_RULES } from '../data/game-rules.ts';
import type { GameId } from '../../../shared/data/games.ts';
import '../../../locales/rules-catalogue.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';

/** A game's full rules, section by section: opened from the game's page and from its table. */
export default function RulesSheet(props: OverlayProps & { game: GameId })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const name = createMemo(() => locale.t(catalogue.byId(props.game).nameKey));
        const sections = createMemo(() => GAME_RULES[props.game].map((section) => ({
            key: section.title,
            title: locale.t(section.title),
            points: locale.t(section.points).split('\n')
        })));

        return h('div', { class: 'flex max-h-[inherit] min-h-0 flex-col', 'data-rules': () => props.game },
            h('div', { class: 'px-5 pb-3 pt-4' },
                SheetHeader({
                    get title() { return locale.t('rules.heading', { game: name() }); },
                    onClose: () => props.close()
                })
            ),
            h('div', { class: 'min-h-0 overflow-y-auto overscroll-contain [touch-action:pan-y] px-5 pb-6' },
                h('div', { class: 'flex flex-col gap-5' },
                    For({
                        get each() { return sections(); },
                        key: (section) => section.key,
                        children: (section) => h('section', { class: 'flex flex-col gap-2' },
                            h('h3', { class: 'text-ui-md font-semibold text-text' }, () => section().title),
                            h('ul', { class: 'flex flex-col gap-2' },
                                For({
                                    get each() { return section().points; },
                                    key: (point) => point,
                                    children: (point) => h('li',
                                        { class: 'flex items-start gap-2.5 text-ui-base leading-relaxed text-muted' },
                                        h('span',
                                            {
                                                class: 'mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent',
                                                'aria-hidden': 'true'
                                            }
                                        ),
                                        h('span', { class: 'min-w-0' }, () => point())
                                    )
                                })
                            )
                        )
                    })
                )
            )
        );
    });
}
