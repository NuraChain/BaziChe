import type { DataSource } from 'typeorm';

import { createDonationService, donationLineOf } from '../../api/donations/index.ts';
import { PAID_GAMES } from '../../api/games/games.contract.ts';
import { createMarketService } from '../../api/markets/index.ts';
import { ENGINES } from '../../api/matches/index.ts';
import { createNftService } from '../../api/nfts/index.ts';
import type { Auditor, CheckFamily, Holder } from '../../api/reconcile/reconcile.contract.ts';
import { createReconciler, createSampler } from '../../api/reconcile/index.ts';
import { createOrderService } from '../../api/shop/index.ts';
import { createStakeService } from '../../api/vault/index.ts';
import { createMarketsChain, type MarketsChain } from '../chain/markets.ts';
import { createNftChain, type NftChain } from '../chain/minting.ts';
import type { Books } from '../chain/rpc.ts';
import { createShopChain, type ShopChain } from '../chain/shop.ts';
import { createTipsChain, type TipsChain } from '../chain/tips.ts';
import { createVault, type Vault } from '../chain/vault.ts';
import type { ServerConfig } from '../env.ts';
import type { Note } from '../logger.ts';
import type { PresenceReader, WriteListener } from '../realtime/live.ts';
import type { Bells } from './bells.ts';
import type { Games } from './games.ts';
import type { DomainServices } from './services.ts';

/** The chain clients a caller may hand in instead of the ones built from the config: a spec's fakes. */
export interface Chains
{
    vault?: Vault;
    shopChain?: ShopChain;
    tipsChain?: TipsChain;
    marketsChain?: MarketsChain;
    nftChain?: NftChain;
}

export interface MoneyDeps
{
    db: DataSource;
    config: ServerConfig;
    live?: WriteListener;
    presence?: PresenceReader;
    note?: Note;
    chains: Chains;
    services: DomainServices;
    bells: Bells;
    games: Games;
}

/**
 * What touches NuraChain: the vault's stakes, the looks shop's orders, donations, the forecast
 * markets and the NFT mirror, each over its chain client, and the reconciler and sampler that watch
 * the books of whichever of them is configured.
 */
export function createMoney({ db, config, live, presence, note, chains, services, bells, games }: MoneyDeps)
{
    const { chat, table, match, owners } = services;
    const { courtesy, tell, ringProfile } = bells;
    const { pushMatch, nudgeTurn } = games;

    const vaults = chains.vault ?? createVault({
        rpcUrl: config.rpcUrl,
        chainId: config.chainId,
        vault: config.vaultAddress,
        refereeKey: config.refereeKey,
        games: PAID_GAMES
    });

    const looksShop = chains.shopChain ?? createShopChain({
        rpcUrl: config.rpcUrl,
        chainId: config.chainId,
        shop: config.shopAddress,
        sellerKey: config.refereeKey
    });

    const orders = createOrderService(db, looksShop, {
        changed: (userIds) => userIds.forEach((userId) => live?.selfChanged(userId, 'shop')),
        gifted: (gift) => courtesy('gift notice', () => tell({
            userId: gift.recipient,
            kind: 'gift',
            actorId: gift.buyer,
            ref: { item: gift.item },
            dedupeKey: `gift:${ gift.order }`
        })),
        unworn: (userId) => courtesy('profile look', () => ringProfile(userId))
    }, owners);

    const stakes = createStakeService(db, vaults, {
        begin: (escrowId) => match.begin(escrowId),

        async began(matchId)
        {
            const load = await match.peek(matchId);

            if (load === null)
            {
                return;
            }

            await courtesy('game push', () => pushMatch(matchId, load.match.rev - 1));
            await courtesy('turn notice', () => nudgeTurn(load, null));
        },

        changed: (tableId, players) => courtesy('table ring', async () =>
        {
            live?.tableChanged(tableId, await table.peopleAt(tableId));

            for (const player of players)
            {
                live?.selfChanged(player, 'vault');
            }
        })
    });

    const tipping = chains.tipsChain ?? createTipsChain({ rpcUrl: config.rpcUrl, chainId: config.chainId, tips: config.tipsAddress });

    const minting = chains.nftChain ?? createNftChain({
        rpcUrl: config.rpcUrl,
        chainId: config.chainId,
        minterKey: config.minterKey,
        looks: config.looksAddress,
        achievements: config.achievementsAddress
    });

    /** Owned looks and legendary achievements mirrored as soulbound tokens on NuraChain. */
    const mirror = createNftService(db, minting);

    /** A confirmed gift's line in its game's table chat: after the gift, which it can never undo. */
    const giftLine = async (donationId: string) =>
    {
        const said = await donationLineOf(db, donationId);

        if (said === null)
        {
            return;
        }

        await chat.post(said.conversationId, 'system', { key: 'chat.line.donation', params: said.params }, null);
        live?.chatChanged(said.conversationId);
    };

    const donations = createDonationService(db, tipping, (me) => stakes.standingOf(me), (tableId, userIds) => table.mayWatch(tableId, userIds), {
        changed: (userIds) => userIds.forEach((userId) => live?.selfChanged(userId, 'donations')),

        async confirmed(gift)
        {
            await courtesy('donation notice', () => tell({
                userId: gift.receiver,
                kind: 'donation',
                actorId: gift.giver,
                ref: { amount: gift.amount },
                dedupeKey: `donation:${ gift.id }`
            }));
            await courtesy('donation line', () => giftLine(gift.id));
        }
    });

    const forecasts = chains.marketsChain ?? createMarketsChain({ rpcUrl: config.rpcUrl, chainId: config.chainId, markets: config.marketsAddress, operatorKey: config.refereeKey });

    const markets = createMarketService(
        db,
        forecasts,
        ENGINES,
        (me) => stakes.standingOf(me),
        (tableId, userIds) => table.mayWatch(tableId, userIds),
        {
            changed(tableId, userIds)
            {
                for (const userId of new Set([...(tableId === null ? [] : presence?.looking?.(tableId) ?? []), ...userIds]))
                {
                    live?.selfChanged(userId, 'markets');
                }
            }
        }
    );

    const auditors = new Map<Exclude<CheckFamily, 'contract'>, Auditor>();
    const holders = new Map<Holder, () => Promise<Books>>();

    if (vaults.configured)
    {
        auditors.set('escrow', (ask) => stakes.audit(ask));
        holders.set('vault', () => vaults.books());
    }

    if (looksShop.configured)
    {
        auditors.set('order', (ask) => orders.audit(ask));
        holders.set('shop', () => looksShop.books());
    }

    if (tipping.configured)
    {
        auditors.set('donation', (ask) => donations.audit(ask));
    }

    if (forecasts.configured)
    {
        auditors.set('market', (ask) => markets.auditMarkets(ask));
        auditors.set('position', (ask) => markets.auditPositions(ask));
        holders.set('markets', () => forecasts.books());
    }

    const reconciler = createReconciler(db, auditors, holders, { said: (event, fields) => note?.(event, fields, 'warn') });

    const sampleWork = createSampler(db, {
        vault: vaults.configured,
        shop: looksShop.configured,
        gifts: tipping.configured,
        markets: forecasts.configured,
        checks: reconciler.watching.length > 0
    });

    return { vaults, looksShop, orders, stakes, minting, mirror, donations, forecasts, markets, reconciler, sampleWork };
}
