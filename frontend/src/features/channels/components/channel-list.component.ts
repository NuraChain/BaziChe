import { Link, onMount, createMemo, h, Show, Switch, For, Match, componentScope } from 'azerothjs';

import type { ChannelSummary } from '../../../shared/api/api.ts';
import { useChannels } from '../stores/channels.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import { postGist } from './channel-gist.ts';
import ChannelFace from './channel-face.component.ts';
import ChannelForm from './channel-form.component.ts';

/**
 * The Channels tab of the chats: the channels the reader is in, each with its newest post and how
 * many they have not read, New channel, and the public channels they could join.
 */
export default function ChannelList(props: { pane?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const overlay = useOverlay();
        onMount(() => {
            channels.want();
        });
        const mine = createMemo(() => channels.mine());
        const others = createMemo(() => channels.elsewhere());
        const reading = createMemo(() => channels.reading() === 'reading' && mine().length === 0);
        const failed = createMemo(() => channels.reading() === 'failed' && mine().length === 0);
        const none = createMemo(() => channels.reading() === 'read' && mine().length === 0);
        const make = () => overlay.open(ChannelForm, {}, { label: locale.t('channels.new') });

        const row = (channel: ChannelSummary, joined: boolean) =>
            Link({ get to() { return (`/app/channels/${ encodeURIComponent(channel.slug) }`); }, class: 'flex min-h-16 items-center gap-3 rounded-tile px-3 py-2.5 transition-colors hover:bg-raised/60', get 'data-channel'() { return (channel.slug); }, get children() { return (() => [ChannelFace({ get name() { return (channel.name); }, get photo() { return (channel.photo); }, get seed() { return (channel.slug); } }), h('span', { class: 'flex min-w-0 flex-1 flex-col' }, h('span', { class: 'flex items-center gap-1.5' }, h('span', { class: 'truncate text-ui-base font-semibold text-text', dir: 'auto' }, () => ( channel.name ))), h('span', { class: 'truncate text-ui-sm text-muted', dir: 'auto' }, () => ( joined
                            ? (channel.last === undefined ? locale.t('channels.noPosts') : postGist(channel.last, locale))
                            : locale.plural('channels.members', channel.memberCount, { count: locale.n(channel.memberCount) }) ))), Show({ get when() { return ((channel.unread ?? 0) > 0); }, get children() { return (() => (h('span', { class: 'flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-ui-2xs font-semibold tabular-nums text-accent-ink', 'data-unread': true }, () => ( locale.n(channel.unread ?? 0) )))); } })]); } });

        return h('div',
            {
                'data-channels': true,
                class: () => props.pane === true ? 'flex flex-col gap-4 px-2 pb-3' : 'flex flex-col gap-4'
            },
            // With no channel yet, making one is the empty list's own action; once there are some, it heads them.
            Show({
                get when() { return mine().length > 0; },
                children: () => Button({
                    variant: 'secondary',
                    leading: 'megaphone',
                    block: true,
                    get onClick() { return make; },
                    children: () => locale.t('channels.new')
                })
            }),
            Switch({
                fallback: () => h('ul', { class: 'flex flex-col gap-0.5', 'aria-label': () => locale.t('channels.mine') },
                    For({
                        get each() { return mine(); },
                        key: (channel) => channel.id,
                        children: (channel) => h('li', {}, () => row(channel(), true))
                    })
                ),
                children: () => [
                    Match({
                        get when() { return reading(); },
                        children: () => h('div', { class: 'flex flex-col', 'data-reading': true },
                            h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                            Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' }),
                            Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' })
                        )
                    }),
                    Match({
                        get when() { return failed(); },
                        children: () => ErrorState({
                            compact: true,
                            get error() { return channels.failure(); },
                            onRetry: () => void channels.refresh()
                        })
                    }),
                    Match({
                        get when() { return none(); },
                        children: () => EmptyState({
                            icon: 'megaphone',
                            get title() { return locale.t('channels.empty'); },
                            get lead() { return locale.t('channels.emptyLead'); },
                            get action() { return locale.t('channels.new'); },
                            get onAction() { return make; },
                            class: 'py-6'
                        })
                    })
                ]
            }),
            Show({
                get when() { return others().length > 0; },
                children: () => h('section', { class: 'flex flex-col gap-1', 'aria-label': () => locale.t('channels.discover') },
                    h('h3', { class: 'px-3 text-ui-xs font-semibold uppercase tracking-wide text-faint' },
                        () => locale.t('channels.discover')
                    ),
                    h('ul', { class: 'flex flex-col gap-0.5' },
                        For({
                            get each() { return others(); },
                            key: (channel) => channel.id,
                            children: (channel) => h('li', {}, () => row(channel(), false))
                        })
                    )
                )
            })
        );
    });
}
