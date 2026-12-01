/**
 * What the donations module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    donation,
    donationInput,
    donationPaying,
    donationPlayers,
    donationPlayersQuery,
    donations,
    donationsAccepting,
    donationsAcceptInput,
    donationSentInput,
    donationsQuery,
    donationsState
} from './donations.schema.ts';
export {
    type DonatePort,
    type DonationPaying,
    type DonationPlayers,
    type Donations,
    type DonationsState,
    type DonationView
} from './donations.types.ts';
export {
    DONATE_MAY,
    type DonateMay,
    DONATION_STATES,
    type DonationState,
    LEAST_NURA,
    MOST_NURA,
    PRESETS_NURA
} from './donations.policy.ts';
export { DONATE_REFUSALS, type DonateRefusal, isDonateRefusal } from './donations.refusals.ts';
export { donationsRoutes } from './donations.routes.ts';
