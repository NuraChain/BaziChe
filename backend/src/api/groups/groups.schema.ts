import { array, boolean, enumOf, number, literal, object, record } from '@azerothjs/schema';
import { FIRST_MEMBERS_MOST, GROUP_EVENTS, GROUP_REPORT_STATES, GROUP_RIGHTS, GROUP_ROLES } from './groups.roles.ts';
import { string } from '../../core/lib/wire.ts';
import { personSummary, reportCategory } from '../friends/friends.contract.ts';

export const groupRole = enumOf(GROUP_ROLES);

/**
 * Who can find a group.
 *
 * Two levels, not three. `tables` carries `friends` as well and no query has ever read it - it is
 * stored on every row and consulted by nothing, which makes it a setting that lies to whoever picks
 * it. A level arrives here when a WHERE clause needs it.
 */
export const groupPrivacy = enumOf(['private', 'public']);

export const groupRight = enumOf(GROUP_RIGHTS);

/** What the members of a group may do, as its owner set it. */
export const groupSwitches = object({
    send: boolean(),
    media: boolean(),
    add: boolean(),
    pin: boolean(),
    info: boolean(),
    call: boolean(),
    joinCall: boolean(),
    speak: boolean()
});

/** A mute in force, with its end when it ends by itself. */
export const groupMuted = object({ until: string().optional() });

/**
 * A group, as everything that renders one needs it.
 *
 * `id` is the SLUG. Groups follow people here: the wire names a group by the thing the url
 * carries and a person can type, and the server keys on uuid internally. One identifier at the
 * edge means a link, a route parameter and an api call are all the same string.
 *
 * `members` omits anyone this viewer has blocked, which is why `memberCount` is separate: the
 * list is who you can see, the count is how many are actually in the room.
 */
export const groupSummary = object({
    id: string(),
    slug: string(),
    name: string(),
    blurb: string(),
    crest: string(),
    hue: number(),
    game: string().optional(),
    privacy: groupPrivacy,

    /** The address of its picture; absent where the crest stands in. */
    photo: string().optional(),

    switches: groupSwitches,

    /** Whether joining it is a request somebody answers. */
    approval: boolean(),

    /** The owner's handle. */
    owner: string(),

    /** Absent when this viewer is only looking. */
    role: groupRole.optional(),

    /** The rights this viewer holds, as an admin. */
    rights: array(groupRight).optional(),

    /** A mute in force on this viewer. */
    muted: groupMuted.optional(),

    /** That this viewer waits for an answer to a request to join. */
    requested: literal(true).optional(),

    /** How many wait for an answer, to whoever may give one. */
    requests: number().optional(),

    /** How many reports about a line in its room wait for this viewer, to whoever may work them. */
    reports: number().optional(),

    /** Up to six members, the staff first: who the card and the head draw. Never every member: the list is paged. */
    faces: array(string()),

    memberCount: number(),

    /** Absent for a group this viewer is not in - a non-member has no thread to open. */
    conversationId: string().optional(),

    createdAt: string()
});

export const groupList = object({ groups: array(groupSummary) });

export const groupCreateInput = object({
    name: string({ trim: true, nonempty: true, max: 60 }),
    blurb: string({ trim: true, max: 240 }),
    crest: string({ max: 24 }),
    hue: number({ int: true, min: 0, max: 359 }),
    privacy: groupPrivacy,

    /** Empty means the group is about the people rather than about one game. */
    game: string({ max: 24 }),

    /** A picture uploaded here, by its address. */
    photo: string({ max: 300 }).optional(),

    /** The first members, by handle, besides whoever makes it. */
    members: array(string({ max: 32 }), { max: FIRST_MEMBERS_MOST }).optional(),

    switches: groupSwitches.optional(),
    approval: boolean().optional()
});

/**
 * The whole editable surface, every time.
 *
 * A form that submits all of itself needs no tri-state for "leave this alone" versus "clear it",
 * which is the ambiguity a partial patch would have to encode somewhere. The slug is absent on
 * purpose: it is claimed once, and a url that moves when somebody edits a name is a url that
 * breaks every link anyone shared.
 */
