import { untrack, useHead, useNavigate, useParams, createMemo, onMount, Show, h, componentScope } from 'azerothjs';

import Page from '../../../shared/ui/page.ts';
import PageHeader from '../../../shared/ui/page-header.ts';
import CreateGameForm from '../components/create-game-form.component.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import { useCatalogue } from '../stores/catalogue.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useShell } from '../../../shared/stores/shell.store.ts';

/**
 * Where a table of one game is made. Its name is in the top bar ("Create a Backgammon table"), so the
 * page holds only the form under it.
 */
export default function CreateGamePage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const catalogue = useCatalogue();
        const params = useParams();
        const { navigate } = useNavigate();
        const shell = useShell();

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
        /** The page's name for the tab and a screen reader: the game's name in it, or the plain words while the game is unknown. */
        const heading = createMemo(() =>
        {
            const gameNow = game();
            return gameNow === null ? locale.t('create.title') : locale.t('create.titleFor', { game: locale.t(gameNow.nameKey) });
        });
        useHead({ title: () => heading() });
        /** The bar says the words and then the game's name, set apart in the accent colour. */
        onMount(() => shell.claimTitle(() =>
        {
            const gameNow = game();
            return gameNow === null ? locale.t('create.title') : { text: locale.t('create.title'), name: locale.t(gameNow.nameKey) };
        }));

        return Page({
            width: 'narrow',
            get label() { return heading(); },
            children: () => Show({
                get when() { return game() !== null; },
                fallback: () => EmptyState({
                    icon: 'games',
                    heading: true,
                    get title() { return locale.t('game.notFound'); },
                    get action() { return locale.t('app.nav.games'); },
                    to: '/app/games'
                }),
                children: () => [
                    // The bar over the page says the title; it is kept here for a screen reader only.
                    PageHeader({ get title() { return heading(); }, quiet: true, flush: true }),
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
                ]
            })
        });
    });
}
