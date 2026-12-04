import { untrack, createMemo, onMount, createEffect, h, Show, componentScope } from 'azerothjs';

import { GAMES, type GameId } from '../../../shared/data/games.ts';
import type { Collection } from '../../../engine/looks/table.ts';
import { createVoices, type SoundHandle } from '../../../engine/core/sound.ts';
import type { Voiced } from '../../../engine/core/sound-files.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings } from '../../account/stores/settings.store.ts';
import SectionHeading from '../../../shared/ui/section-heading.ts';
import LabBackgammon from './lab-backgammon.component.ts';
import LabChess from './lab-chess.component.ts';
import LabFelt from './lab-felt.component.ts';
import LabLudo from './lab-ludo.component.ts';

/**
 * The fitting room's tables: a stage for each game drawn in the collection's looks, and every moment
 * a table plays a look at with its recipe and its voice, the voices under the device's sound switch.
 */
export default function LabTables(props: { collection: Collection })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();

        let voices: SoundHandle | null = null;
        const silent = createMemo(() => !settings.settings().sound);
        const nameOf = (game: GameId) => locale.t(GAMES.find((one) => one.id === game)?.nameKey ?? 'shop.lab.tables');

        const say = (voiced: Voiced) => voices?.play(voiced);
        onMount(() => {
            const collection = untrack(() => props.collection);

            voices = createVoices(untrack(() => settings.settings().sound), 'table');
            voices.wear([collection], [collection]);

            return () =>
            {
                voices?.dispose();
                voices = null;
            };
        });
        createEffect(() => {
            const collection = props.collection;

            untrack(() => voices?.wear([collection], [collection]));
        });
        createEffect(() => {
            const on = settings.settings().sound;

            untrack(() => voices?.setEnabled(on));
        });

        return h('section', { 'aria-labelledby': 'lab-tables', 'data-lab-tables': () => props.collection },
            SectionHeading({ id: 'lab-tables', get title() { return locale.t('shop.lab.tables'); } }),
            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('shop.lab.tablesLead')),
            Show({
                get when() { return silent(); },
                children: () => h('p', { class: 'mt-1 text-ui-xs text-faint', 'data-lab-silent': '' },
                    () => locale.t('shop.lab.soundOff')
                )
            }),
            h('ul', { class: 'mt-4 grid grid-cols-1 gap-3 @5xl:grid-cols-2' },
                LabLudo({
                    get collection() { return props.collection; },
                    get title() { return nameOf('ludo'); },
                    get say() { return say; }
                }),
                LabFelt({
                    get collection() { return props.collection; },
                    get title() { return locale.t('shop.lab.cards'); },
                    get say() { return say; }
                }),
                LabBackgammon({
                    get collection() { return props.collection; },
                    get title() { return nameOf('backgammon'); },
                    get say() { return say; }
                }),
                LabChess({
                    get collection() { return props.collection; },
                    get title() { return nameOf('chess'); },
                    get say() { return say; }
                })
            )
        );
    });
}
