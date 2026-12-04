import type { Infer } from '@azerothjs/schema';
import type { relation, muteSubject, personSummary, socialGraph, personView, friendRequest, privacy } from './friends.schema.ts';
import type { PublicPerson } from '../profile/profile.contract.ts';

export type Relation = Infer<typeof relation>;

export type MuteSubject = Infer<typeof muteSubject>;

export type PersonSummary = Infer<typeof personSummary>;

export type FriendRequest = Infer<typeof friendRequest>;

export type SocialGraph = Infer<typeof socialGraph>;

export type PersonView = Infer<typeof personView>;

export type Privacy = Infer<typeof privacy>;

export interface SocialPort
{
    /** Every relationship this account holds. One call, because the shell needs all of it. */
    graph(me: string): Promise<SocialGraph>;

    directory(me: string, limit: number): Promise<PersonSummary[]>;
    search(me: string, asked: string, limit: number): Promise<PersonSummary[]>;
    names(handles: readonly string[]): Promise<PersonSummary[]>;

    /** A profile for somebody signed out, or null for a handle nobody holds, a suspended account or a minor. */
    shown(handle: string): Promise<PublicPerson | null>;
    suggestions(me: string, limit: number): Promise<{ person: PersonSummary; mutual: number }[]>;

    /** A profile as this viewer may see it, including whether they may write to it. */
    view(me: string, handle: string): Promise<PersonView | null>;

    sendRequest(me: string, otherId: string): Promise<{ outcome: 'sent' | 'accepted' }>;
    answerRequest(me: string, requestId: string, outcome: 'accepted' | 'declined'): Promise<void>;
    withdrawRequest(me: string, otherId: string): Promise<void>;
    removeFriend(me: string, otherId: string): Promise<void>;

    block(me: string, otherId: string): Promise<void>;
    unblock(me: string, otherId: string): Promise<void>;

    setMute(me: string, kind: MuteSubject, subjectId: string, muted: boolean): Promise<void>;

    /**
     * Files a report, optionally disclosing ONE message.
     *
     * The disclosure is verified before it is written: the server recomputes the commitment from the
     * words and the key, and its own MAC over the context it stored. A fabricated message fails
     * both, which is the only reason an excerpt from a conversation this server cannot read is
     * worth anything to moderation.
     */
    report(me: string, handle: string, category: string, disclosure?: {
        conversationId?: string;
        messageId?: string;
        text?: string;
        frankingKey?: string;
        group?: true;
        details?: string;
    }): Promise<string>;
    reports(me: string): Promise<{ id: string; against: string; category: string; status: string; at: string }[]>;

    privacy(me: string): Promise<Privacy>;
    setPrivacy(me: string, wanted: { allowStrangerMessages: boolean; showOnline: boolean }): Promise<Privacy>;
}
