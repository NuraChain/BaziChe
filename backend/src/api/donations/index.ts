/** Donations: tips sent to players, and whether a player takes them. The module's public surface. */
import { Donation } from './entities/donation.entity.ts';
import { DonationsOff } from './entities/donations-off.entity.ts';

export * from './donations.contract.ts';
export { donationLineOf } from './donations.line.ts';
export { createDonatePort, type DonatePortDeps } from './donations.port.ts';
export { donationsRoutes } from './donations.routes.ts';
export {
    createDonationService,
    donateRefusal,
    type DonateSweep,
    type DonationHooks,
    mayReceive
} from './donations.service.ts';
export { Donation, DonationsOff };

/** The module's entities, for the data source. */
export const DONATIONS_ENTITIES = [Donation, DonationsOff];
