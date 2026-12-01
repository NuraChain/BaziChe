import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tournaments are gone: their tables, the link a table kept to one, and the notifications and staff
 * log rows of their kinds, which the CHECKs rewritten after this no longer allow. A table that was
 * dealt for one stays, with its match, as an ordinary game.
 *
 * `down` gives back the empty tables and the column; what was in them is not kept.
 */
export class RemoveTournaments1796083200000 implements MigrationInterface
{
    name = 'RemoveTournaments1796083200000';

    async up(runner: QueryRunner)
    {
        await runner.query(`delete from notifications where kind in ('tournament-start', 'tournament-game', 'tournament-cancelled', 'tournament-over')`);
        await runner.query(`delete from staff_actions where kind = 'tournament'`);
        await runner.query(`alter table tables drop column if exists tournament_id`);
        await runner.query(`drop table if exists tournament_games`);
        await runner.query(`drop table if exists tournament_entries`);
        await runner.query(`drop table if exists tournaments`);
    }

    async down(runner: QueryRunner)
    {
        await runner.query(`create table tournaments (
            id uuid primary key default gen_random_uuid(),
            code citext not null,
            name varchar(60) not null,
            game varchar(32) not null references games(id),
            format varchar(16) not null,
            size smallint not null,
            best_of smallint not null default 1,
            rounds smallint not null default 0,
            entrants smallint not null default 0,
            listed boolean not null,
            hidden boolean not null default false,
            featured_at timestamptz,
            status varchar(16) not null default 'open',
            starts_at timestamptz not null,
            next_round_at timestamptz,
            creator_id uuid references users(id) on delete set null,
            kicked uuid[] not null default '{}',
            winner_id uuid references users(id) on delete set null,
            created_at timestamptz not null default now(),
            started_at timestamptz,
            finished_at timestamptz,
            constraint tournaments_status_known check (status in ('open', 'running', 'finished', 'cancelled')),
            constraint tournaments_format_known check (format in ('single', 'double', 'round-robin', 'swiss', 'groups', 'shootout')),
            constraint tournaments_size_known check (size in (4, 6, 8, 12, 16, 24, 32, 36, 64, 128)),
            constraint tournaments_best_of_known check (best_of in (1, 3, 5))
        )`);
        await runner.query(`create unique index tournaments_code on tournaments(code)`);
        await runner.query(`create index tournaments_active on tournaments(status, starts_at) where status in ('open', 'running')`);
        await runner.query(`create index tournaments_creator on tournaments(creator_id)`);

        await runner.query(`create table tournament_entries (
            id uuid primary key default gen_random_uuid(),
            tournament_id uuid not null references tournaments(id) on delete cascade,
            user_id uuid references users(id) on delete set null,
            spot smallint not null,
            seed smallint,
            removed_at timestamptz,
            joined_at timestamptz not null default now()
        )`);
        await runner.query(`create unique index tournament_entries_person on tournament_entries(tournament_id, user_id)`);
        await runner.query(`create unique index tournament_entries_spot on tournament_entries(tournament_id, spot)`);
        await runner.query(`create unique index tournament_entries_seed on tournament_entries(tournament_id, seed) where seed is not null`);
        await runner.query(`create index tournament_entries_user on tournament_entries(user_id)`);

        await runner.query(`create table tournament_games (
            id uuid primary key default gen_random_uuid(),
            tournament_id uuid not null references tournaments(id) on delete cascade,
            stage varchar(16) not null,
            round smallint not null,
            slot smallint not null,
            phase smallint not null,
            seed_a smallint,
            seed_b smallint,
            poker jsonb,
            score_a smallint not null default 0,
            score_b smallint not null default 0,
            winner_seed smallint,
            how varchar(8),
            attempt smallint not null default 1,
            dealt boolean not null default false,
            win_to varchar(32),
            lose_to varchar(32),
            table_id uuid references tables(id) on delete set null,
            match_id uuid references matches(id) on delete set null,
            constraint tournament_games_how_known check (how is null or how in ('played', 'bye', 'seed', 'draw', 'void'))
        )`);
        await runner.query(`create unique index tournament_games_place on tournament_games(tournament_id, stage, round, slot)`);
        await runner.query(`create index tournament_games_match on tournament_games(match_id)`);
        await runner.query(`create index tournament_games_table on tournament_games(table_id)`);

        await runner.query(`alter table tables add column tournament_id uuid references tournaments(id) on delete set null`);
    }
}
