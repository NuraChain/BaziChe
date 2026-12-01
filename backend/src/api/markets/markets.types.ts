import type { Infer } from '@azerothjs/schema';
import { marketsState, marketChoice, marketPosition, marketView, marketLook, marketPaying, marketPositions } from './markets.schema.ts';
import type { WalletCall } from '../../core/lib/wire.ts';

export type MarketsState = Infer<typeof marketsState>;

export type MarketChoice = Infer<typeof marketChoice>;

export type MarketPositionView = Infer<typeof marketPosition>;

export type MarketView = Infer<typeof marketView>;

export type MarketLook = Infer<typeof marketLook>;

export type MarketPaying = Infer<typeof marketPaying>;

export type MarketPositions = Infer<typeof marketPositions>;

/** People watching a game backing one of its outcomes with NURA, in a pool the winners share. */
export interface MarketPort
{
    /** Whether markets are open here, whether the reader may take a position, and the limits. */
    state(me: string): Promise<MarketsState>;

    /** That the reader read what a market is; answers the state as it now is. */
    disclose(me: string): Promise<MarketsState>;

    /** The market on a game the reader may watch: its outcomes, the stakes held on each, and the reader's own. */
    view(me: string, matchId: string): Promise<MarketLook>;

    /** A position on one outcome, and the call the reader's wallet sends to place it. */
    place(me: string, marketId: string, input: { outcome: number; amount: string }): Promise<MarketPaying>;

    /** One of the reader's positions; anything else is `market-missing`. */
    one(me: string, id: string): Promise<MarketPositionView>;

    /** The transaction the reader's wallet sent for a position. */
    sent(me: string, id: string, hash: string): Promise<MarketPositionView>;

    /** The reader's positions, newest first, fifty a page. */
    positions(me: string, cursor: string | null): Promise<MarketPositions>;

    /** The claim of the positions named that the contract would pay now, for the reader's wallet to send. */
    claim(me: string, ids: readonly string[]): Promise<WalletCall>;

    /** The claim the reader's wallet sent; what it paid is read off its receipt. */
    claimSent(me: string, hash: string, ids: readonly string[]): Promise<MarketPositions>;
}
