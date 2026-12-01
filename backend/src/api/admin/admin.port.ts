import type { DataSource } from 'typeorm';
import type { MarketsChain } from '../../core/chain/markets.ts';
import type { NftChain } from '../../core/chain/minting.ts';
import type { ShopChain } from '../../core/chain/shop.ts';
import type { Vault } from '../../core/chain/vault.ts';
import type { OpsReader } from '../../core/http/ops.ts';
import { poolOf } from '../../core/ops/sample.ts';
import type { PresenceReader, WriteListener } from '../../core/realtime/live.ts';
import type { createReconciler } from '../../domains/reconcile/service.ts';
import { createSystemAdmin, strategiesOf } from '../../domains/system/admin.ts';
import type { AiFigures } from '../../domains/system/rules.ts';
import { OPENNESS } from '../../engines/ai/agent.ts';
import { AGENTS } from '../../engines/ai/agents.ts';
import type { createAiRuntime } from '../../engines/ai/runtime.ts';
import type { MatchLoad, createMatchService } from '../matches/matches.service.ts';
import type { createNotifyService } from '../notifications/notifications.service.ts';
import type { createParties } from '../tables/party/party.parties.ts';
import type { createTableService } from '../tables/tables.service.ts';
import { createVaultAdmin } from '../vault/vault.admin.ts';
import { rateOf, setUsdRate, usdRate } from '../vault/vault.rate.ts';
import type { createStakeService } from '../vault/vault.service.ts';
import { createInviteAdmin } from './admin.invites.ts';
import { createLiveService } from './admin.live.ts';
import { createMarketsMoney } from './admin.markets-money.ts';
import { createMintersAdmin } from './admin.minters.ts';
import type { createNoticeService } from './admin.notice.ts';
import type { createPeopleService } from './admin.people.ts';
import { createPlayService, type Stuck } from './admin.play.ts';
import { createReportsService } from './admin.reports.ts';
import { may, type AbleTo } from './admin.roles.ts';
import { createSeasonService } from './admin.seasons.ts';
import { createShopMoney } from './admin.shop-money.ts';
import { createShopAdmin } from './admin.shop.ts';
import { createStaffService, record, staffRefusal } from './admin.staff.ts';
import type { AdminPort } from './admin.types.ts';
import { PAID_GAMES } from '../../core/db/seed-reference.ts';

/** What createAdminPort is given by the composition root. */
export interface AdminPortDeps
{
    ableTo: AbleTo;
    accounts: ReturnType<typeof createPeopleService>;
    table: ReturnType<typeof createTableService>;
    courtesy: (what: string, run: () => Promise<void>) => Promise<void>;
    walkAway: (me: string, tableId: string, forfeit: boolean) => Promise<void>;
    live?: WriteListener;
    recall: (userId: string) => Promise<void>;
    notify: ReturnType<typeof createNotifyService>;
    ringProfile: (userId: string) => Promise<void>;
    match: ReturnType<typeof createMatchService>;
    party: ReturnType<typeof createParties>;
    vaults: Vault;
    reconciler: ReturnType<typeof createReconciler>;
    looksShop: ShopChain;
    ops?: OpsReader;
    presence?: PresenceReader;
    db: DataSource;
    notices: ReturnType<typeof createNoticeService>;
    aiFigures?: () => AiFigures;
    ai: ReturnType<typeof createAiRuntime>;
    shownOwners: () => string[];
    forecasts: MarketsChain;
    minting: NftChain;
    pushMatch: (matchId: string, before: number) => Promise<void>;
    nudgeTurn: (load: MatchLoad, actor: string | null) => Promise<void>;
    finished: (matchId: string) => Promise<void>;
    stakes: ReturnType<typeof createStakeService>;
    stuckMatches: Map<string, Stuck>;
    owners: () => string[];
}

