import { NotFoundError } from '@azerothjs/http';
import { feature } from '@azerothjs/http/api';

import { onlyAdmin } from './core/http/found.ts';
import { requireSession } from './core/http/auth.ts';
import type { Ports } from './ports.ts';
import {

    adminRate,
    adminRateInput,
    adminClearInput,
    adminHistoryQuery,
    adminLiftInput,
    adminNoteInput,
    adminPeople,
    adminPeopleQuery,
    adminPerson,
    adminReport,
    adminReports,
    adminReportsQuery,
    adminReviewInput,
    reportsWaiting,
    adminGiveInput,
    adminTakeInput,
    adminShop,
    adminShopFeatureInput,
    adminShopRepriceInput,
    adminShopItemInput,
    adminMarkets,
    adminMinterAsked,
    adminMinterInput,
    adminMinters,
    adminMinterSentInput,
    adminShopMoney,
    adminShopOrders,
    adminShopOrdersQuery,
    adminShopRefundInput,
    adminInvites,
    adminSystem,
    adminSystemGames,
    adminSystemPlayer,
    adminSystemPlayers,
    adminSystemPlayersQuery,
    adminSystemRetire,
    adminSystemSettings,
    adminSystemSwitch,
    adminPlay,
    adminGameInput,
    adminMatches,
    adminMatchesQuery,
    adminTables,
    adminTablesQuery,
    adminOverview,
    adminCheckClose,
    adminCheckClosed,
    adminChecks,
    adminChecksQuery,
    adminNotice,
    adminSeasons,
    adminSeasonStart,
    adminNoticeEnd,
    adminNoticeInput,
    adminLive,
    adminLiveQuery,
    adminVoidInput,
    adminCloseInput,
    adminSignOutInput,
    adminMinorInput,
    adminSuspendInput,
    adminVault,
    adminFeeInput,
    adminGameFeeInput,
    adminRefereeInput,
    adminPauseInput,
    staffInput,
    staffList,
    staffLog,
    staffLogQuery,
    matchView,
    matchWatch,
    matchProof, matchDelta,
    matchAck,
    matchActionInput,
    matchPlayInput,
    historyQuery
} from './schemas.ts';
import { vaultAmountInput } from './api/vault/vault.schema.ts';
import { matchHistory } from './api/profile/profile.schema.ts';
import { supportReply, supportRef, supportThreadQuery, supportThread, supportListQuery, supportList } from './api/support/support.schema.ts';
import { sinceQuery } from './core/lib/wire.ts';
import { walletCall } from './core/lib/wire.ts';
import { supportRoutes } from './api/support/support.routes.ts';
import { metaRoutes } from './api/meta/meta.routes.ts';
import { authRoutes } from './api/auth/auth.routes.ts';
import { devicesRoutes } from './api/devices/devices.routes.ts';
import { notificationsRoutes } from './api/notifications/notifications.routes.ts';
import { friendsRoutes } from './api/friends/friends.routes.ts';
import { profileRoutes } from './api/profile/profile.routes.ts';
import { groupsRoutes } from './api/groups/groups.routes.ts';
import { channelsRoutes } from './api/channels/channels.routes.ts';
import { chatRoutes } from './api/chat/chat.routes.ts';
import { callsRoutes } from './api/calls/calls.routes.ts';
import { shopRoutes } from './api/shop/shop.routes.ts';
import { vaultRoutes } from './api/vault/vault.routes.ts';
import { donationsRoutes } from './api/donations/donations.routes.ts';
import { marketsRoutes } from './api/markets/markets.routes.ts';
import { invitesRoutes } from './api/invites/invites.routes.ts';
import { gamesRoutes } from './api/games/games.routes.ts';
import { tablesRoutes } from './api/tables/tables.routes.ts';

