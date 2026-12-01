import type { DataSource, ObjectLiteral, SelectQueryBuilder } from 'typeorm';

import { User } from '../../auth/entities/user.entity.ts';
import { InviteVisit } from '../../invites/entities/invite-visit.entity.ts';
import { Referral } from '../../invites/entities/referral.entity.ts';
import type { AdminInvites, AdminPersonInvites } from '../admin.types.ts';
import type { InviteFlag } from '../../invites/invites.policy.ts';
import { face } from '../reports/reports.service.ts';
import { INVITE_DAYS, INVITE_TOP, type GrantedRole } from '../admin.roles.ts';

/** Today by UTC, as a visit is kept by its day. */
const TODAY = `(now() at time zone 'utc')::date`;

/** The days each window of the overview begins on: today, the last seven days, and all. */
const DAYS = { today: TODAY, week: `(${ TODAY } - 6)`, all: null };

const begun = (day: string) => `(${ day }::timestamp at time zone 'utc')`;

/** The moment each window begins, for a column that keeps a time. */
const MOMENTS = { today: begun(TODAY), week: begun(DAYS.week), all: null };

type Windowed = Record<string, number>;

interface Faced
{
    p_handle: string;
    p_name: string;
    p_hue: number;
    p_avatar: string | null;
    p_staff: GrantedRole | null;
    p_owner: boolean;
}

/** Who invited somebody, read beside their invite: nobody's face where the inviter's account is gone. */
interface ByRow
{
    code: string | null;
    created_at: Date;
    counted_at: Date | null;
    flags: InviteFlag[] | null;
    p_handle: string | null;
    p_name: string | null;
    p_hue: number | null;
    p_avatar: string | null;
    p_staff: GrantedRole | null;
    p_owner: boolean;
}

interface TopRow extends Faced
{
    joined: number;
    played: number;
    flagged: number;
}

/** The face of the person `alias` names, and their role on the staff: the owner by the wallets the server shows. */
const faced = <T extends ObjectLiteral>(query: SelectQueryBuilder<T>, alias: string) => query
    .addSelect(`${ alias }.handle`, `${ alias }_handle`)
    .addSelect(`${ alias }.display_name`, `${ alias }_name`)
    .addSelect(`${ alias }.hue`, `${ alias }_hue`)
    .addSelect(`${ alias }.avatar`, `${ alias }_avatar`)
    .addSelect(`(select m.role from staff_members m where m.user_id = ${ alias }.id)`, `${ alias }_staff`)
    .addSelect(`exists (select 1 from wallets o where o.user_id = ${ alias }.id and o.address = any(:owners))`, `${ alias }_owner`);

/** How many rows `when` holds in each window, by the time or day in `at`. */
const tally = <T extends ObjectLiteral>(query: SelectQueryBuilder<T>, name: string, at: string, starts: Record<string, string | null>, when = 'true') =>
{
    for (const [window, start] of Object.entries(starts))
    {
        query.addSelect(`(count(*) filter (where ${ when }${ start === null ? '' : ` and ${ at } >= ${ start }` }))::int`, `${ name }_${ window }`);
    }
};

const inWindow = (visits: Windowed, friends: Windowed, window: string) => ({
    visits: visits[`visits_${ window }`],
    joined: friends[`joined_${ window }`],
    played: friends[`played_${ window }`],
    flagged: friends[`flagged_${ window }`]
});

