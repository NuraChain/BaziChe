import { onCleanup, untrack, createSignal, createMemo, createEffect, Show, h, componentScope } from 'azerothjs';

import MatchResult from './match-result.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { MatchView } from '../../../shared/api/api.ts';
import type { Staked } from './boards.ts';

export const RESULT_OUT = 240;

// The longest ending a table plays, a six-way all-in before the flop, and two seconds over it: it
// grew when a won pot came to hold three seconds on its winner rather than one and a half.
export const RESULT_WAIT = 18_500;

export default function TableResult(props: { match: MatchView; shown: boolean; mine?: number; fold?: boolean; stake?: Staked; onStand?: (stands: boolean) => void; onShown?: (id: string) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [folded, setFolded] = createSignal(false);
        const [last, setLast] = createSignal(untrack(() => ({ match: props.match, mine: props.mine, stake: props.stake })));
        const [standing, setStanding] = createSignal(false);
        const drawn = createMemo(() => standing() && props.fold !== true);
        const [leaving, setLeaving] = createSignal(false);
        const [panel, setPanel] = createSignal<HTMLDivElement | null>(null);
        let stop: () => void = () => undefined;

        const gone = () =>
        {
            setStanding.set(false);
            setFolded.set(false);
        };
        createEffect(() => {
            const now = { match: props.match, mine: props.mine, stake: props.stake };
            const shown = props.shown && now.match.finishedAt !== undefined;

            untrack(() =>
            {
                if (shown)
                {
                    stop();
                    setLast.set(now);
                    setStanding.set(true);
                    setLeaving.set(false);
                }
                else if (standing() && !leaving())
                {
                    if (now.match.id === last().match.id)
                    {
                        gone();
                    }
                    else
                    {
                        setLeaving.set(true);
                        stop = runtime().clock.after(RESULT_OUT, gone);
                    }
                }
            });
        });
        createEffect(() => {
            const fold = props.fold === true;

            untrack(() =>
            {
                if (fold)
                {
                    setFolded.set(true);
                }
            });
        });
        createEffect(() => {
            const stands = standing();

            untrack(() => props.onStand?.(stands));
        });
        createEffect(() => {
            const node = panel();
            const id = last().match.id;
            const shown = props.onShown;

            if (drawn() && !folded() && node !== null && shown !== undefined)
            {
                const observer = new IntersectionObserver((entries) =>
                {
                    if (entries.some((entry) => entry.isIntersecting))
                    {
                        observer.disconnect();
                        shown(id);
                    }
                });

                observer.observe(node);
                onCleanup(() => observer.disconnect());
            }
        });
        onCleanup(() => stop());

        return Show({
            get when() { return drawn(); },
            children: () => Show({
                get when() { return !folded(); },
                fallback: () => h('div',
                    {
                        class: 'table-result-tab',
                        'data-leaving': () => leaving() ? 'true' : undefined,
                        inert: () => leaving()
                    },
                    Button({
                        variant: 'secondary',
                        size: 'md',
                        leading: 'trophy',
                        onClick: () => setFolded.set(false),
                        children: () => locale.t('match.result.show')
                    })
                ),
                children: () => h('div',
                    {
                        class: 'table-result',
                        ref: (element: HTMLDivElement) => setPanel.set(element),
                        'data-leaving': () => leaving() ? 'true' : undefined,
                        inert: () => leaving()
                    },
                    h('div', { class: 'flex flex-col gap-2' },
                        h('div', { class: 'table-result-card' },
                            MatchResult({
                                get match() { return last().match; },
                                get mine() { return last().mine; },
                                get stake() { return last().stake; }
                            })
                        ),
                        Button({
                            variant: 'secondary',
                            size: 'sm',
                            class: 'self-center',
                            onClick: () => setFolded.set(true),
                            children: () => locale.t('match.result.board')
                        })
                    )
                )
            })
        });
    });
}