/** Admin: the staff's tools, area by area: the port the routes call. */
export function createAdminPort({ ableTo, accounts, table, courtesy, walkAway, live, recall, notify, ringProfile, match, party, vaults, reconciler, looksShop, ops, presence, db, notices, aiFigures, ai, shownOwners, forecasts, minting, pushMatch, nudgeTurn, finished, stakes, stuckMatches, owners }: AdminPortDeps): AdminPort
{
    const systemAdmin = createSystemAdmin(db, aiFigures ?? (() => ai.figures()), strategiesOf(AGENTS, OPENNESS));

    const vaultAdmin = createVaultAdmin(db, vaults, PAID_GAMES);

    const shopFunds = createShopMoney(db, looksShop);

    const team = createStaffService(db, shownOwners);

    const desk = createReportsService(db, shownOwners);

    const plays = createPlayService(db, owners, shownOwners);

    const onlineNow = createLiveService(db, shownOwners);

    const seasons = createSeasonService(db);

    const shopAdmin = createShopAdmin(db);

    const inviteAdmin = createInviteAdmin(db, shownOwners);

    const stuckNow = async () =>
    {
        const live = new Set(await plays.stillLive([...stuckMatches.keys()]));

        for (const id of [...stuckMatches.keys()])
        {
            if (!live.has(id))
            {
                stuckMatches.delete(id);
            }
        }

        return stuckMatches;
    };

    const playNow = async () => ({ games: await plays.games(), stuck: (await stuckNow()).size });

    const marketsFunds = createMarketsMoney(forecasts);

    const minterDesk = createMintersAdmin(db, minting, courtesy);

    const afterVoid = async (matchId: string, ended: { tableId: string; before: number }) =>
    {
        await courtesy('game push', () => pushMatch(matchId, ended.before));

        const load = await match.peek(matchId);

        if (load !== null)
        {
            await courtesy('turn notice', () => nudgeTurn(load, null));
        }

        await finished(matchId);
        live?.tableChanged(ended.tableId, await table.peopleAt(ended.tableId));
        stakes.kick();
    };

    const reportOf = async (id: string) =>
    {
        const found = await desk.find(id);

        if (found === null)
        {
            return null;
        }

        const [together, history] = await Promise.all([
            desk.together(found.row.by_id, found.row.about_id),
            team.ofReport(id)
        ]);

        return { ...found.report, together, history };
    };

    /** One person as the staff read them, marked when it is a system player. */
    const personOf = async (handle: string) =>
    {
        const found = await accounts.view(handle);

        if (found === null)
        {
            return null;
        }

        const [history, games, paid, looks, invites] = await Promise.all([
            team.about(found.id, null),
            match.history(found.id, null),
            vaults.configured ? stakes.games(found.id, null) : { games: [] },
            shopAdmin.looksOf(found.id),
            inviteAdmin.ofPerson(found.id)
        ]);

        return {
            ...found.person,
            history: history.rows,
            ...(history.cursor === undefined ? {} : { historyCursor: history.cursor }),
            games: games.matches,
            paidGames: paid.games,
            looks,
            invites
        };
    };

    return {
        async vault(me)
        {
            const actor = await ableTo(me, 'money');

            return actor === null || actor.address === null ? null : await vaultAdmin.standing(actor.address);
        },

        async fee(me, feeBps)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await vaultAdmin.fee(actor.address, feeBps);
        },

        async share(me, shareBps)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await vaultAdmin.share(actor.address, shareBps);
        },

        async gameFee(me, game, feeBps)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await vaultAdmin.gameFee(actor.address, game, feeBps);
        },

        async referee(me, address)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await vaultAdmin.referee(actor.address, address);
        },

        async ceiling(me, amount)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await vaultAdmin.ceiling(actor.address, amount);
        },

        async fees(me, amount)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await vaultAdmin.fees(actor.address, amount);
        },

        async pause(me, paused)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await vaultAdmin.pause(actor.address, paused);
        },

        async staff(me)
        {
            return await ableTo(me, 'staff') === null ? null : await team.list();
        },

        async setStaff(me, input)
        {
            const actor = await ableTo(me, 'staff');

            return actor === null ? null : await team.set(actor, input.handle, input.role, input.reason);
        },

        async log(me, query)
        {
            return await ableTo(me, 'log') === null
                ? null
                : await team.log({
                    ...(query.staff === undefined ? {} : { staff: query.staff }),
                    ...(query.person === undefined ? {} : { person: query.person }),
                    ...(query.kind === undefined ? {} : { kind: query.kind })
                }, query.cursor ?? null);
        },

        async people(me, query)
        {
            const actor = await ableTo(me, 'people');

            return actor === null
                ? null
                : await accounts.find({
                    ...(query.q === undefined ? {} : { q: query.q }),
                    ...(query.list === undefined ? {} : { list: query.list }),
                    ...(query.cursor === undefined ? {} : { cursor: query.cursor })
                });
        },

        async person(me, handle)
        {
            const actor = await ableTo(me, 'people');

            return actor === null ? null : await personOf(handle);
        },

        async history(me, handle, cursor)
        {
            const id = await ableTo(me, 'people') === null ? null : await accounts.idOf(handle);

            return id === null ? null : await team.about(id, cursor);
        },

        async note(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            await accounts.note(actor, handle, input.text);
            return await personOf(handle);
        },

        async suspend(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const target = await accounts.reachable(actor, handle);

            for (const seat of await table.mine(target.id))
            {
                await courtesy('suspension forfeit', () => walkAway(target.id, seat.id, true));
            }

            const { id, sessions } = await accounts.suspend(actor, handle, { days: input.days ?? null, category: input.category, reason: input.reason });

            live?.sessionsRevoked(sessions);
            await recall(id);
            await courtesy('letting go of push subscriptions', () => notify.forgetReach(id));

            return await personOf(handle);
        },

        async lift(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            await accounts.lift(actor, handle, input.reason);
            return await personOf(handle);
        },

        async clear(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const { id, changed } = await accounts.clear(actor, handle, input.part, input.reason);

            if (changed)
            {
                await courtesy('profile cleared', () => ringProfile(id));
            }

            return await personOf(handle);
        },

        async signOut(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const { id, sessions } = await accounts.signOut(actor, handle, input.reason);

            if (sessions.length > 0)
            {
                live?.sessionsRevoked(sessions);
                await courtesy('letting go of push subscriptions', () => notify.forgetReach(id));
            }

            return await personOf(handle);
        },

        async minor(me, handle, input)
        {
            const actor = await ableTo(me, 'people');

            if (actor === null)
            {
                return null;
            }

            const { id, changed } = await accounts.minor(actor, handle, input.minor, input.reason);

            if (input.minor)
            {
                for (const seat of await table.mine(id))
                {
                    if (seat.stake !== null && seat.match_id === null)
                    {
                        await courtesy('paid table left', () => walkAway(id, seat.id, false));
                    }
                }

                for (const { matchId, ended } of await plays.voidPaid(actor, id, input.reason, match.voidIn))
                {
                    await afterVoid(matchId, ended);
                }
            }

            if (changed)
            {
                await courtesy('party revalidate', () => party.revalidate(id));
                live?.edgesChanged(id);
                live?.selfChanged(id, 'vault');
                await courtesy('profile changed', () => ringProfile(id));
            }

            return await personOf(handle);
        },

        async reports(me, query)
        {
            return await ableTo(me, 'reports') === null ? null : await desk.queue(query.status ?? 'received', query.cursor ?? null);
        },

        async reportsWaiting(me)
        {
            return await ableTo(me, 'reports') === null ? null : { count: await desk.waiting() };
        },

        async report(me, id)
        {
            return await ableTo(me, 'reports') === null ? null : await reportOf(id);
        },

        async reportVoice(me, id)
        {
            return await ableTo(me, 'reports') === null ? null : await desk.voiceOf(id);
        },

        async reportFile(me, id)
        {
            return await ableTo(me, 'reports') === null ? null : await desk.fileOf(id);
        },

        async review(me, id, input)
        {
            const actor = await ableTo(me, 'reports');
            const found = actor === null ? null : await desk.find(id);

            if (actor === null || found === null)
            {
                return null;
            }

            await accounts.reachable(actor, found.row.about_handle);

            if (await desk.review(actor, id, input.outcome, input.reason))
            {
                live?.socialChanged(found.row.by_id);
            }

            return await reportOf(id);
        },

        async play(me)
        {
            return await ableTo(me, 'play') === null ? null : await playNow();
        },

        async switchGame(me, game, input)
        {
            const actor = await ableTo(me, 'play');
            const changed = actor === null ? null : await plays.switchGame(actor, game, input.on, input.reason);

            if (changed === null)
            {
                return null;
            }

            if (changed)
            {
                live?.catalogueChanged();
            }

            return await playNow();
        },

        async liveMatches(me, query)
        {
            return await ableTo(me, 'play') === null
                ? null
                : await plays.matches(query.list ?? 'all', query.game ?? null, query.cursor ?? null, await stuckNow());
        },

        async waitingTables(me, query)
        {
            return await ableTo(me, 'play') === null ? null : await plays.tables(query.game ?? null, query.cursor ?? null);
        },

        async voidMatch(me, id, input)
        {
            const actor = await ableTo(me, 'play');
            const ended = actor === null ? null : await plays.voidMatch(actor, id, input.reason, match.voidIn);

            if (ended === null)
            {
                return null;
            }

            await afterVoid(id, ended);

            return await playNow();
        },

        async closeTable(me, id, input)
        {
            const actor = await ableTo(me, 'play');
            const closed = actor === null ? null : await plays.closeTable(actor, id, input.reason, table.shutIn);

            if (closed === null)
            {
                return null;
            }

            if (closed.conversationId !== null)
            {
                live?.chatChanged(closed.conversationId);
            }
            live?.tableChanged(id, await table.peopleAt(id));

            return await playNow();
        },

        async overview(me)
        {
            const actor = await ableTo(me, 'overview');

            if (actor === null)
            {
                return null;
            }

            const [people, games, reports, stuck, money, checks, shop] = await Promise.all([
                accounts.counts(),
                plays.games(),
                desk.waiting(),
                stuckNow(),
                may(actor.role, 'money') && vaults.configured ? vaultAdmin.counts() : null,
                may(actor.role, 'money') && reconciler.watching.length > 0 ? reconciler.openCount() : null,
                may(actor.role, 'money') && looksShop.configured ? shopFunds.sales() : null
            ]);

            const health = may(actor.role, 'health');
            const funds = may(actor.role, 'money');
            const watch = ops?.watch;

            return {
                at: new Date().toISOString(),
                people,
                online: presence?.online?.().length ?? 0,
                games,
                stuck: stuck.size,
                reports,
                ...(money === null ? {} : { money }),
                ...(checks === null ? {} : { checks }),
                ...(shop === null ? {} : { shop }),
                alerts: (watch?.alertsFor({ health, money: funds }) ?? []).map((one) => ({ ...one, since: new Date(one.since).toISOString() })),
                ...(health && ops !== undefined
                    ? { health: { ...ops.health(), pool: poolOf(db), sockets: presence?.sockets?.() ?? 0, ...(watch === undefined ? {} : { watch: watch.server() }) } }
                    : {}),
                ...(funds && watch !== undefined ? { payouts: watch.money() } : {})
            };
        },

        async checks(me, query)
        {
            return await ableTo(me, 'money') === null ? null : await reconciler.list(query.list ?? 'open', query.cursor ?? null);
        },

        async closeCheck(me, id, input)
        {
            const actor = await ableTo(me, 'money');

            return actor === null ? null : await reconciler.close(actor, id, input.reason);
        },

        async live(me, query)
        {
            return await ableTo(me, 'live') === null
                ? null
                : await onlineNow.now(presence?.online?.() ?? [], presence?.calls?.() ?? [], query.cursor ?? null);
        },

        async notice(me)
        {
            return await ableTo(me, 'notice') === null ? null : await notices.standing();
        },

        async stakeRate(me)
        {
            if (await ableTo(me, 'money') === null)
            {
                return null;
            }

            const rate = await usdRate(db);

            return rate === null ? {} : { usd: rate.toString() };
        },

        async setStakeRate(me, input)
        {
            const actor = await ableTo(me, 'money');

            if (actor === null)
            {
                return null;
            }

            const wei = input.usd === undefined ? null : rateOf(input.usd);

            if (input.usd !== undefined && wei === null)
            {
                throw staffRefusal('staff-rate', 'A dollar has to be worth a positive amount of NURA, to a ten-thousandth.');
            }

            await db.transaction(async (tx) =>
            {
                const before = await setUsdRate(tx, wei, actor.id);

                await record(tx, actor, {
                    kind: 'rate',
                    reason: input.reason,
                    details: { ...(before === null ? {} : { from: before.toString() }), ...(wei === null ? {} : { to: wei.toString() }) }
                });
            });

            return wei === null ? {} : { usd: wei.toString() };
        },

        async putNotice(me, input)
        {
            const actor = await ableTo(me, 'notice');

            if (actor === null)
            {
                return null;
            }

            const standing = await notices.put(actor, input);

            live?.catalogueChanged();

            return standing;
        },

        async endNotice(me, input)
        {
            const actor = await ableTo(me, 'notice');

            if (actor === null)
            {
                return null;
            }

            const standing = await notices.end(actor, input.id, input.reason);

            live?.catalogueChanged();

            return standing;
        },

        async seasons(me)
        {
            return await ableTo(me, 'seasons') === null ? null : await seasons.read();
        },

        async startSeason(me, input)
        {
            const actor = await ableTo(me, 'seasons');

            return actor === null ? null : await seasons.start(actor, input);
        },

        async shop(me)
        {
            return await ableTo(me, 'shop') === null ? null : await shopAdmin.read();
        },

        async shopItem(me, id, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null || await shopAdmin.change(actor, id, input, input.reason) === null)
            {
                return null;
            }

            return await shopAdmin.read();
        },

        async shopFeature(me, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            await shopAdmin.feature(actor, input.collection, input.reason);

            return await shopAdmin.read();
        },

        async shopReprice(me, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            await shopAdmin.reprice(actor, input.percent, input.reason);

            return await shopAdmin.read();
        },

        async shopOrders(me, query)
        {
            return await ableTo(me, 'shop') === null ? null : { ...await shopAdmin.orders(query), ...(looksShop.configured ? { chainId: looksShop.chainId } : {}) };
        },

        async giveLook(me, handle, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            const target = await accounts.reachable(actor, handle);
            const given = await shopAdmin.give(actor, { id: target.id, handle: target.handle }, input.item, input.reason);

            if (given === null)
            {
                return null;
            }

            if (given)
            {
                live?.selfChanged(target.id, 'shop');
            }

            return await personOf(handle);
        },

        async takeLook(me, handle, item, input)
        {
            const actor = await ableTo(me, 'shop');

            if (actor === null)
            {
                return null;
            }

            const target = await accounts.reachable(actor, handle);
            const { taken, worn } = await shopAdmin.take(actor, { id: target.id, handle: target.handle }, item, input.reason);

            if (taken)
            {
                live?.selfChanged(target.id, 'shop');
            }

            if (worn.some((slot) => slot.startsWith('profile.')))
            {
                await courtesy('profile look', () => ringProfile(target.id));
            }

            return await personOf(handle);
        },

        async shopMoney(me)
        {
            const actor = await ableTo(me, 'money');

            return actor === null || actor.address === null ? null : await shopFunds.standing(actor.address);
        },

        async shopWithdraw(me, amount)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.withdraw(actor.address, amount);
        },

        async shopShare(me, bps)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.share(actor.address, bps);
        },

        async shopSeller(me, address)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.seller(actor.address, address);
        },

        async marketsMoney(me)
        {
            const actor = await ableTo(me, 'money');

            return actor === null || actor.address === null ? null : await marketsFunds.standing(actor.address);
        },

        async marketsOperator(me, address)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await marketsFunds.operator(actor.address, address);
        },

        async minters(me)
        {
            const actor = await ableTo(me, 'money');

            return actor === null ? null : await minterDesk.read(actor);
        },

        async minterGrant(me, contract, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await minterDesk.ask(actor, contract, true, input.reason);
        },

        async minterRevoke(me, contract, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await minterDesk.ask(actor, contract, false, input.reason);
        },

        async minterSent(me, change, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await minterDesk.sent(actor, change, input.hash);
        },

        async shopPause(me, paused)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.pause(actor.address, paused);
        },

        async shopRefund(me, order, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null || actor.address === null ? null : await shopFunds.refund(actor, actor.address, order, input.reason);
        },

        async invites(me)
        {
            return await ableTo(me, 'invites') === null ? null : await inviteAdmin.overview();
        },

        async system(me)
        {
            return await ableTo(me, 'system') === null ? null : await systemAdmin.view();
        },

        async systemPlayers(me, query)
        {
            return await ableTo(me, 'system') === null ? null : await systemAdmin.players(query.cursor);
        },

        async switchSystem(me, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await systemAdmin.switchTo(actor, input.on, input.reason);
        },

        async setSystemGames(me, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await systemAdmin.setGames(actor, input.games, input.reason);
        },

        async setSystemSettings(me, input)
        {
            const actor = await ableTo(me, 'wallet');

            return actor === null ? null : await systemAdmin.setSettings(actor, input, input.reason);
        },

        async retireSystemPlayer(me, handle, input)
        {
            const actor = await ableTo(me, 'system');

            return actor === null ? null : await systemAdmin.retire(actor, handle, input.reason);
        }
    };
}
