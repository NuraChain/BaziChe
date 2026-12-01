import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Rewards are gone: the check-in, the quests, the NURA ledger and its payouts, and the looks invite
 * campaigns gave. The rows of their kinds the CHECKs rewritten after this no longer allow go first.
 * Looks a player already owns stay theirs.
 *
 * `down` gives back the empty tables and the column; what was in them is not kept.
 */
export class RemoveRewards1796083300000 implements MigrationInterface
{
    name = 'RemoveRewards1796083300000';

    async up(runner: QueryRunner)
    {
        await runner.query(`delete from notifications where kind in ('reward-ready', 'reward-streak', 'invite-reward')`);
        await runner.query(`delete from staff_actions where kind in ('reward-config', 'reward-freeze', 'invite-campaign', 'invite-reward')`);
        await runner.query(`delete from discrepancies where family = 'reward'`);
        await runner.query(`delete from settings where key in ('reward-config', 'reward-budget')`);

        await runner.query(`drop table if exists reward_payouts`);
        await runner.query(`drop table if exists reward_grants`);
        await runner.query(`drop table if exists reward_quest_progress`);
        await runner.query(`drop table if exists reward_quest_opponents`);
        await runner.query(`drop table if exists reward_quest_games`);
        await runner.query(`drop table if exists reward_checkins`);
        await runner.query(`drop table if exists reward_streaks`);
        await runner.query(`drop table if exists reward_freezes`);
        await runner.query(`drop table if exists reward_cycle_totals`);

        await runner.query(`drop table if exists invite_rewards`);
        await runner.query(`alter table referrals drop column if exists campaign_id`);
        await runner.query(`drop table if exists invite_campaigns`);
    }

