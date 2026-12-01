import { getAddress } from 'viem';
import type { Vault } from '../../core/chain/vault.ts';
import type { ServerConfig } from '../../core/env.ts';
import type { createIdentityService } from '../auth/auth.service.ts';
import type { createSocialService } from '../friends/friends.service.ts';
import { worn } from '../shop/shop.looks.ts';
import { noInvite, type createInviteService } from './invites.service.ts';
import type { InvitePort } from './invites.types.ts';

/** What createInvitePort is given by the composition root. */
export interface InvitePortDeps
{
    invites: ReturnType<typeof createInviteService>;
    vaults: Vault;
    identity: ReturnType<typeof createIdentityService>;
    social: ReturnType<typeof createSocialService>;
    config: ServerConfig;
}

/** Invites: invite codes, who came through them, and what inviting earns: the port the routes call. */
export function createInvitePort({ invites, vaults, identity, social, config }: InvitePortDeps): InvitePort
{
    /** A code with the link that carries it, on the origin the browser is served from. */
    const linked = <T extends { code: string }>(view: T) => ({ ...view, link: `${ config.origin }/join/${ view.code }` });

    return {
        summary: async (me) => linked(await invites.summary(me)),

        renew: async (me) => linked(await invites.renew(me)),

        people: (me, cursor) => invites.people(me, cursor),

        board: (me) => invites.board(me),

        listed: (me) => invites.listed(me),

        list: (me, on) => invites.list(me, on),

        async earnings(me)
        {
            const row = vaults.configured ? await identity.profileFor(me) : null;

            if (row === null || row.address === null)
            {
                return { tables: false as const };
            }

            const [earned, share, terms] = await Promise.all([vaults.earned(getAddress(row.address)), vaults.share(), vaults.terms()]);

            return { tables: true as const, share, fee: terms.fee, earned: earned.toString() };
        },

        /** A link's page shows its inviter only where their public profile would, so a minor's link works with no face. */
        async card(code)
        {
            const owner = await invites.ownerOf(code);
            const person = owner === null ? null : await social.person(owner.userId);

            if (person === null)
            {
                throw noInvite();
            }

            return person.is_minor ? {} : {
                inviter: {
                    handle: person.handle,
                    displayName: person.display_name,
                    ...(person.avatar === null ? {} : { avatar: person.avatar }),
                    hue: person.hue,
                    ...worn('deco', person.deco)
                }
            };
        },

        visit: (code, visitor, viewer) => invites.visit(code, visitor, viewer)
    };
}
