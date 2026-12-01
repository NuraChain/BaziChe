import type { Infer } from '@azerothjs/schema';
import type { groupRole, groupPrivacy, groupSwitches, groupSummary, groupMembers, groupLog, groupLinks, groupLinkFace, groupRequests, groupReport, groupReports } from './groups.schema.ts';
import type { PersonSummary } from '../friends/friends.contract.ts';

export type GroupRole = Infer<typeof groupRole>;

export type GroupPrivacy = Infer<typeof groupPrivacy>;

export type GroupSwitchesWire = Infer<typeof groupSwitches>;

export type GroupSummary = Infer<typeof groupSummary>;

export type GroupMembers = Infer<typeof groupMembers>;

export type GroupLog = Infer<typeof groupLog>;

export type GroupLinks = Infer<typeof groupLinks>;

export type GroupLinkFace = Infer<typeof groupLinkFace>;

export type GroupRequests = Infer<typeof groupRequests>;

export type GroupReport = Infer<typeof groupReport>;

export type GroupReports = Infer<typeof groupReports>;

/**
 * Every group route names its group by SLUG and its people by HANDLE, because that is what the
 * url carries and what the browser keys by. The uuids stay behind `core/compose.ts`.
 *
 * Every write answers with the group as it now stands, so a caller never has to guess what the
 * server did with what it sent.
 */
export interface GroupPort
{
    mine(me: string): Promise<GroupSummary[]>;
    discover(me: string, limit: number): Promise<GroupSummary[]>;

    /** One group, as this viewer may see it. Null when there is no such slug. */
    view(me: string, slug: string): Promise<GroupSummary | null>;

    create(me: string, input: {
        name: string;
        blurb: string;
        crest: string;
        hue: number;
        game: string;
        privacy: GroupPrivacy;
        photo?: string;
        members?: string[];
        switches?: GroupSwitchesWire;
        approval?: boolean;
    }): Promise<GroupSummary>;
    edit(me: string, slug: string, input: { name: string; blurb: string; crest: string; game: string; privacy: GroupPrivacy; photo?: string }): Promise<GroupSummary>;

    /** What the members may do, and whether joining is a request. The owner's alone. */
    permissions(me: string, slug: string, input: { switches: GroupSwitchesWire; approval: boolean }): Promise<GroupSummary>;

    /** A role below the owner's, and an admin's rights. */
    role(me: string, slug: string, input: { id: string; role: 'admin' | 'moderator' | 'member'; rights?: string[] }): Promise<GroupSummary>;

    ban(me: string, slug: string, handle: string): Promise<GroupSummary>;
    unban(me: string, slug: string, handle: string): Promise<GroupSummary>;
    mute(me: string, slug: string, input: { id: string; hours?: number }): Promise<GroupSummary>;
    unmute(me: string, slug: string, handle: string): Promise<GroupSummary>;

    /** The members a page at a time, the staff first, narrowed by a name or a handle. */
    members(me: string, slug: string, asked: string | undefined, cursor: string | undefined): Promise<GroupMembers>;

    /** The group's log, for its staff; null for anybody else, answered as a page that is not there. */
    log(me: string, slug: string, cursor: string | undefined): Promise<GroupLog | null>;

    /** Who is kept out, for whoever may lift a ban; null for anybody else. */
    banned(me: string, slug: string): Promise<{ people: { person: PersonSummary; at: string }[] } | null>;

    /** The reader's friends who could be added, for whoever may add somebody; null for anybody else. */
    addable(me: string, slug: string): Promise<{ people: PersonSummary[] } | null>;

    /** The group's links, for whoever may make them; null for anybody else. */
    links(me: string, slug: string): Promise<GroupLinks | null>;
    makeLink(me: string, slug: string, input: { hours?: number; uses?: number; approval: boolean }): Promise<GroupLinks>;
    revokeLink(me: string, slug: string, id: string): Promise<GroupLinks>;

    /** What a link opens onto; a link that no longer works is refused in one way whatever ended it. */
    byLink(me: string, token: string): Promise<GroupLinkFace>;
    joinByLink(me: string, token: string): Promise<GroupLinkFace>;

    /** Takes back one's own request through the link it was asked by, which is how a private group's asker reaches it. */
    withdrawByLink(me: string, token: string): Promise<GroupLinkFace>;

    /** Who waits to be let in, for whoever may answer; null for anybody else. */
    requests(me: string, slug: string): Promise<GroupRequests | null>;
    answer(me: string, slug: string, input: { id: string; approve: boolean }): Promise<GroupSummary>;
    withdraw(me: string, slug: string): Promise<GroupSummary>;

    /** The reports about lines in its room the reader may work, newest first; null for anybody else. */
    reports(me: string, slug: string, query: { list?: 'open' | 'closed' | 'all'; cursor?: string }): Promise<GroupReports | null>;

    /** Closes one as nothing to do or dealt with; one already closed stays as it was. Null where the reader may not read it. */
    closeReport(me: string, slug: string, id: string, outcome: 'dismissed' | 'actioned'): Promise<GroupReport | null>;

    join(me: string, slug: string): Promise<GroupSummary>;

    /** Returns null when the group went with them: the last member out takes it. */
    leave(me: string, slug: string): Promise<null>;

    add(me: string, slug: string, handle: string): Promise<GroupSummary>;
    remove(me: string, slug: string, handle: string): Promise<GroupSummary>;
    transfer(me: string, slug: string, handle: string): Promise<GroupSummary>;
}
