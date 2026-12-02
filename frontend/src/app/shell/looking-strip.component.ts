import { createSignal, createMemo, h, For, componentScope } from 'azerothjs';

import type { TableSummary } from '../../shared/api/api.ts';
import type { GameId } from '../../shared/data/games.ts';
import { looking } from '../../features/games/lib/looking.ts';
import { whyRefused } from '../../features/games/lib/open-table.ts';
import { useCatalogue } from '../../features/games/stores/catalogue.store.ts';
import { useLobby } from '../../features/games/stores/lobby.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useToasts } from '../../shared/stores/toasts.store.ts';
import Button from '../../shared/ui/button.component.ts';
import Spinner from '../../shared/ui/spinner.component.ts';

export default function LookingStrip()
{
    return componentScope(() =>
    {
        const catalogue = useCatalogue();
        const lobby = useLobby();
        const locale = useLocale();
        const toasts = useToasts();
        const [stopping, setStopping] = createSignal('');
        const searches = createMemo(() => lobby.seated().filter((table) => looking(table) && !lobby.finding().includes(table.game as GameId)));
        const said = (table: TableSummary) => locale.t(table.teams ? 'quickMatch.lookingTeams' : 'quickMatch.looking', {
            game: locale.t(catalogue.byId(table.game as GameId).nameKey),
            here: locale.n(table.taken),
            seats: locale.n(table.seats)
        });

        const stop = (tableId: string) =>
        {
            setStopping.set(tableId);

            void lobby.leave(tableId, false)
                .catch((error: unknown) =>
                {
                    toasts.show({ kind: 'warning', text: locale.t(whyRefused(error, 'common.actionFailed', 'play.leave.started')), dedupe: 'leave-table' });
                    void lobby.refresh();
                })
                .finally(() => setStopping.set(''));
        };

        return h('div', { class: 'contents' },
            For({
                get each() { return searches(); },
                key: (table) => table.id,
                children: (table) => h('div',
                    {
                        class: 'z-banner flex flex-wrap items-center justify-center gap-x-3 gap-y-2 bg-accent/15 px-4 py-2 text-ui-sm text-accent',
                        role: 'status',
                        'data-looking': () => table().id
                    },
                    h('span', { class: 'flex min-w-0 items-center gap-2 font-semibold' },
                        Spinner({ get size() { return 14; } }),
                        h('span', { class: 'min-w-0' }, () => said(table()))
                    ),
                    h('span', { class: 'flex shrink-0 items-center gap-1' },
                        Button({
                            variant: 'primary',
                            size: 'sm',
                            get to() { return `/app/play/${ table().id }`; },
                            children: () => locale.t('quickMatch.go')
                        }),
                        Button({
                            variant: 'ghost',
                            size: 'sm',
                            get loading() { return stopping() === table().id; },
                            onClick: () => stop(table().id),
                            children: () => locale.t('quickMatch.stop')
                        })
                    )
                )
            })
        );
    });
}
