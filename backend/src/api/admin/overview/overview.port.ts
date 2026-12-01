import { poolOf } from '../../reconcile/reconcile.sample.ts';
import { may } from '../admin.roles.ts';
import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the overview, the reconciliation checks, and who is online. */
export function createAdminOverviewPort({ ableTo, accounts, vaults, reconciler, looksShop, ops, presence, db, vaultAdmin, shopFunds, desk, plays, onlineNow, stuckNow }: AdminKit): Pick<AdminPort, 'overview' | 'checks' | 'closeCheck' | 'live'>
{
    return {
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
        }
    };
}