    async down(runner: QueryRunner)
    {
        await runner.query(`create table invite_campaigns (
            id uuid primary key default gen_random_uuid(),
            name varchar(80) not null,
            state varchar(16) not null,
            inviter_item varchar(40) references shop_items(id),
            invitee_item varchar(40) references shop_items(id),
            milestones jsonb not null,
            most integer,
            review boolean not null,
            starts_at timestamptz,
            ends_at timestamptz,
            created_by uuid references users(id) on delete set null,
            created_at timestamptz not null default now(),
            constraint invite_campaigns_state_known check (state in ('draft', 'active', 'paused', 'ended')),
            constraint invite_campaigns_name_shape check (char_length(name) between 3 and 80),
            constraint invite_campaigns_inviter_look check (inviter_item is null or inviter_item not like 'bundle.%'),
            constraint invite_campaigns_invitee_look check (invitee_item is null or invitee_item not like 'bundle.%'),
            constraint invite_campaigns_milestones_list check (jsonb_typeof(milestones) = 'array'),
            constraint invite_campaigns_most_positive check (most is null or most > 0),
            constraint invite_campaigns_window check (starts_at is null or ends_at is null or ends_at > starts_at)
        )`);
        await runner.query(`create unique index invite_campaigns_one_active on invite_campaigns(state) where state = 'active'`);
        await runner.query(`alter table referrals add column campaign_id uuid references invite_campaigns(id)`);
        await runner.query(`create index referrals_campaign on referrals(campaign_id) where campaign_id is not null`);

        await runner.query(`create table invite_rewards (
            id uuid primary key default gen_random_uuid(),
            campaign_id uuid not null references invite_campaigns(id),
            user_id uuid not null references users(id) on delete cascade,
            invitee_id uuid references users(id) on delete set null,
            kind varchar(16) not null,
            milestone integer,
            item_id varchar(40) not null references shop_items(id),
            state varchar(16) not null,
            delivered boolean,
            created_at timestamptz not null default now(),
            decided_at timestamptz,
            decided_by uuid references users(id) on delete set null,
            reason varchar(500),
            constraint invite_rewards_kind_known check (kind in ('inviter', 'invitee', 'milestone')),
            constraint invite_rewards_state_known check (state in ('review', 'given', 'refused', 'taken')),
            constraint invite_rewards_milestone_when check ((kind = 'milestone') = (milestone is not null)),
            constraint invite_rewards_milestone_positive check (milestone is null or milestone > 0),
            constraint invite_rewards_milestone_nobody check (kind <> 'milestone' or invitee_id is null),
            constraint invite_rewards_look check (item_id not like 'bundle.%'),
            constraint invite_rewards_decided_when check ((state = 'review') = (decided_at is null)),
            constraint invite_rewards_delivered_when check ((state in ('given', 'taken')) = (delivered is not null)),
            constraint invite_rewards_reason_shape check (reason is null or char_length(reason) between 3 and 500)
        )`);
        await runner.query(`create unique index invite_rewards_once on invite_rewards(campaign_id, invitee_id, kind) where kind <> 'milestone'`);
        await runner.query(`create unique index invite_rewards_milestone_once on invite_rewards(campaign_id, user_id, milestone) where kind = 'milestone'`);
        await runner.query(`create index invite_rewards_waiting on invite_rewards(created_at) where state = 'review'`);
        await runner.query(`create index invite_rewards_of on invite_rewards(user_id, created_at)`);

        await runner.query(`create table reward_cycle_totals (
            cycle integer primary key,
            granted numeric(40, 0) not null default 0,
            constraint reward_cycle_totals_granted_nonnegative check (granted >= 0)
        )`);
        await runner.query(`create table reward_freezes (
            user_id uuid primary key references users(id) on delete cascade,
            reason text not null,
            staff_id uuid references users(id) on delete set null,
            created_at timestamptz not null default now(),
            constraint reward_freezes_reason_length check (char_length(reason) between 3 and 500)
        )`);
        await runner.query(`create table reward_streaks (
            user_id uuid primary key references users(id) on delete cascade,
            streak smallint not null default 0,
            run smallint not null default 0,
            last_day integer not null default 0,
            best smallint not null default 0,
            created_at timestamptz not null default now(),
            updated_at timestamptz not null default now(),
            constraint reward_streaks_streak_range check (streak between 0 and 30),
            constraint reward_streaks_last_day_range check (last_day >= 0),
            constraint reward_streaks_best_range check (best >= run)
        )`);
        await runner.query(`create index reward_streaks_last_day_idx on reward_streaks(last_day, user_id)`);
        await runner.query(`create table reward_checkins (
            user_id uuid not null references users(id) on delete cascade,
            day integer not null,
            position smallint not null,
            created_at timestamptz not null default now(),
            primary key (user_id, day),
            constraint reward_checkins_day_range check (day >= 1),
            constraint reward_checkins_position_range check (position between 1 and 30)
        )`);
        await runner.query(`create index reward_checkins_day_idx on reward_checkins(day)`);
        await runner.query(`create table reward_quest_games (
            user_id uuid not null references users(id) on delete cascade,
            period_key varchar(32) not null,
            game varchar(32) not null,
            primary key (user_id, period_key, game)
        )`);
        await runner.query(`create table reward_quest_opponents (
            user_id uuid not null references users(id) on delete cascade,
            day integer not null,
            opponent_id uuid not null references users(id) on delete cascade,
            count smallint not null default 0,
            primary key (user_id, day, opponent_id),
            constraint reward_quest_opponents_count_range check (count > 0)
        )`);
        await runner.query(`create table reward_quest_progress (
            user_id uuid not null references users(id) on delete cascade,
            period varchar(16) not null,
            period_key varchar(32) not null,
            quest_id varchar(64) not null,
            progress integer not null default 0,
            target integer not null default 0,
            done_at timestamptz,
            claimed_at timestamptz,
            created_at timestamptz not null default now(),
            primary key (user_id, period, period_key, quest_id),
            constraint reward_quest_progress_period_known check (period in ('daily', 'weekly')),
            constraint reward_quest_progress_progress_range check (progress >= 0),
            constraint reward_quest_progress_done_when check ((done_at is null) = (progress < target))
        )`);
        await runner.query(`create index reward_quest_progress_user_period_idx on reward_quest_progress(user_id, period)`);
        await runner.query(`create table reward_grants (
            id uuid primary key default gen_random_uuid(),
            user_id uuid not null references users(id) on delete cascade,
            cycle integer not null,
            day integer,
            source varchar(16) not null,
            source_key varchar(128) not null,
            amount numeric(40, 0) not null,
            wanted numeric(40, 0) not null,
            item_id varchar(64),
            delivered boolean,
            created_at timestamptz not null default now(),
            constraint reward_grants_source_known check (source in ('checkin', 'bonus', 'daily', 'weekly', 'chest')),
            constraint reward_grants_amount_nonnegative check (amount >= 0),
            constraint reward_grants_wanted_nonnegative check (wanted >= 0)
        )`);
        await runner.query(`create index reward_grants_user_cycle_idx on reward_grants(user_id, cycle)`);
        await runner.query(`create index reward_grants_day_idx on reward_grants(day)`);
        await runner.query(`create unique index reward_grants_user_source_key_once on reward_grants(user_id, source, source_key)`);
        await runner.query(`create table reward_payouts (
            id uuid primary key default gen_random_uuid(),
            user_id uuid not null references users(id) on delete cascade,
            wallet_address varchar(42) not null,
            amount numeric(40, 0) not null,
            state varchar(16) not null,
            tx_hash varchar(132),
            raw_transaction text,
            tx_nonce bigint,
            attempts smallint not null default 0,
            created_at timestamptz not null default now(),
            queued_at timestamptz,
            sent_at timestamptz,
            mined_at timestamptz,
            failed_at timestamptz,
            updated_at timestamptz not null default now(),
            constraint reward_payouts_state_known check (state in ('queued', 'sent', 'mined', 'failed')),
            constraint reward_payouts_amount_nonnegative check (amount >= 0),
            constraint reward_payouts_wallet_shape check (wallet_address ~ '^0x[0-9a-fA-F]{40}$')
        )`);
        await runner.query(`create unique index reward_payouts_user_open_once on reward_payouts(user_id) where state in ('queued', 'sent')`);
    }
}
