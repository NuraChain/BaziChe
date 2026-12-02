import { createResource, useHead, useNavigate, useQuery, createMemo, Show, h, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.component.ts';
import PersonRecord, { type RecordPart } from '../../social/components/person-record.component.ts';
import ChainFaceFailed from '../../social/components/chain-face-failed.component.ts';
import ProfileHeader from '../../social/components/profile-header.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Tabs from '../../../shared/ui/tabs.component.ts';
import ProfileSheet from '../components/profile-sheet.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { COPY_CHIP } from '../../../shared/ui/variants.ts';
import ShopChip from '../../shop/components/shop-chip.component.ts';
import VaultChip from '../../wallet/components/vault-chip.component.ts';
import { client } from '../../../shared/api/api.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { sectionsFor } from '../../admin/lib/admin-sections.ts';

import { useAccount } from '../stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import { useRecord } from '../../games/stores/record.store.ts';
import { useSession } from '../stores/session.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';

const TABS = ['achievements', 'games'];

export default function MePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();
        const account = useAccount();
        const social = useSocial();
        const record = useRecord();
        const session = useSession();

        const { replace } = useNavigate();
        const address = useQuery();
        const tab = createMemo(() => TABS.find((one) => one === address().tab) ?? 'achievements');
        const show = (id: string) => replace(id === 'achievements' ? '/app/me' : `/app/me?tab=${ id }`);

        const PARTS: Record<string, RecordPart[]> = {
            achievements: ['achievements'],
            games: ['record', 'history']
        };

        const editProfile = () =>
        {
            void overlay.open(ProfileSheet, {}, { label: locale.t('profile.title') }).closed.then(() => face.refetch());
        };

        const editPicture = () =>
        {
            void overlay.open(ProfileSheet, { only: 'picture' as const }, { label: locale.t('profile.pictureTitle') }).closed.then(() => face.refetch());
        };

        const copyAddress = async () =>
        {
            const address = account.address();
            if (address === null)
            {
                return;
            }
            await copyText(address, 'wallet.address.copied', { dedupe: 'wallet.address' });
        };

        useHead({ title: () => locale.t('app.nav.profile') });
        const user = createMemo(() => account.user());
        const face = createResource(
            () => { const userNow = user(); return userNow === null ? null : { handle: userNow.handle, lang: locale.locale() }; },
            (asked) => client.chain.person({ params: { handle: asked.handle }, query: { lang: asked.lang } }),
            { name: 'chain.person' }
        );
        const shown = createMemo(() => face.data()?.profile);
        const held = createMemo(() => record.record());
        const nfts = createResource(
            () => account.address(),
            () => client.chain.nfts({ query: { limit: '0' } }),
            { name: 'chain.nfts' }
        );

        const retryChain = () =>
        {
            face.refetch();
            nfts.refetch();
        };
        const nftStat = createMemo(() => nfts.data()?.configured === true
            ? [{ label: locale.t('profile.stat.nfts'), value: nfts.data()!.total, to: '/app/me/nfts' }]
            : []);
        const stats = createMemo(() => { const heldNow = held(); return [
            { label: locale.t('profile.stat.friends'), value: social.friends().length },
            { label: locale.t('profile.stat.games'), value: (heldNow?.games ?? []).reduce((sum, one) => sum + one.played, 0) },
            { label: locale.t('profile.stat.achievements'), value: (heldNow?.achievements.scopes ?? []).reduce((total, one) => total + one.earned, 0) },
            ...nftStat()
        ]; });
        const share = async () =>
        {
            const link = `${ window.location.origin }/app/people/${ user()?.handle ?? '' }`;
            await copyText(link, 'me.shared');
        };
        const unpublished = createMemo(() => face.data()?.configured === true && shown() === undefined);
        const staffed = createMemo(() => sectionsFor(session.account()?.staff ?? null).length > 0);

        return Page({
            get label() { return locale.t('app.nav.profile'); },
            children: () => Show({
                get when() { return user() !== null; },
                fallback: () => EmptyState({
                    icon: 'me',
                    heading: true,
                    get title() { return locale.t('person.notFound'); },
                    get action() { return locale.t('app.nav.home'); },
                    to: '/app',
                    class: 'py-12'
                }),
                children: () => h('div', { class: 'flex flex-col gap-6' },
                    ProfileHeader({
                        get person()
                        {
                            const shownNow = shown();
                            return ({ ...user()!, displayName: shownNow?.displayName ?? '', avatar: shownNow?.avatar ?? '' });
                        },
                        get presence() { return null; },
                        get bio() { return shown()?.bio ?? ''; },
                        get stats() { return stats(); },
                        get progress() { return held()?.progress ?? null; },
                        get joined() { return session.account()?.joinedAt ?? ''; },
                        get theme() { return session.account()?.theme; },
                        get effect() { return session.account()?.effect; },
                        get pictureLabel() { return locale.t('profile.pictureChange'); },
                        get onPicture() { return editPicture; },
                        mine: true,
                        get eyebrow()
                        {
                            return h('button',
                                {
                                    type: 'button',
                                    class: () => COPY_CHIP,
                                    'aria-label': () => locale.t('wallet.address.copy'),
                                    onClick: () => void copyAddress()
                                },
                                Icon({ name: 'key', get size() { return 12; }, class: 'shrink-0 text-live' }),
                                h('span', { class: 'tally' }, () => shortAddress(account.address() ?? '')),
                                Icon({ name: 'copy', get size() { return 12; }, class: 'shrink-0 text-accent' })
                            );
                        },
                        get badges()
                        {
                            return h('span', { class: 'contents' },
                                Show({
                                    get when() { return unpublished(); },
                                    children: () => Badge({
                                        dot: true,
                                        get text() { return locale.t('me.chain.absent'); },
                                        tone: 'gold'
                                    })
                                })
                            );
                        },
                        get corner()
                        {
                            return h('span', { class: 'contents' },
                                Show({
                                    get when() { return staffed(); },
                                    children: () => IconButton({
                                        icon: 'shield',
                                        get label() { return locale.t('me.admin'); },
                                        variant: 'bare',
                                        size: 'xs',
                                        to: '/admin'
                                    })
                                }),
                                IconButton({
                                    icon: 'settings',
                                    get label() { return locale.t('me.settings'); },
                                    variant: 'bare',
                                    size: 'xs',
                                    to: '/app/me/settings'
                                }),
                                IconButton({
                                    icon: 'edit',
                                    get label() { return locale.t('me.edit'); },
                                    variant: 'bare',
                                    size: 'xs',
                                    get onClick() { return editProfile; }
                                }),
                                IconButton({
                                    icon: 'share',
                                    get label() { return locale.t('me.share'); },
                                    variant: 'bare',
                                    size: 'xs',
                                    onClick: () => void share()
                                })
                            );
                        }
                    }),
                    Show({
                        get when() { return face.error() !== null; },
                        children: () => ChainFaceFailed({ get onRetry() { return retryChain; } })
                    }),
                    h('div', { class: 'hidden flex-wrap gap-3 has-[*]:flex' },
                        VaultChip({ class: 'min-w-0 flex-[1_1_18rem]' }),
                        ShopChip({ class: 'min-w-0 flex-[1_1_18rem]' })
                    ),
                    h('div',
                        {
                            class: 'sticky top-[calc(var(--page-pad)*-1)] z-10 bleed bleed-pad -mb-2 bg-void/85 backdrop-blur-md backdrop-saturate-150'
                        },
                        Tabs({
                            get label() { return locale.t('me.tabs'); },
                            get value() { return tab(); },
                            get onChange() { return show; },
                            get items()
                            {
                                return [
                                    { id: 'achievements', label: locale.t('me.tab.achievements') },
                                    { id: 'games', label: locale.t('me.tab.games') }
                                ];
                            }
                        })
                    ),
                    PersonRecord({
                        get handle() { return user()!.handle; },
                        history: true,
                        mine: true,
                        get show() { return PARTS[tab()]; }
                    })
                )
            })
        });
    });
}
