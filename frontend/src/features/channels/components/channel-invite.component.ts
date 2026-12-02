import { createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { ChannelSummary } from '../../../shared/api/api.ts';
import type { Person } from '../../../shared/data/person.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { namesOf, narrowed, SEARCH_FROM } from '../../../shared/lib/search.service.ts';
import { useChannels } from '../stores/channels.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';

/**
 * Who can be invited into a channel: the people this account has added, minus whoever is in it
 * already. Friends only, as a group's door is; the server's rule (`mayMessage`) is the floor. A
 * public channel's link can be shared besides.
 */
export default function ChannelInvite(props: OverlayProps & { channel: ChannelSummary; members: string[] })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const social = useSocial();
        const people = usePeople();
        const toasts = useToasts();
        const [pending, setPending] = createSignal('');
        const [query, setQuery] = createSignal('');
        const [invited, setInvited] = createSignal([] as string[]);
        const everyone = createMemo(() => social.friends()
            .filter((handle) => !props.members.includes(handle) && !invited().includes(handle))
            .map((handle) => people.byHandle(handle))
            .filter((person): person is Person => person !== null));
        const candidates = createMemo(() => narrowed(everyone(), query(), namesOf));
        const open = createMemo(() => props.channel.privacy === 'public');
        const invite = async (person: Person) =>
        {
            if (pending() !== '')
            {
                return;
            }

            setPending.set(person.id);

            try
            {
                await channels.invite(props.channel.slug, person.id);
                setInvited.set([...invited(), person.id]);
                toasts.show({ kind: 'success', text: locale.t('channels.invited', { name: person.displayName }) });
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
            finally
            {
                setPending.set('');
            }
        };

        const link = () => void copyText(`${ location.origin }/app/channels/${ encodeURIComponent(props.channel.slug) }`, 'channels.linkCopied', { dedupe: 'channel-link' });

        return h('div', { class: 'flex flex-col gap-4 p-5', 'data-channel-invite': true },
            SheetHeader({
                get title() { return locale.t('channels.inviteTitle', { name: props.channel.name }); },
                get lead() { return locale.t('channels.inviteLead'); },
                onClose: () => props.close()
            }),
            Show({
                get when() { return open(); },
                children: () => Button({
                    variant: 'secondary',
                    leading: 'invite',
                    block: true,
                    get onClick() { return link; },
                    children: () => locale.t('channels.copyLink')
                })
            }),
            Show({
                get when() { return everyone().length > SEARCH_FROM; },
                children: () => SearchInput({
                    get value() { return query(); },
                    onInput: (value) => setQuery.set(value),
                    get placeholder() { return locale.t('create.search'); },
                    get label() { return locale.t('create.search'); }
                })
            }),
            Show({
                get when() { return candidates().length > 0; },
                fallback: () => EmptyState({ icon: 'people', get title() { return locale.t('channels.inviteNone'); }, class: 'py-6' }),
                children: () => h('ul', { class: 'flex flex-col gap-1', 'aria-label': () => locale.t('channels.invite') },
                    For({
                        get each() { return candidates(); },
                        key: (person) => person.id,
                        children: (person) => h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: 'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-tile px-2 py-2 text-start transition-colors hover:bg-raised/60',
                                    disabled: () => pending() !== '',
                                    onClick: () => void invite(person())
                                },
                                Avatar({ get person() { return person(); }, size: 'sm' }),
                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                    h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                                        () => locale.text(person().displayName)
                                    ),
                                    h('span', { class: 'truncate text-ui-xs text-muted' }, '@', () => person().handle)
                                ),
                                h('span', { class: 'text-ui-xs font-semibold text-accent' },
                                    () => locale.t('channels.invite')
                                )
                            )
                        )
                    })
                )
            })
        );
    });
}
