import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Inviting friends is gone: the links and their codes, the visits they counted, who brought whom
 * in, the players a first game made established, the board of top inviters, the notifications an
 * inviter was sent, and the ladder of people brought in.
 *
 * The rows the CHECKs rewritten after this no longer allow go first: the two invite notifications
 * and the mutes of their notice. The ladder's earned achievements go with its rungs, and so do its
 * NFTs not yet minted; one minted is on chain whatever this does, and its row stays beside it.
 *
 * Purchases and deposits name no inviter any more, so an order no longer keeps the referrer its
 * quote named.
 *
 * `down` gives back the empty tables and the column; what was in them is not kept.
 */
export class RemoveInvites1796138796556 implements MigrationInterface
{
    name = 'RemoveInvites1796138796556';

    async up(runner: QueryRunner)
    {
        await runner.query(`delete from notifications where kind in ('invite-joined', 'invite-played')`);
        await runner.query(`delete from mutes where subject_kind = 'notice' and subject_id = 'inviting'`);

        await runner.query(`delete from nft_tokens where collection = 'achievement' and key like 'all-invited-%' and (state = 'failed' or (state = 'minting' and hash is null))`);
        await runner.query(`delete from user_achievements where achievement_id like 'all-invited-%'`);
        await runner.query(`delete from achievements where id like 'all-invited-%'`);

        await runner.query(`drop table if exists referrals`);
        await runner.query(`drop table if exists invite_visits`);
        await runner.query(`drop table if exists invite_board_off`);
        await runner.query(`drop table if exists invite_codes`);
        await runner.query(`drop table if exists established_players`);

        await runner.query(`alter table shop_orders drop constraint if exists shop_orders_referrer_shape`);
        await runner.query(`alter table shop_orders drop column if exists referrer_address`);
    }

    async down(runner: QueryRunner)
    {
        await runner.query(`alter table shop_orders add column referrer_address varchar(42)`);
        await runner.query(`alter table shop_orders add constraint shop_orders_referrer_shape check (referrer_address is null or referrer_address ~ '^0x[0-9a-f]{40}$')`);

        await runner.query(`create table established_players (
            user_id uuid primary key references users(id) on delete cascade,
            since timestamptz not null default now()
        )`);
        await runner.query(`create table invite_codes (
            code varchar(8) primary key,
            user_id uuid not null references users(id) on delete cascade,
            created_at timestamptz not null default now(),
            retired_at timestamptz,
            constraint invite_codes_shape check (code ~ '^[2-9A-HJKMNP-Z]{8}$'),
            constraint invite_codes_retired_after check (retired_at is null or retired_at >= created_at)
        )`);
        await runner.query(`create unique index invite_codes_live on invite_codes(user_id) where retired_at is null`);
        await runner.query(`create table invite_board_off (
            user_id uuid primary key references users(id) on delete cascade,
            created_at timestamptz not null default now()
        )`);
        await runner.query(`create table invite_visits (
            code varchar(8) not null references invite_codes(code) on delete cascade,
            day date not null,
            visitor varchar(22) not null,
            primary key (code, day, visitor),
            constraint invite_visits_visitor_shape check (visitor ~ '^[A-Za-z0-9_-]{22}$')
        )`);
        await runner.query(`create table referrals (
            invitee_id uuid primary key references users(id) on delete cascade,
            inviter_id uuid references users(id) on delete set null,
            code varchar(8) references invite_codes(code) on delete set null,
            created_at timestamptz not null default now(),
            counted_at timestamptz,
            flags varchar(8)[],
            constraint referrals_not_self check (invitee_id <> inviter_id),
            constraint referrals_flags_counted check (counted_at is not null or flags is null),
            constraint referrals_flags_known check (flags is null or flags <@ array['quick', 'ring', 'many']::varchar[])
        )`);
        await runner.query(`create index referrals_inviter on referrals(inviter_id)`);
    }
}
