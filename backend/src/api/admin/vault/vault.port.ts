import { rateOf, setUsdRate, usdRate } from '../../vault/vault.rate.ts';
import { record, staffRefusal } from '../staff/staff.service.ts';
import type { AdminPort } from '../admin.types.ts';
import type { AdminKit } from '../admin.port.ts';

/** The admin port's part for the vault's fees, shares, referee, ceilings and pause, and the stake rate. */
export function createAdminVaultPort({ ableTo, db, vaultAdmin }: AdminKit): Pick<AdminPort, 'vault' | 'fee' | 'share' | 'gameFee' | 'referee' | 'ceiling' | 'fees' | 'pause' | 'stakeRate' | 'setStakeRate'>
{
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
        }
    };
}
