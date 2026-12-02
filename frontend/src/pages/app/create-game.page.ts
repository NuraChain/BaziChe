import { untrack, useHead, useNavigate, useParams, createMemo, Show, h, componentScope } from 'azerothjs';

import Page from '../../components/app/page.component.ts';
import PageHeader from '../../components/app/page-header.component.ts';
import CreateGameForm from '../../components/games/create-game-form.component.ts';
import EmptyState from '../../components/ui/empty-state.component.ts';
import Skeleton from '../../components/ui/skeleton.component.ts';
import { useCatalogue } from '../../stores/catalogue.store.ts';
import { useLocale } from '../../stores/locale.store.ts';

export default function CreateGamePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const params = useParams();
        const { navigate } = useNavigate();

        /** Read once: a page that is being left still sees the address it is going to. */
        const slug = untrack(() => params().slug ?? '');
        const game = createMemo(() => catalogue.bySlug(slug) ?? null);
        const paused = createMemo(() =>
        {
            const gameNow = game();
            return gameNow !== null && catalogue.status(gameNow.id) === 'disabled';
        });
        const offered = createMemo(() =>
        {
            const gameNow = game();
            return catalogue.loading() || (gameNow !== null && catalogue.playable(gameNow.id));
        });
        const read = createMemo(() => !catalogue.loading());
        const shut = createMemo(() => locale.t(paused() ? 'games.paused' : 'games.soon'));
        const shutLead = createMemo(() => locale.t(paused() ? 'games.pausedLead' : 'games.soonLead'));
        useHead({ title: () => locale.t('create.title') });

        return Page({
            width: 'narrow',
            get label() { return locale.t('create.title'); },
            children: () => Show({
                get when() { return game() !== null; },
                fallback: () => EmptyState({
                    icon: 'games',
                    heading: true,
                    get title() { return locale.t('game.notFound'); },
                    get action() { return locale.t('app.nav.games'); },
                    to: '/app/games'
                }),
                children: () => h('div', { class: 'flex flex-col gap-6' },
                    PageHeader({
                        get eyebrow() { return locale.t(game()!.nameKey); },
                        get title() { return locale.t('create.title'); },
                        get lead() { return locale.t('create.lead'); },
                        flush: true
                    }),
                    Show({
                        get when() { return offered(); },
                        fallback: () => EmptyState({
                            icon: 'games',
                            get title() { return shut(); },
                            get lead() { return shutLead(); },
                            get action() { return locale.t('app.nav.games'); },
                            to: '/app/games'
                        }),
                        children: () => Show({
                            get when() { return read(); },
                            fallback: () => h('div', { class: 'flex flex-col gap-6', 'data-reading': true },
                                h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                Skeleton({ get lines() { return 3; } }),
                                Skeleton({ get lines() { return 4; } })
                            ),
                            children: () => CreateGameForm({
                                get game() { return game()!; },
                                onCreated: (tableId) => navigate(`/app/play/${ tableId }`, { replace: true })
                            })
                        })
                    })
                )
            })
        });
    });
}