/** The day `back` days before `day`, both as a date reads. */
const dayBefore = (day: string, back: number) => new Date(Date.parse(`${ day }T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);

const byWire = (row: ByRow) => ({
    ...(row.p_handle === null || row.p_name === null || row.p_hue === null ? {} : { person: face(row.p_handle, row.p_name, row.p_hue, row.p_avatar, row.p_staff, row.p_owner) }),
    ...(row.code === null ? {} : { code: row.code }),
    at: row.created_at.toISOString(),
    ...(row.counted_at === null ? {} : { countedAt: row.counted_at.toISOString() }),
    ...(row.flags === null ? {} : { flags: row.flags })
});

export function createInviteAdmin(db: DataSource, owners: () => readonly string[])
{
    return {
        /**
         * What inviting friends came to, counted by UTC days as a visit is kept: today, the last seven
         * days and all, the last fourteen days one by one, and the inviters whose friends played most.
         */
        async overview(): Promise<AdminInvites>
        {
            const opening = db.getRepository(InviteVisit).createQueryBuilder('v').select(`${ TODAY }::text`, 'day');
            const joining = db.getRepository(Referral).createQueryBuilder('r').select('count(*)::int', 'total');

            tally(opening, 'visits', 'v.day', DAYS);
            tally(joining, 'joined', 'r.created_at', MOMENTS);
            tally(joining, 'played', 'r.counted_at', MOMENTS, 'r.counted_at is not null');
            tally(joining, 'flagged', 'r.counted_at', MOMENTS, 'r.flags is not null');

            const visits = (await opening.getRawOne<Windowed & { day: string }>())!;
            const friends = (await joining.getRawOne<Windowed>())!;
            const today = visits.day;
            const first = dayBefore(today, INVITE_DAYS - 1);
            const opened = await db.getRepository(InviteVisit).createQueryBuilder('v')
                .select('v.day::text', 'day')
                .addSelect('count(*)::int', 'count')
                .where('v.day >= :first', { first })
                .groupBy('v.day')
                .getRawMany<{ day: string; count: number }>();
            const joinedOn = await db.getRepository(Referral).createQueryBuilder('r')
                .select(`((r.created_at at time zone 'utc')::date)::text`, 'day')
                .addSelect('count(*)::int', 'count')
                .where(`r.created_at >= (cast(:first as date)::timestamp at time zone 'utc')`, { first })
                .groupBy(`(r.created_at at time zone 'utc')::date`)
                .getRawMany<{ day: string; count: number }>();
            const playedOn = await db.getRepository(Referral).createQueryBuilder('r')
                .select(`((r.counted_at at time zone 'utc')::date)::text`, 'day')
                .addSelect('count(*)::int', 'count')
                .where(`r.counted_at >= (cast(:first as date)::timestamp at time zone 'utc')`, { first })
                .groupBy(`(r.counted_at at time zone 'utc')::date`)
                .getRawMany<{ day: string; count: number }>();
            const on = (rows: readonly { day: string; count: number }[], day: string) => rows.find((row) => row.day === day)?.count ?? 0;
            const top = await faced(db.getRepository(Referral).createQueryBuilder('r')
                .innerJoin(User, 'p', 'p.id = r.inviter_id')
                .select('count(*)::int', 'joined')
                .addSelect('count(r.counted_at)::int', 'played')
                .addSelect('count(r.flags)::int', 'flagged'), 'p')
                .setParameter('owners', owners())
                .groupBy('p.id')
                .orderBy('count(r.counted_at)', 'DESC')
                .addOrderBy('count(*)', 'DESC')
                .addOrderBy('p.handle', 'ASC')
                .limit(INVITE_TOP)
                .getRawMany<TopRow>();

            return {
                today: inWindow(visits, friends, 'today'),
                week: inWindow(visits, friends, 'week'),
                all: inWindow(visits, friends, 'all'),
                days: Array.from({ length: INVITE_DAYS }, (_, at) =>
                {
                    const day = dayBefore(today, INVITE_DAYS - 1 - at);

                    return { day, visits: on(opened, day), joined: on(joinedOn, day), played: on(playedOn, day) };
                }),
                top: top.map((row) => ({ person: face(row.p_handle, row.p_name, row.p_hue, row.p_avatar, row.p_staff, row.p_owner), joined: row.joined, played: row.played, flagged: row.flagged }))
            };
        },

        /**
         * Inviting friends as one person's page reads it: who invited them, by which code and when, when
         * their invite counted and its flags; and how many friends they brought in, played and were
         * flagged, counted as the overview counts its inviters.
         */
        async ofPerson(userId: string): Promise<AdminPersonInvites>
        {
            const [by, invited] = await Promise.all([
                faced(db.getRepository(Referral).createQueryBuilder('r')
                    .leftJoin(User, 'p', 'p.id = r.inviter_id')
                    .select('r.code', 'code')
                    .addSelect('r.created_at', 'created_at')
                    .addSelect('r.counted_at', 'counted_at')
                    .addSelect('r.flags', 'flags'), 'p')
                    .setParameter('owners', owners())
                    .where('r.invitee_id = :id', { id: userId })
                    .getRawOne<ByRow>(),
                db.getRepository(Referral).createQueryBuilder('r')
                    .select('count(*)::int', 'joined')
                    .addSelect('count(r.counted_at)::int', 'played')
                    .addSelect('count(r.flags)::int', 'flagged')
                    .where('r.inviter_id = :id', { id: userId })
                    .getRawOne<{ joined: number; played: number; flagged: number }>()
            ]);

            return {
                ...(by === undefined ? {} : { by: byWire(by) }),
                invited: invited ?? { joined: 0, played: 0, flagged: 0 }
            };
        }
    };
}
