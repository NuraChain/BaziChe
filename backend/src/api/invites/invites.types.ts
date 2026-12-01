import type { Infer } from '@azerothjs/schema';
import { inviteSummary, inviteCard, invitedPeople, inviteBoard, inviteListed, inviteEarnings } from './invites.schema.ts';

export type InviteSummary = Infer<typeof inviteSummary>;

export type InviteCard = Infer<typeof inviteCard>;

export type InvitedPeople = Infer<typeof invitedPeople>;

export type InviteBoard = Infer<typeof inviteBoard>;

export type InviteListed = Infer<typeof inviteListed>;

export type InviteEarnings = Infer<typeof inviteEarnings>;

/** A person's invite code, what came of it, and the page a link with it opens. */
export interface InvitePort
{
    /** The reader's live code with the link that carries it, made the first time it is asked for, and what came of their links. */
    summary(me: string): Promise<InviteSummary>;

    /** A new code in place of the reader's live one, at most once a day (`invite-code-soon`): links already shared stop bringing anybody in. */
    renew(me: string): Promise<InviteSummary>;

    /** The people the reader invited, newest first, twenty a page; a suspended account left out. */
    people(me: string, cursor: string | null): Promise<InvitedPeople>;

    /** The top inviters, all time, and the reader's own place when they are on it. */
    board(me: string): Promise<InviteBoard>;

    /** Whether the reader is shown among the top inviters. */
    listed(me: string): Promise<InviteListed>;

    /** Shows the reader among the top inviters, or takes them off. */
    list(me: string, on: boolean): Promise<InviteListed>;

    /** What the reader's invites have earned them at tables played for NURA, read from the vault: `chain-unreachable` when it cannot be. */
    earnings(me: string): Promise<InviteEarnings>;

    /** Who a link invites to, as their public profile shows them; a link that no longer works is `invite-missing`. */
    card(code: string): Promise<InviteCard>;

    /** A device that opened a link, counted once a day and never for the code's own owner. */
    visit(code: string, visitor: string, viewer: string | null): Promise<void>;
}
