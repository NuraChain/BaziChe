/** Invites: invite codes, who came through them, and what inviting earns. The module's public surface. */
import { EstablishedPlayer } from './entities/established-player.entity.ts';
import { InviteBoardOff } from './entities/invite-board-off.entity.ts';
import { InviteCode } from './entities/invite-code.entity.ts';
import { InviteVisit } from './entities/invite-visit.entity.ts';
import { Referral } from './entities/referral.entity.ts';

export * from './invites.contract.ts';
export { inviterWalletOf } from './invites.inviter.ts';
export { createInvitePort, type InvitePortDeps } from './invites.port.ts';
export { invitesRoutes } from './invites.routes.ts';
export { createInviteService, inviteRefusal, noInvite } from './invites.service.ts';
export { EstablishedPlayer, InviteBoardOff, InviteCode, InviteVisit, Referral };

/** The module's entities, for the data source. */
export const INVITES_ENTITIES = [EstablishedPlayer, InviteBoardOff, InviteCode, InviteVisit, Referral];
