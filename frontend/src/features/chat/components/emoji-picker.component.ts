import { createSignal, onMount, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { EMOJI_GROUPS, searchEmoji, type EmojiGroup } from '../data/emoji.ts';
import { dragScroll } from '../../../shared/lib/drag-scroll.ts';
import { isEmoji } from '../lib/body.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings } from '../../account/stores/settings.store.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';

const RECENT_MAX = 24;

const GROUPS: readonly { id: EmojiGroup | 'recent'; icon: IconName; key: MessageKey }[] = [
    { id: 'recent', icon: 'history', key: 'emoji.recent' },
    { id: 'smileys', icon: 'smile', key: 'emoji.smileys' },
    { id: 'people', icon: 'hand', key: 'emoji.people' },
    { id: 'hearts', icon: 'heart', key: 'emoji.hearts' },
    { id: 'play', icon: 'dice', key: 'emoji.play' },
    { id: 'nature', icon: 'leaf', key: 'emoji.nature' },
    { id: 'food', icon: 'food', key: 'emoji.food' },
    { id: 'objects', icon: 'idea', key: 'emoji.objects' },
    { id: 'symbols', icon: 'hash', key: 'emoji.symbols' },
    { id: 'flags', icon: 'flag', key: 'emoji.flags' }
];

export default function EmojiPicker(props: { onPick: (emoji: string) => void; focus?: boolean; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();
        const [query, setQuery] = createSignal('');
        const [active, setActive] = createSignal('smileys' as EmojiGroup | 'recent');
        let scroller: HTMLElement | null = null;

        let root: HTMLElement | null = null;
        onMount(() => {
            if (props.focus === true)
            {
                root?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
            }
        });
        const recent = createMemo(() => (Array.isArray(settings.settings().recentEmoji) ? settings.settings().recentEmoji : []).filter(isEmoji));
        const found = createMemo(() => searchEmoji(query()));
        const sections = createMemo(() => GROUPS
            .map((group) => ({
                ...group,
                emoji: group.id === 'recent' ? recent() : (EMOJI_GROUPS.find((one) => one.id === group.id)?.emoji.map((one) => one.char) ?? [])
            }))
            .filter((group) => group.emoji.length > 0));
        const pick = (emoji: string) =>
        {
            settings.update({ recentEmoji: [emoji, ...recent().filter((one) => one !== emoji)].slice(0, RECENT_MAX) });
            props.onPick(emoji);
        };

        const jump = (id: EmojiGroup | 'recent') =>
        {
            setActive.set(id);
            setQuery.set('');
            scroller?.querySelector(`[data-group="${ id }"]`)?.scrollIntoView({ block: 'start' });
        };

        const follow = () =>
        {
            if (scroller === null)
            {
                return;
            }

            const top = scroller.getBoundingClientRect().top;
            const headings = [...scroller.querySelectorAll<HTMLElement>('[data-group]')];
            const current = headings.filter((heading) => heading.getBoundingClientRect().top - top <= 8).pop() ?? headings[0];
            const id = current?.dataset.group as EmojiGroup | 'recent' | undefined;

            if (id !== undefined && id !== active())
            {
                setActive.set(id);
            }
        };

        return h('div',
            {
                role: 'group',
                ref: (element: HTMLDivElement) => root = element,
                class: () => [ 'flex h-[21rem] min-h-0 w-full flex-col overflow-hidden rounded-panel border border-line-strong bg-lifted', props.class ?? '' ].filter(Boolean).join(' '),
                'aria-label': () => locale.t('emoji.title')
            },
            h('div', { class: 'shrink-0 border-b border-line p-2' },
                SearchInput({
                    get value() { return query(); },
                    onInput: (value) => setQuery.set(value),
                    get placeholder() { return locale.t('emoji.search'); },
                    get label() { return locale.t('emoji.search'); }
                })
            ),
            Show({
                get when() { return query().trim() === ''; },
                children: () => h('nav',
                    {
                        class: 'rail-x flex shrink-0 gap-0.5 border-b border-line px-1.5 py-1',
                        ref: (element: HTMLElement) => void dragScroll(element),
                        'aria-label': () => locale.t('emoji.groups')
                    },
                    For({
                        get each() { return sections(); },
                        key: (group) => group.id,
                        children: (group) => h('span', { class: 'flex' },
                            IconButton({
                                get icon() { return group().icon; },
                                get label() { return locale.t(group().key); },
                                variant: 'ghost',
                                size: 'sm',
                                get pressed() { return active() === group().id; },
                                onClick: () => jump(group().id)
                            })
                        )
                    })
                )
            }),
            h('div',
                {
                    class: 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2',
                    ref: (element: HTMLDivElement) => scroller = element,
                    onScroll: follow
                },
                Show({
                    get when() { return query().trim() === ''; },
                    fallback: () => Show({
                        get when() { return found().length > 0; },
                        fallback: () => h('p', { class: 'px-2 py-8 text-center text-ui-sm text-muted' },
                            () => locale.t('emoji.none')
                        ),
                        children: () => h('div',
                            {
                                class: 'grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] coarse:grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] pt-2'
                            },
                            For({
                                get each() { return [...found()]; },
                                key: (one) => one.char,
                                children: (one) => h('button',
                                    {
                                        type: 'button',
                                        class: 'flex aspect-square cursor-pointer items-center justify-center rounded-control text-ui-2xl transition-transform hover:scale-110 hover:bg-raised focus-visible:bg-raised motion-reduce:transition-none motion-reduce:hover:scale-100',
                                        'aria-label': () => one().words.split(' ')[0],
                                        onClick: () => pick(one().char)
                                    },
                                    () => one().char
                                )
                            })
                        )
                    }),
                    children: () => For({
                        get each() { return sections(); },
                        key: (group) => group.id,
                        children: (group) => h('section', { 'aria-label': () => locale.t(group().key) },
                            h('h3',
                                {
                                    class: 'sticky top-0 z-1 bg-lifted pb-1 pt-2 text-ui-2xs font-semibold text-muted',
                                    'data-group': () => group().id
                                },
                                () => locale.t(group().key)
                            ),
                            h('div',
                                {
                                    class: 'grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] coarse:grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))]'
                                },
                                For({
                                    get each() { return [...group().emoji]; },
                                    key: (char) => char,
                                    children: (char) => h('button',
                                        {
                                            type: 'button',
                                            class: 'flex aspect-square cursor-pointer items-center justify-center rounded-control text-ui-2xl transition-transform hover:scale-110 hover:bg-raised focus-visible:bg-raised motion-reduce:transition-none motion-reduce:hover:scale-100',
                                            onClick: () => pick(char())
                                        },
                                        () => char()
                                    )
                                })
                            )
                        )
                    })
                })
            )
        );
    });
}
