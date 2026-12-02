import { createSignal, onMount, h, Show, For, componentScope } from 'azerothjs';

import type { ChannelSummary } from '../../../shared/api/api.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { useChannels } from '../stores/channels.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';

type Role = 'owner' | 'admin' | 'member';

const ROLE_WORDS = { owner: 'channels.role.owner', admin: 'channels.role.admin', member: 'channels.role.member' } as const;

/**
 * Who is in a channel and as what. The owner names an admin, makes one a member again, takes a
 * member out, or hands the channel to one of them (asked first, in the row); everybody else sees
 * the list.
 */
export default function ChannelMembers(props: OverlayProps & { channel: ChannelSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const people = usePeople();
        const toasts = useToasts();
        const [members, setMembers] = createSignal(null as { handle: string; role: Role }[] | null);
        const [busy, setBusy] = createSignal('');
        const [handing, setHanding] = createSignal('');
        const [owns, setOwns] = createSignal(props.channel.role === 'owner');
        const load = async () =>
        {
            try
            {
                const read = await channels.members(props.channel.slug);

                setMembers.set(read);
                void people.want(read.map((one) => one.handle));
            }
            catch (error)
            {
                setMembers.set([]);
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
        };
        onMount(() => {
            void load();
        });
        const act = async (handle: string, work: Promise<void>) =>
        {
            if (busy() !== '')
            {
                return;
            }

            setBusy.set(handle);

            try
            {
                await work;
                await load();
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
            finally
            {
                setBusy.set('');
            }
        };

        const nameOf = (handle: string) => locale.text(people.byHandle(handle)?.displayName ?? handle);

        const handOver = async (handle: string) =>
        {
            if (busy() !== '')
            {
                return;
            }

            setBusy.set(handle);

            try
            {
                await channels.transfer(props.channel.slug, handle);
                setOwns.set(false);
                setHanding.set('');
                toasts.show({ kind: 'success', text: locale.t('channels.transferred', { who: nameOf(handle), name: props.channel.name }) });
                await load();
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
            finally
            {
                setBusy.set('');
            }
        };

        return h('div', { class: 'flex flex-col gap-4 p-5', 'data-channel-members': true },
            SheetHeader({
                get title() { return locale.t('channels.membersTitle', { name: props.channel.name }); },
                onClose: () => props.close()
            }),
            Show({
                get when() { return members() !== null; },
                fallback: () => h('div', { 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' }),
                    Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' })
                ),
                children: () => h('ul', { class: 'flex flex-col gap-1' },
                    For({
                        get each() { return members() ?? []; },
                        key: (member) => member.handle,
                        children: (member) => h('li',
                            {
                                class: 'flex flex-col gap-2 px-1 py-1.5',
                                'data-member': () => member().handle,
                                'data-role': () => member().role
                            },
                            h('div', { class: 'flex min-h-11 items-center gap-3' },
                                Avatar({ get person() { return people.byHandle(member().handle); }, size: 'sm' }),
                                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                    h('span', { class: 'truncate text-ui-sm font-semibold text-text', dir: 'auto' },
                                        () => nameOf(member().handle)
                                    ),
                                    h('span', { class: 'text-ui-xs text-muted' },
                                        () => locale.t(ROLE_WORDS[member().role])
                                    )
                                ),
                                Show({
                                    get when()
                                    {
                                        const memberNow = member();
                                        return owns() && memberNow.role !== 'owner' && handing() !== memberNow.handle;
                                    },
                                    children: () => h('span', { class: 'flex shrink-0 flex-wrap justify-end gap-1' },
                                        Button({
                                            variant: 'ghost',
                                            size: 'sm',
                                            get disabled() { return busy() !== ''; },
                                            onClick: () => void act(member().handle, channels.setRole(props.channel.slug, member().handle, member().role === 'admin' ? 'member' : 'admin')),
                                            children: () => locale.t(
                                                member().role === 'admin'
                                                    ? 'channels.role.unmake'
                                                    : 'channels.role.make'
                                            )
                                        }),
                                        Button({
                                            variant: 'ghost',
                                            size: 'sm',
                                            get disabled() { return busy() !== ''; },
                                            onClick: () =>
                                            {
                                                const memberNow = member();
                                                return void act(memberNow.handle, channels.remove(props.channel.slug, memberNow.handle));
                                            },
                                            children: () => locale.t('channels.role.remove')
                                        }),
                                        Button({
                                            variant: 'ghost',
                                            size: 'sm',
                                            get disabled() { return busy() !== ''; },
                                            onClick: () => { setHanding.set(member().handle); },
                                            children: () => locale.t('channels.role.transfer')
                                        })
                                    )
                                })
                            ),
                            Show({
                                get when() { return owns() && handing() === member().handle; },
                                children: () => h('div',
                                    {
                                        class: 'flex flex-col gap-2 rounded-tile border border-line bg-field p-3',
                                        'data-handing': () => member().handle
                                    },
                                    h('p', { class: 'text-ui-sm text-text', dir: 'auto' },
                                        () => locale.t(
                                            'channels.transferAsk',
                                            { name: props.channel.name, who: nameOf(member().handle) }
                                        )
                                    ),
                                    h('span', { class: 'flex justify-end gap-2' },
                                        Button({
                                            variant: 'ghost',
                                            size: 'sm',
                                            get disabled() { return busy() !== ''; },
                                            onClick: () => { setHanding.set(''); },
                                            children: () => locale.t('common.cancel')
                                        }),
                                        Button({
                                            variant: 'primary',
                                            size: 'sm',
                                            get disabled() { return busy() !== ''; },
                                            onClick: () => void handOver(member().handle),
                                            children: () => locale.t('channels.transferYes')
                                        })
                                    )
                                )
                            })
                        )
                    })
                )
            })
        );
    });
}
