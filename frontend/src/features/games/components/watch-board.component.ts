import { Dynamic, untrack, createEffect, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { reloadPage } from '../../../shared/lib/chunks.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import type { EventBatch } from '../stores/match.store.ts';
import type { Watched } from '../stores/watch.store.ts';
import { BOARDS, drawable, type BoardComponent } from './boards.ts';
import type { MatchView } from '../../../shared/api/api.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

export default function WatchBoard(props: { watch: Watched; events: EventBatch; onDone?: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();
        createEffect(() => {
            const handles = props.watch.match.players.map((player) => player.who);

            if (handles.length > 0)
            {
                void people.want(handles);
            }
        });
        let Board: BoardComponent | null = null;
        const [drawn, setDrawn] = createSignal('');
        const [lost, setLost] = createSignal(false);
        const [busy, setBusy] = createSignal(false);
        const game = createMemo(() => props.watch.match.game);
        createEffect(() => {
            const want = game();
            const load = BOARDS[want];

            if (load === undefined || want === untrack(() => drawn()))
            {
                return;
            }

            setLost.set(false);

            void load().then((module) =>
            {
                if (untrack(() => props.watch.match.game) !== want)
                {
                    return;
                }

                Board = module.default;
                setDrawn.set(want);
            }).catch(() =>
            {
                setLost.set(true);
            });
        });
        const reload = () => void reloadPage();
        const over = createMemo(() => !props.watch.live && !busy());
        const live = createMemo(() => !over());
        const leavable = createMemo(() => over() && props.onDone !== undefined);
        const presenting = (now: boolean) =>
        {
            setBusy.set(now);
        };

        const boardProps = (): { match: MatchView; events: EventBatch; onPresenting: (busy: boolean) => void } =>
            ({ match: props.watch.match, events: props.events, onPresenting: presenting });

        return h('div', { class: 'flex min-h-0 flex-1 flex-col gap-2' },
            h('p', { class: 'flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-ui-xs text-muted' },
                Icon({
                    get name() { return over() ? 'trophy' : 'activity'; },
                    get size() { return 14; },
                    class: 'shrink-0 text-accent'
                }),
                h('span', { class: 'font-semibold text-text' },
                    () => locale.t(over() ? 'watch.finished' : 'watch.title')
                ),
                Show({
                    get when() { return live(); },
                    children: () => h('span', { class: 'sr-only' }, () => locale.t('watch.why'))
                }),
                Show({
                    get when() { return leavable(); },
                    children: () => Button({
                        variant: 'ghost',
                        size: 'sm',
                        class: 'ms-auto',
                        onClick: () => props.onDone?.(),
                        children: () => locale.t('watch.back')
                    })
                })
            ),
            Show({
                get when()
                {
                    const drawnNow = drawn();
                    return drawnNow !== '' && drawnNow === game();
                },
                children: () => Dynamic({ component: () => asDynamic(Board!), get props() { return boardProps; } })
            }),
            Show({
                get when() { return !drawable(game()); },
                children: () => EmptyState({
                    icon: 'dice',
                    get title() { return locale.t('match.cannotDraw'); },
                    get lead() { return locale.t('match.cannotDrawLead'); },
                    get action() { return locale.t('match.cannotDrawAction'); },
                    get onAction() { return reload; },
                    class: 'py-12'
                })
            }),
            Show({
                get when()
                {
                    const gameNow = game();
                    return drawable(gameNow) && drawn() !== gameNow && !lost();
                },
                children: () => Skeleton({ class: 'aspect-[16/10] w-full rounded-hero' })
            }),
            Show({
                get when()
                {
                    const gameNow = game();
                    return drawable(gameNow) && drawn() !== gameNow && lost();
                },
                children: () => ErrorState({
                    get title() { return locale.t('state.errorTitle'); },
                    get lead() { return locale.t('state.errorLead'); },
                    get onRetry() { return reload; },
                    class: 'py-12'
                })
            })
        );
    });
}
