import PersonRecord from '../components/person-record.component.ts';
import { createResource, untrack, useHead, useNavigate, useParams, createEffect, createMemo, onMount, Show, h, componentScope } from 'azerothjs';

import { ApiError, client } from '../../../shared/api/api.ts';
import Page from '../../../shared/ui/page.component.ts';
import ChainFaceFailed from '../components/chain-face-failed.component.ts';
import PersonActions from '../components/person-actions.component.ts';
import ProfileHeader from '../components/profile-header.component.ts';
import PicturePreview from '../components/picture-preview.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { usePeople } from '../stores/people.store.ts';
import { useChat } from '../../chat/stores/chat.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useRecord } from '../../games/stores/record.store.ts';
import { useShell } from '../../../shared/stores/shell.store.ts';
import { useSocial } from '../stores/social.store.ts';
import { playWith } from '../../games/lib/play-with.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { whyMessage } from '../../chat/lib/message-refusal.ts';
import Panel from '../../../shared/ui/panel.component.ts';

export default function PersonPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const presence = usePresence();
        const chat = useChat();
        const overlay = useOverlay();
        const shell = useShell();
        const params = useParams();
        const people = usePeople();
        const record = useRecord();
        const { navigate } = useNavigate();

        /** Read once: a page that is being left still sees the address it is going to. */
        const opened = untrack(() => params().handle ?? '');

        const view = createResource(
            () => (opened === '' ? null : opened),
            async (handle) =>
            {
                try
                {
                    return await client.social.person({ params: { handle } });
                }
                catch (error)
                {
                    if (error instanceof ApiError && error.status === 404)
                    {
                        return null;
                    }
                    throw error;
                }
            },
            { name: 'social.person' }
        );
        createEffect(() => {
            const fetched = view.data()?.person;

            if (fetched !== undefined)
            {
                people.remember([fetched]);
            }
        });
        const missing = createMemo(() => view.data() === null);
        const person = createMemo(() => missing() ? null : view.data()?.person ?? people.byHandle(opened) ?? null);
        const failed = createMemo(() => person() === null && view.error() !== null);
        const loading = createMemo(() => person() === null && !missing() && !failed());
        const face = createResource(
            () => (opened === '' ? null : { handle: opened, lang: locale.locale() }),
            (asked) => client.chain.person({ params: { handle: asked.handle }, query: { lang: asked.lang } }),
            { name: 'chain.person' }
        );
        const shown = createMemo(() => face.data()?.profile);
        const name = createMemo(() => { const personNow = person(); const shownNow = shown(); return personNow === null
            ? missing() ? locale.t('person.notFound') : opened
            : (shownNow?.displayName ?? '') === '' ? personNow.handle : shownNow!.displayName; });
        useHead({ title: () => name() });
        onMount(() => {
            return shell.claimTitle(() => name());
        });
        const relation = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? 'none' : social.relation(personNow.id);
        });
        const asked = createMemo(() => person() === null ? '' : social.incoming().find((request) => request.from === person()!.id)?.id ?? '');
        const mutual = createMemo(() => view.data()?.mutual ?? 0);
        const dot = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? null : presence.dot(personNow.id);
        });
        const minor = createMemo(() => person()?.isMinor === true);
        const faceFailed = createMemo(() => face.error() !== null);
        const blocked = createMemo(() => relation() === 'blocked');
        const held = createMemo(() => record.record());
        const stats = createMemo(() => { const heldNow = held(); return [
            { label: locale.t('profile.stat.games'), value: (heldNow?.games ?? []).reduce((sum, one) => sum + one.played, 0) },
            { label: locale.t('profile.stat.wins'), value: (heldNow?.games ?? []).reduce((sum, one) => sum + one.won, 0) },
            { label: locale.t('profile.stat.achievements'), value: (heldNow?.achievements.scopes ?? []).reduce((total, one) => total + one.earned, 0) }
        ]; });
        const viewPicture = () =>
        {
            const src = shown()?.avatar ?? '';
            if (src !== '')
            {
                void overlay.open(PicturePreview, { src, name: name() }, { label: locale.t('profile.pictureOf', { name: name() }) });
            }
        };

        const play = () =>
        {
            if (person() !== null)
            {
                playWith(person()!.id, view.data()?.refusal === undefined);
            }
        };

        const message = () =>
        {
            if (person() !== null)
            {
                void attempt(chat.openDirect(person()!.id).then((id) => navigate(`/app/chats/${ id }`)), undefined, whyMessage);
            }
        };

        return Page({
            get label() { return name(); },
            children: () => [
                Show({
                    get when() { return loading(); },
                    children: () => h('div', { class: 'flex flex-col gap-6', 'data-reading': true },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({
                            avatar: true,
                            get lines() { return 3; },
                            class: 'rounded-hero border border-line bg-field p-5'
                        }),
                        Skeleton({ get lines() { return 4; }, class: 'rounded-panel border border-line bg-field p-5' })
                    )
                }),
                Show({
                    get when() { return failed(); },
                    children: () => ErrorState({
                        get error() { return view.error(); },
                        get title() { return locale.t('state.errorTitle'); },
                        get lead() { return locale.t('state.errorLead'); },
                        onRetry: () => view.refetch(),
                        class: 'py-12'
                    })
                }),
                Show({
                    get when() { return missing(); },
                    children: () => EmptyState({
                        icon: 'people',
                        heading: true,
                        get title() { return locale.t('person.notFound'); },
                        get action() { return locale.t('app.nav.friends'); },
                        to: '/app/friends',
                        class: 'py-12'
                    })
                }),
                Show({
                    get when() { return person(); },
                    children: (them) => h('div', { class: 'flex flex-col gap-6' },
                        ProfileHeader({
                            get person()
                            {
                                const shownNow = shown();
                                return ({ ...them(), displayName: shownNow?.displayName ?? '', avatar: shownNow?.avatar ?? '' });
                            },
                            get presence() { return dot(); },
                            get bio() { return shown()?.bio ?? ''; },
                            get stats() { return stats(); },
                            get progress() { return held()?.progress ?? null; },
                            get joined() { return view.data()?.joinedAt ?? ''; },
                            get theme() { return view.data()?.theme; },
                            get effect() { return view.data()?.effect; },
                            get pictureLabel() { return locale.t('profile.pictureView'); },
                            get onPicture() { return (shown()?.avatar ?? '') === '' ? undefined : viewPicture; },
                            get badges()
                            {
                                return h('span', { class: 'contents' },
                                    Show({
                                        get when()
                                        {
                                            const dotNow = dot();
                                            return dotNow === 'online' || dotNow === 'away';
                                        },
                                        children: () => Badge({
                                            dot: true,
                                            get text()
                                            {
                                                return dot() === 'away'
                                                    ? locale.t('common.away')
                                                    : locale.t('common.online');
                                            },
                                            get tone() { return dot() === 'away' ? 'gold' : 'live'; }
                                        })
                                    }),
                                    Show({
                                        get when() { return mutual() > 0; },
                                        children: () => Badge({
                                            dot: true,
                                            get text() { return locale.plural('person.mutual', mutual()); },
                                            tone: 'accent'
                                        })
                                    }),
                                    Show({
                                        get when() { return minor(); },
                                        children: () => h('span',
                                            {
                                                class: 'inline-flex h-6 items-center gap-1.5 rounded-full border border-live/30 bg-live/12 px-2.5 text-ui-xs font-semibold text-live'
                                            },
                                            Icon({ name: 'shield', get size() { return 12; } }),
                                            () => locale.t('person.minor')
                                        )
                                    })
                                );
                            },
                            get actions()
                            {
                                return h('span', { class: 'contents' },
                                    Show({
                                        get when() { return relation() !== 'blocked'; },
                                        children: () => h('span', { class: 'contents' },
                                            Button({
                                                variant: 'primary',
                                                leading: 'play',
                                                block: true,
                                                class: 'col-span-2',
                                                get onClick() { return play; },
                                                children: () => locale.t('person.play')
                                            }),
                                            Button({
                                                variant: 'secondary',
                                                leading: 'chats',
                                                block: true,
                                                get onClick() { return message; },
                                                children: () => locale.t('person.message')
                                            }),
                                            Show({
                                                get when() { return relation() === 'none'; },
                                                children: () => Button({
                                                    variant: 'outline',
                                                    leading: 'friend-add',
                                                    block: true,
                                                    onClick: () => void attempt(social.add(them().id), locale.t('person.added')),
                                                    children: () => locale.t('person.add')
                                                })
                                            }),
                                            Show({
                                                get when() { return relation() === 'outgoing'; },
                                                children: () => Button({
                                                    variant: 'outline',
                                                    leading: 'clock',
                                                    block: true,
                                                    onClick: () => void attempt(social.withdraw(them().id)),
                                                    children: () => locale.t('person.withdraw')
                                                })
                                            }),
                                            Show({
                                                get when() { return relation() === 'incoming'; },
                                                children: () => Button({
                                                    variant: 'outline',
                                                    leading: 'friend-check',
                                                    block: true,
                                                    onClick: () => void attempt(social.accept(asked())),
                                                    children: () => locale.t('person.accept')
                                                })
                                            }),
                                            Show({
                                                get when() { return relation() === 'friend'; },
                                                children: () => Button({
                                                    variant: 'outline',
                                                    leading: 'friend-check',
                                                    block: true,
                                                    disabled: true,
                                                    children: () => locale.t('person.friends')
                                                })
                                            })
                                        )
                                    }),
                                    Button({
                                        variant: 'ghost',
                                        leading: 'more',
                                        block: true,
                                        class: 'col-span-2',
                                        onClick: () => overlay.open(
                                            PersonActions,
                                            { personId: them().id },
                                            { label: locale.t('actions.title') }
                                        ),
                                        children: () => locale.t('actions.title')
                                    })
                                );
                            }
                        }),
                        Show({
                            get when() { return faceFailed(); },
                            children: () => ChainFaceFailed({ onRetry: () => face.refetch() })
                        }),
                        Show({
                            get when() { return blocked(); },
                            children: () => Panel({
                                tone: 'danger',
                                class: 'text-center',
                                children: () => [
                                    h('p', { class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('person.blockedTitle', { name: name().split(' ')[0] })
                                    ),
                                    h('p', { class: 'mt-1 text-ui-sm text-muted' },
                                        () => locale.t('person.blockedLead')
                                    ),
                                    Button({
                                        variant: 'outline',
                                        size: 'sm',
                                        class: 'mt-3',
                                        onClick: () => void attempt(social.unblock(them().id), locale.t('actions.unblocked', { name: name().split(' ')[0] })),
                                        children: () => locale.t('actions.unblock', { name: name().split(' ')[0] })
                                    })
                                ]
                            })
                        }),
                        PersonRecord({
                            get handle() { return them().id; },
                            show: ['record', 'achievements']
                        })
                    )
                })
            ]
        });
    });
}
