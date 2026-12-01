import type { Infer } from '@azerothjs/schema';
import { donationsState, donation, donationPaying, donations, donationPlayers } from './donations.schema.ts';

export type DonationsState = Infer<typeof donationsState>;

export type DonationView = Infer<typeof donation>;

export type DonationPaying = Infer<typeof donationPaying>;

export type Donations = Infer<typeof donations>;

export type DonationPlayers = Infer<typeof donationPlayers>;

/** Somebody watching a game giving NURA to a player of it. */
export interface DonatePort
{
    /** Whether donations are open here, whether the reader takes them, whether they may give, and the amounts. */
    state(me: string): Promise<DonationsState>;

    /** Whether the reader takes donations from now on. */
    accept(me: string, on: boolean): Promise<{ accepting: boolean }>;

    /** The players of a game the reader watches, and whether the reader may give to each; a game they cannot watch has none. */
    players(me: string, matchId: string): Promise<DonationPlayers>;

    /** A gift for a player of that game, and the call the reader's wallet sends to make it. */
    prepare(me: string, input: { match: string; to: string; amount: string }): Promise<DonationPaying>;

    /** One of the reader's gifts; anything else is `donate-missing`. */
    one(me: string, id: string): Promise<DonationView>;

    /** The transaction the reader's wallet sent for a gift. */
    sent(me: string, id: string, hash: string): Promise<DonationView>;

    /** What the reader gave, or was given, newest first, fifty a page. */
    history(me: string, side: 'given' | 'received', cursor: string | null): Promise<Donations>;
}
