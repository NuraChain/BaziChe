import { createResource, untrack, useHead, useNavigate, useParams, type MountNode, onMount, createMemo, createSignal, h, Show, componentScope } from 'azerothjs';

import '../../../shared/icons/all.ts';
import { ApiError, client } from '../../../shared/api/api.ts';
import OverlayHost from '../../../shared/ui/overlay-host.component.ts';
import SiteFooter from '../../account/components/site-footer.component.ts';
import SiteHeader from '../../account/components/site-header.component.ts';
import PersonRecord from '../components/person-record.component.ts';
import ProfileHeader from '../components/profile-header.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import '../../../locales/app-catalogue.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useRecord } from '../../games/stores/record.store.ts';
import { useWallet } from '../../wallet/stores/wallet.store.ts';

/**
 * A profile for somebody who has not connected a wallet, so a link to one opens for anybody.
 *
 * What it shows is what the public routes send: the face, when they joined, the level, the record
 * and the achievements. Nothing a relationship decides - whether they are online, friends, a way to
 * write to them - because a visitor has none. In their place is the way in, which comes back here.
 */
export default function PublicPersonPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const record = useRecord();
        const wallet = useWallet();
        const params = useParams();
        const { navigate } = useNavigate();

        const opened = untrack(() => params().handle ?? '');
        onMount(() => {
            return wallet.start();
        });
        const view = createResource(
            () => (opened === '' ? null : opened),
            async (handle) =>
            {
                try
                {
                    return await client.public.person({ params: { handle } });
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
            { name: 'public.person' }
        );

        const face = createResource(
            () => (opened === '' ? null : { handle: opened, lang: locale.locale() }),
            (asked) => client.public.face({ params: { handle: asked.handle }, query: { lang: asked.lang } }),
            { name: 'public.face' }
        );
        const person = createMemo(() => view.data()?.person ?? null);
        const missing = createMemo(() => view.data() === null);
        const failed = createMemo(() => person() === null && view.error() !== null);
        const loading = createMemo(() => person() === null && !missing() && !failed());
        const shown = createMemo(() => face.data()?.profile);
        const name = createMemo(() => { const personNow = person(); const shownNow = shown(); return personNow === null
            ? missing() ? locale.t('person.notFound') : opened
            : (shownNow?.displayName ?? '') === '' ? personNow.handle : shownNow!.displayName; });
        useHead({ title: () => `${ name() } · ${ locale.t('app.title') }` });
        const held = createMemo(() => record.record());
        const stats = createMemo(() => { const heldNow = held(); return [
            { label: locale.t('profile.stat.games'), value: (heldNow?.games ?? []).reduce((sum, one) => sum + one.played, 0) },
            { label: locale.t('profile.stat.wins'), value: (heldNow?.games ?? []).reduce((sum, one) => sum + one.won, 0) },
            { label: locale.t('profile.stat.achievements'), value: (heldNow?.achievements.scopes ?? []).reduce((total, one) => total + one.earned, 0) }
        ]; });
        let Chooser: ((props: { close: () => void; navigate: (to: string) => void }) => MountNode) | null = null;
        const [chooserOpen, setChooserOpen] = createSignal(false);
        const [chooserLoaded, setChooserLoaded] = createSignal(false);
        const enter = () =>
        {
            setChooserOpen.set(true);
            if (chooserLoaded())
            {
                return;
            }
            void import('../../account/components/connect-dialog.component.ts').then((module) =>
            {
                Chooser = module.default;
                setChooserLoaded.set(true);
            });
        };

        return h('div',
            {
                class: '[--page-pad:max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] sm:[--page-pad:max(1.5rem,env(safe-area-inset-left),env(safe-area-inset-right))] lg:[--page-pad:max(2rem,env(safe-area-inset-left),env(safe-area-inset-right))] relative flex min-h-dvh flex-col bg-void text-text'
            },
            SiteHeader({ get cta() { return false; } }),
            h('main',
                {
                    id: 'main',
                    class: 'page-pad safe-b relative mx-auto flex w-full max-w-[48rem] flex-1 flex-col gap-6 pb-12 pt-24 sm:pt-28'
                },
                Show({
                    get when() { return loading(); },
                    children: () => Skeleton({ class: 'h-64 w-full rounded-panel' })
                }),
                Show({
                    get when() { return failed(); },
                    children: () => ErrorState({ get error() { return view.error(); }, onRetry: () => void view.refetch() })
                }),
                Show({
                    get when() { return missing(); },
                    children: () => EmptyState({
                        icon: 'me',
                        heading: true,
                        get title() { return locale.t('person.notFound'); },
                        get action() { return locale.t('nav.connect'); },
                        get onAction() { return enter; },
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
                            get presence() { return null; },
                            get bio() { return shown()?.bio ?? ''; },
                            get stats() { return stats(); },
                            get progress() { return held()?.progress ?? null; },
                            get joined() { return view.data()?.joinedAt ?? ''; },
                            get theme() { return view.data()?.theme; },
                            get effect() { return view.data()?.effect; }
                        }),
                        Panel({
                            stack: 'sm',
                            children: () => [
                                h('p', { class: 'text-ui-base text-muted' },
                                    () => locale.t('person.signedOut', { name: name() })
                                ),
                                Button({
                                    variant: 'primary',
                                    leading: 'wallet',
                                    class: 'self-start',
                                    get onClick() { return enter; },
                                    children: () => locale.t('wallet.connect')
                                })
                            ]
                        }),
                        PersonRecord({
                            get handle() { return them().handle; },
                            show: ['record', 'achievements'],
                            signedOut: true
                        })
                    )
                }),
                Show({
                    get when() { return chooserOpen() && chooserLoaded(); },
                    children: () => Chooser!({
                        close: () => setChooserOpen.set(false),
                        navigate: () => navigate(`/app/people/${ encodeURIComponent(opened) }`, { replace: true })
                    })
                })
            ),
            SiteFooter(),
            OverlayHost()
        );
    });
}
