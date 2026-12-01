import { union, object, literal, boolean, enumOf, array } from '@azerothjs/schema';
import { string, walletCall } from '../../core/lib/wire.ts';
import { DONATE_MAY, DONATION_STATES } from './donations.policy.ts';

/** Whether donations are open here, and for the reader: whether they take them, whether they may give, and the amounts, in wei. */
export const donationsState = union([
    object({ open: literal(false) }),
    object({
        open: literal(true),
        accepting: boolean(),
        may: enumOf(DONATE_MAY),
        presets: array(string()),
        least: string(),
        most: string()
    })
]);

/** One gift, as its giver or its receiver reads it: `to` for a gift of theirs, `from` for one to them. */
export const donation = object({
    id: string(),
    to: string().optional(),
    from: string().optional(),
    amount: string(),
    state: enumOf(DONATION_STATES),
    game: string(),
    deadline: string(),
    hash: string().optional(),

    /** The chain's word for a gift it refused, or for what it holds in the gift's place. */
    failure: string().optional(),
    at: string(),
    confirmedAt: string().optional()
});

/** A gift, and the call the reader's wallet sends to make it. */
export const donationPaying = object({ donation, call: walletCall });

export const donationInput = object({
    match: string({ max: 64 }),
    to: string({ max: 64 }),

    /** Wei. */
    amount: string({ pattern: /^[0-9]{1,40}$/ })
});

export const donationSentInput = object({ hash: string({ pattern: /^0x[0-9a-fA-F]{64}$/ }) });

export const donations = object({ donations: array(donation), cursor: string().optional() });

export const donationsQuery = object({ side: enumOf(['given', 'received']), cursor: string({ max: 80 }).optional() });

/** The players of a game the reader watches, and whether the reader may give to each. */
export const donationPlayers = object({ players: array(object({ who: string(), may: boolean() })) });

export const donationPlayersQuery = object({ match: string({ max: 64 }) });

export const donationsAccepting = object({ accepting: boolean() });

export const donationsAcceptInput = object({ on: boolean() });