export const groupEditInput = object({
    name: string({ trim: true, nonempty: true, max: 60 }),
    blurb: string({ trim: true, max: 240 }),
    crest: string({ max: 24 }),
    game: string({ max: 24 }),

    /*
     * Editable, unlike a table's - and the table is not the precedent it looks like, because a table
     * has no edit route at all. The alternative is worse than the feature: a group that wants to
     * close its doors would have to be deleted and remade, taking its thread and its history with it.
     */
    privacy: groupPrivacy,

    /** A picture uploaded here, by its address; empty takes it away, absent leaves it. */
    photo: string({ max: 300 }).optional()
});

/** What the members may do, and whether joining is a request: the owner's to set. */
export const groupSwitchesInput = object({ switches: groupSwitches, approval: boolean() });

/** A member given a role below the owner's, with an admin's rights. */
export const groupRoleInput = object({
    id: string({ min: 1, max: 32 }),
    role: enumOf(['admin', 'moderator', 'member']),
    rights: array(groupRight, { max: GROUP_RIGHTS.length }).optional()
});

/** A member muted for some hours, or until somebody lifts it. */
export const groupMuteInput = object({
    id: string({ min: 1, max: 32 }),
    hours: number({ int: true }).optional()
});

export const groupMember = object({
    person: personSummary,
    role: groupRole,
    rights: array(groupRight).optional(),
    joinedAt: string(),

    /** To the staff alone: a mute in force. */
    muted: groupMuted.optional()
});

export const groupMembersQuery = object({
    q: string({ max: 64 }).optional(),
    cursor: string({ max: 80 }).optional()
});

export const groupMembers = object({ members: array(groupMember), cursor: string().optional(), count: number() });

export const groupLogRow = object({
    id: string(),
    at: string(),
    kind: enumOf(GROUP_EVENTS),
    actor: string().optional(),
    actorRole: groupRole.optional(),
    person: string().optional(),
    details: record(string())
});

export const groupLog = object({ rows: array(groupLogRow), cursor: string().optional() });

export const groupBanned = object({ people: array(object({ person: personSummary, at: string() })) });

/** The reader's friends a group could take in: not in it, not kept out of it. */
export const groupAddable = object({ people: array(personSummary) });

/** A link made to bring people into a group: an end in hours and a limit of uses, each from a short list, and whether it asks first. */
export const groupLinkInput = object({
    hours: number({ int: true }).optional(),
    uses: number({ int: true }).optional(),
    approval: boolean()
});

export const groupLink = object({
    id: string(),

    /** The whole address to share, this server's own. */
    link: string(),
    by: string().optional(),
    at: string(),
    ends: string().optional(),
    most: number().optional(),
    uses: number(),
    approval: boolean(),
    revoked: string().optional(),

    /** Whether it still brings anybody in. */
    live: boolean()
});

export const groupLinks = object({ links: array(groupLink) });

/** What a link opens onto: the group as its holder may see it, and what they can do. */
export const groupLinkFace = object({
    group: groupSummary,
    can: enumOf(['member', 'join', 'request', 'requested', 'banned'])
});

export const groupRequests = object({ requests: array(object({ person: personSummary, at: string(), byLink: boolean() })) });

export const groupAnswerInput = object({ id: string({ min: 1, max: 32 }), approve: boolean() });

/** A line as a group's staff are shown it in a report: its words, or what a voice message or a file is, never what opens it (MS-D45). */
export const groupReportSaid = object({
    text: string().optional(),

    /** A voice message's length, in milliseconds. */
    voice: number().optional(),
    file: object({ name: string(), as: enumOf(['photo', 'video', 'file']) }).optional()
});

/** A report about a line in a group's room, as its staff are shown it: never who filed it (MS-D42). */
export const groupReport = object({
    id: string(),
    person: personSummary,
    category: reportCategory,
    at: string(),
    state: enumOf(GROUP_REPORT_STATES),
    said: groupReportSaid,

    /** The line, while it is still in the room, so the staff can take it away from where they read it. */
    line: string().optional(),

    /** Who closed it and when, once it is closed. */
    closedBy: string().optional(),
    closedAt: string().optional()
});

export const groupReports = object({ reports: array(groupReport), cursor: string().optional() });

export const groupReportsQuery = object({
    list: enumOf(['open', 'closed', 'all']).optional(),
    cursor: string({ max: 80 }).optional()
});

export const groupReportCloseInput = object({ outcome: enumOf(['dismissed', 'actioned']) });
