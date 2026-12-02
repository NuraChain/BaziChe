import { createMemo, h, For, Show, componentScope } from 'azerothjs';

import type { Reaction } from '../data/chat.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Tooltip from '../../../shared/ui/tooltip.component.ts';

interface Tally
{
    emoji: string;
    who: string[];
    mine: boolean;
}

export default function ReactionRow(props: {
    reactions: readonly Reaction[];
    me: string;
    end?: boolean;
    onToggle: (emoji: string) => void;
    onAdd?: (anchor: HTMLElement | null) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();

        let add: HTMLElement | null = null;
        const tallies = createMemo(() => props.reactions.reduce<Tally[]>((all, reaction) =>
        {
            const found = all.find((one) => one.emoji === reaction.emoji);

            if (found === undefined)
            {
                return [...all, { emoji: reaction.emoji, who: [reaction.from], mine: reaction.from === props.me }];
            }

            if (!found.who.includes(reaction.from))
            {
                found.who.push(reaction.from);
                found.mine = found.mine || reaction.from === props.me;
            }

            return all;
        }, []));
        const nameOf = (handle: string) =>
        {
            if (handle === props.me)
            {
                return locale.t('common.you');
            }

            const person = people.byHandle(handle);

            return person === null ? handle : locale.text(person.displayName);
        };

        return h('ul',
            {
                class: () => [ 'mt-1 flex flex-wrap gap-1', props.end === true ? 'justify-end' : '' ].filter(Boolean).join(' '),
                'aria-label': () => locale.t('chat.reactions')
            },
            For({
                get each() { return tallies(); },
                key: (tally) => tally.emoji,
                children: (tally) => h('li', {},
                    Tooltip({
                        get label() { return tally().who.map(nameOf).join(locale.t('common.listJoin')); },
                        children: () => h('button',
                            {
                                type: 'button',
                                class: () => [
                                    'flex h-7 cursor-pointer items-center gap-1 rounded-full border px-2 text-ui-xs font-semibold transition-colors coarse:h-11 coarse:px-3',
                                    tally().mine
                                        ? 'border-accent/70 bg-accent/15 text-text'
                                        : 'border-line bg-field text-muted hover:border-line-strong hover:text-text'
                                ].join(' '),
                                'aria-pressed': () => tally().mine,
                                'aria-label': () =>
                                {
                                    const tallyNow = tally();
                                    return locale.t(
                                        'chat.reactedWith',
                                        { emoji: tallyNow.emoji, count: locale.n(tallyNow.who.length) }
                                    );
                                },
                                onClick: () => props.onToggle(tally().emoji)
                            },
                            h('span', { class: 'text-ui-md leading-none' }, () => tally().emoji),
                            h('span', { class: 'tally' }, () => locale.n(tally().who.length))
                        )
                    })
                )
            }),
            Show({
                get when() { return props.onAdd !== undefined && tallies().length > 0; },
                children: () => h('li', { ref: (element: HTMLLIElement) => add = element },
                    IconButton({
                        icon: 'react',
                        get label() { return locale.t('chat.react'); },
                        variant: 'ghost',
                        size: 'sm',
                        class: 'h-7! rounded-full! border border-dashed border-line coarse:h-11!',
                        onClick: () => props.onAdd?.(add)
                    })
                )
            })
        );
    });
}