export function buildApi(ports: Ports)
{
    const session = requireSession((request) => ports.identity.principal(request));

    return {
        ...metaRoutes(ports),
        ...gamesRoutes(ports),
        ...authRoutes(ports, session),
        ...profileRoutes(ports, session),

        admin: feature('/admin', [session], (routes) => ({
            supportQueue: routes.get('/support', { query: supportListQuery, output: supportList },
                async (ctx) => onlyAdmin(await ports.support.queue(ctx.principal.userId, ctx.query))),
            supportThread: routes.get('/support/:id', { query: supportThreadQuery, output: supportThread },
                async (ctx) => onlyAdmin(await ports.support.read(ctx.principal.userId, ctx.params.id, ctx.query.before))),
            supportAnswer: routes.post('/support/:id/replies', { input: supportReply, output: supportRef },
                async (ctx) => onlyAdmin(await ports.support.answer(ctx.principal.userId, ctx.params.id, ctx.input))),
            supportClose: routes.post('/support/:id/close', { output: supportRef },
                async (ctx) => onlyAdmin(await ports.support.close(ctx.principal.userId, ctx.params.id))),

            vault: routes.get('/vault', { output: adminVault }, async (context) => onlyAdmin(await ports.admin.vault(context.principal.userId))),

            fee: routes.post('/vault/fee', { input: adminFeeInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.fee(context.principal.userId, context.input.bps))),

            share: routes.post('/vault/share', { input: adminFeeInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.share(context.principal.userId, context.input.bps))),

            gameFee: routes.post('/vault/game-fee', { input: adminGameFeeInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.gameFee(context.principal.userId, context.input.game, context.input.bps))),

            referee: routes.post('/vault/referee', { input: adminRefereeInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.referee(context.principal.userId, context.input.address))),

            ceiling: routes.post('/vault/ceiling', { input: vaultAmountInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.ceiling(context.principal.userId, context.input.amount))),

            fees: routes.post('/vault/fees', { input: vaultAmountInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.fees(context.principal.userId, context.input.amount))),

            pause: routes.post('/vault/pause', { input: adminPauseInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.pause(context.principal.userId, context.input.paused))),

            staff: routes.get('/staff', { output: staffList }, async (context) => onlyAdmin(await ports.admin.staff(context.principal.userId))),

            setStaff: routes.post('/staff', { input: staffInput, output: staffList },
                async (context) => onlyAdmin(await ports.admin.setStaff(context.principal.userId, context.input))),

            log: routes.get('/log', { query: staffLogQuery, output: staffLog },
                async (context) => onlyAdmin(await ports.admin.log(context.principal.userId, context.query))),

            people: routes.get('/people', { query: adminPeopleQuery, output: adminPeople },
                async (context) => onlyAdmin(await ports.admin.people(context.principal.userId, context.query))),

            person: routes.get('/people/:handle', { output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.person(context.principal.userId, context.params.handle))),

            history: routes.get('/people/:handle/history', { query: adminHistoryQuery, output: staffLog },
                async (context) => onlyAdmin(await ports.admin.history(context.principal.userId, context.params.handle, context.query.cursor ?? null))),

            note: routes.post('/people/:handle/notes', { input: adminNoteInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.note(context.principal.userId, context.params.handle, context.input))),

            suspend: routes.post('/people/:handle/suspend', { input: adminSuspendInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.suspend(context.principal.userId, context.params.handle, context.input))),

            lift: routes.post('/people/:handle/lift', { input: adminLiftInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.lift(context.principal.userId, context.params.handle, context.input))),

            clear: routes.post('/people/:handle/clear', { input: adminClearInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.clear(context.principal.userId, context.params.handle, context.input))),

            signOut: routes.post('/people/:handle/sign-out', { input: adminSignOutInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.signOut(context.principal.userId, context.params.handle, context.input))),

            minor: routes.post('/people/:handle/minor', { input: adminMinorInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.minor(context.principal.userId, context.params.handle, context.input))),

            giveLook: routes.post('/people/:handle/looks', { input: adminGiveInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.giveLook(context.principal.userId, context.params.handle, context.input))),

            takeLook: routes.post('/people/:handle/looks/:item/take', { input: adminTakeInput, output: adminPerson },
                async (context) => onlyAdmin(await ports.admin.takeLook(context.principal.userId, context.params.handle, context.params.item, context.input))),

            reports: routes.get('/reports', { query: adminReportsQuery, output: adminReports },
                async (context) => onlyAdmin(await ports.admin.reports(context.principal.userId, context.query))),

            reportsWaiting: routes.get('/reports/waiting', { output: reportsWaiting },
                async (context) => onlyAdmin(await ports.admin.reportsWaiting(context.principal.userId))),

            report: routes.get('/reports/:id', { output: adminReport },
                async (context) => onlyAdmin(await ports.admin.report(context.principal.userId, context.params.id))),

            review: routes.post('/reports/:id/review', { input: adminReviewInput, output: adminReport },
                async (context) => onlyAdmin(await ports.admin.review(context.principal.userId, context.params.id, context.input))),

            play: routes.get('/play', { output: adminPlay },
                async (context) => onlyAdmin(await ports.admin.play(context.principal.userId))),

            switchGame: routes.post('/play/games/:game', { input: adminGameInput, output: adminPlay },
                async (context) => onlyAdmin(await ports.admin.switchGame(context.principal.userId, context.params.game, context.input))),

            liveMatches: routes.get('/play/matches', { query: adminMatchesQuery, output: adminMatches },
                async (context) => onlyAdmin(await ports.admin.liveMatches(context.principal.userId, context.query))),

            waitingTables: routes.get('/play/tables', { query: adminTablesQuery, output: adminTables },
                async (context) => onlyAdmin(await ports.admin.waitingTables(context.principal.userId, context.query))),

            voidMatch: routes.post('/play/matches/:id/void', { input: adminVoidInput, output: adminPlay },
                async (context) => onlyAdmin(await ports.admin.voidMatch(context.principal.userId, context.params.id, context.input))),

            closeTable: routes.post('/play/tables/:id/close', { input: adminCloseInput, output: adminPlay },
                async (context) => onlyAdmin(await ports.admin.closeTable(context.principal.userId, context.params.id, context.input))),

            overview: routes.get('/overview', { output: adminOverview },
                async (context) => onlyAdmin(await ports.admin.overview(context.principal.userId))),

            checks: routes.get('/checks', { query: adminChecksQuery, output: adminChecks },
                async (context) => onlyAdmin(await ports.admin.checks(context.principal.userId, context.query))),

            closeCheck: routes.post('/checks/:id/close', { input: adminCheckClose, output: adminCheckClosed },
                async (context) => onlyAdmin(await ports.admin.closeCheck(context.principal.userId, context.params.id, context.input))),

            live: routes.get('/live', { query: adminLiveQuery, output: adminLive },
                async (context) => onlyAdmin(await ports.admin.live(context.principal.userId, context.query))),

            notice: routes.get('/notice', { output: adminNotice },
                async (context) => onlyAdmin(await ports.admin.notice(context.principal.userId))),

            stakeRate: routes.get('/money/rate', { output: adminRate },
                async (context) => onlyAdmin(await ports.admin.stakeRate(context.principal.userId))),

            setStakeRate: routes.post('/money/rate', { input: adminRateInput, output: adminRate },
                async (context) => onlyAdmin(await ports.admin.setStakeRate(context.principal.userId, context.input))),

            putNotice: routes.post('/notice', { input: adminNoticeInput, output: adminNotice },
                async (context) => onlyAdmin(await ports.admin.putNotice(context.principal.userId, context.input))),

            endNotice: routes.post('/notice/end', { input: adminNoticeEnd, output: adminNotice },
                async (context) => onlyAdmin(await ports.admin.endNotice(context.principal.userId, context.input))),

            seasons: routes.get('/seasons', { output: adminSeasons },
                async (context) => onlyAdmin(await ports.admin.seasons(context.principal.userId))),

            startSeason: routes.post('/seasons', { input: adminSeasonStart, output: adminSeasons },
                async (context) => onlyAdmin(await ports.admin.startSeason(context.principal.userId, context.input))),

            shop: routes.get('/shop', { output: adminShop },
                async (context) => onlyAdmin(await ports.admin.shop(context.principal.userId))),

            shopItem: routes.post('/shop/items/:id', { input: adminShopItemInput, output: adminShop },
                async (context) => onlyAdmin(await ports.admin.shopItem(context.principal.userId, context.params.id, context.input))),

            shopFeature: routes.post('/shop/featured', { input: adminShopFeatureInput, output: adminShop },
                async (context) => onlyAdmin(await ports.admin.shopFeature(context.principal.userId, context.input))),

            shopReprice: routes.post('/shop/reprice', { input: adminShopRepriceInput, output: adminShop },
                async (context) => onlyAdmin(await ports.admin.shopReprice(context.principal.userId, context.input))),

            shopOrders: routes.get('/shop/orders', { query: adminShopOrdersQuery, output: adminShopOrders },
                async (context) => onlyAdmin(await ports.admin.shopOrders(context.principal.userId, context.query))),

            shopRefund: routes.post('/shop/orders/:id/refund', { input: adminShopRefundInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.shopRefund(context.principal.userId, context.params.id, context.input))),

            shopMoney: routes.get('/shop/money', { output: adminShopMoney },
                async (context) => onlyAdmin(await ports.admin.shopMoney(context.principal.userId))),

            shopWithdraw: routes.post('/shop/money/withdraw', { input: vaultAmountInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.shopWithdraw(context.principal.userId, context.input.amount))),

            shopShare: routes.post('/shop/money/share', { input: adminFeeInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.shopShare(context.principal.userId, context.input.bps))),

            shopSeller: routes.post('/shop/money/seller', { input: adminRefereeInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.shopSeller(context.principal.userId, context.input.address))),

            marketsMoney: routes.get('/markets/money', { output: adminMarkets },
                async (context) => onlyAdmin(await ports.admin.marketsMoney(context.principal.userId))),

            marketsOperator: routes.post('/markets/money/operator', { input: adminRefereeInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.marketsOperator(context.principal.userId, context.input.address))),

            minters: routes.get('/minters', { output: adminMinters },
                async (context) => onlyAdmin(await ports.admin.minters(context.principal.userId))),

            minterGrant: routes.post('/minters/:contract/grant', { input: adminMinterInput, output: adminMinterAsked },
                async (context) => onlyAdmin(await ports.admin.minterGrant(context.principal.userId, context.params.contract, context.input))),

            minterRevoke: routes.post('/minters/:contract/revoke', { input: adminMinterInput, output: adminMinterAsked },
                async (context) => onlyAdmin(await ports.admin.minterRevoke(context.principal.userId, context.params.contract, context.input))),

            minterSent: routes.post('/minters/changes/:id/sent', { input: adminMinterSentInput, output: adminMinters },
                async (context) => onlyAdmin(await ports.admin.minterSent(context.principal.userId, context.params.id, context.input))),

            shopPause: routes.post('/shop/money/pause', { input: adminPauseInput, output: walletCall },
                async (context) => onlyAdmin(await ports.admin.shopPause(context.principal.userId, context.input.paused))),

            invites: routes.get('/invites', { output: adminInvites },
                async (context) => onlyAdmin(await ports.admin.invites(context.principal.userId))),

            system: routes.get('/system', { output: adminSystem },
                async (context) => onlyAdmin(await ports.admin.system(context.principal.userId))),

            switchSystem: routes.post('/system/switch', { input: adminSystemSwitch, output: adminSystem },
                async (context) => onlyAdmin(await ports.admin.switchSystem(context.principal.userId, context.input))),

            setSystemGames: routes.post('/system/games', { input: adminSystemGames, output: adminSystem },
                async (context) => onlyAdmin(await ports.admin.setSystemGames(context.principal.userId, context.input))),

            setSystemSettings: routes.post('/system/settings', { input: adminSystemSettings, output: adminSystem },
                async (context) => onlyAdmin(await ports.admin.setSystemSettings(context.principal.userId, context.input))),

            systemPlayers: routes.get('/system/players', { query: adminSystemPlayersQuery, output: adminSystemPlayers },
                async (context) => onlyAdmin(await ports.admin.systemPlayers(context.principal.userId, context.query))),

            retireSystemPlayer: routes.post('/system/players/:handle/retire', { input: adminSystemRetire, output: adminSystemPlayer },
                async (context) => onlyAdmin(await ports.admin.retireSystemPlayer(context.principal.userId, context.params.handle, context.input)))
        })),
        ...vaultRoutes(ports, session),
        ...invitesRoutes(ports, session),
        ...shopRoutes(ports, session),
        ...donationsRoutes(ports, session),
        ...marketsRoutes(ports, session),
        ...supportRoutes(ports, session),
        ...friendsRoutes(ports, session),
        ...groupsRoutes(ports, session),
        ...channelsRoutes(ports, session),
        ...tablesRoutes(ports, session),
        ...callsRoutes(ports, session),

        /**
         * A game being played.
         *
         * Two verbs, and neither names a destination. `roll` carries no value - the die is drawn on
         * this side, inside the transaction, after the caller has been authorised - and `move`
         * names one of the caller's own tokens, never a square. There is no route anywhere that
         * accepts a dice result, and `tests/ludo-dice.spec.ts` reads these declarations to prove it.
         *
         * A match this caller is not playing answers exactly as one that does not exist.
         */
        matches: feature('/matches', [session], (routes) => ({
            /**
             * Declared BEFORE `/:id`, because a literal that a parameter pattern also matches is a
             * route the parameter can swallow: `/matches/history` read as a match whose id is the
             * word `history` is a 404 nobody would ever attribute to route order.
             */
            history: routes.get('/history', { query: historyQuery, output: matchHistory }, (context) =>
                ports.match.history(context.principal.userId, context.query.cursor ?? null)),

            view: routes.get('/:id', { output: matchView }, async (context) =>
            {
                const found = await ports.match.view(context.principal.userId, context.params.id);

                if (found === null)
                {
                    throw new NotFoundError('No game there.');
                }

                return found;
            }),

            since: routes.get('/:id/since', { query: sinceQuery, output: matchDelta }, async (context) =>
            {
                const rev = Number.parseInt(context.query.rev ?? '0', 10);
                const found = await ports.match.since(context.principal.userId, context.params.id, Number.isFinite(rev) ? rev : 0);

                if (found === null)
                {
                    throw new NotFoundError('No game there.');
                }

                return found;
            }),

            watch: routes.get('/:id/watch', { query: sinceQuery, output: matchWatch }, async (context) =>
            {
                const asked = context.query.rev ?? '';
                const found = await ports.match.watch(context.principal.userId, context.params.id, /^\d{1,15}$/.test(asked) ? Number(asked) : null);

                if (found === null)
                {
                    throw new NotFoundError('No game to watch there.');
                }

                return found;
            }),

            proof: routes.get('/:id/proof', { output: matchProof }, async (context) =>
            {
                const found = await ports.match.proof(context.principal.userId, context.params.id);

                if (found === null)
                {
                    throw new NotFoundError('No game there.');
                }

                return found;
            }),

            play: routes.post('/:id/play', { input: matchPlayInput, output: matchAck },
                (context) => ports.match.play(context.principal.userId, context.params.id, context.input)),

            resign: routes.post('/:id/resign', { input: matchActionInput, output: matchAck },
                (context) => ports.match.resign(context.principal.userId, context.params.id, context.input))
        })),
        ...notificationsRoutes(ports, session),
        ...devicesRoutes(ports, session),
        ...chatRoutes(ports, session)
    };
}

/** The shape the browser builds its client from. Types only - erased at build. */
export type Api = ReturnType<typeof buildApi>;
