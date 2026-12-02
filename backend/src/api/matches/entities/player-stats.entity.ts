import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn, type Relation } from 'typeorm';
import { Game } from '../../games/index.ts';
import { User } from '../../auth/index.ts';

/**
 * A person's record at one game, and every number in it is something that happened.
 *
 * The level, the skill band and the reliability score were all deleted from this product because
 * nothing produced them - they were a seeded RNG wearing a profile. This is the same shape with the
 * opposite property: every column here moves only when a match this server arbitrated reached an
 * end, and `match_players.rating_before`/`rating_after` records the move on the row that caused it,
 * so any figure can be traced back to the games that made it.
 *
 * It was called `game_ratings` while `rating` was the only thing in it. Played, won, captures and a
 * streak are not ratings, and a table read for years should be named for what it holds.
 *
 * One row per person per game, so a profile is one query rather than a fold over a history.
 */
@Check('player_stats_counts', `played >= 0 and won >= 0 and drawn >= 0 and abandoned >= 0 and won + drawn + abandoned <= played`)
@Check('player_stats_range', `rating between 100 and 4000 and peak_rating between 100 and 4000`)
@Check('player_stats_peak_reached', `peak_rating >= rating or played = 0`)
@Check('player_stats_streaks', `streak >= 0 and best_streak >= streak`)
@Check('player_stats_tallies', `jsonb_typeof(tallies) = 'object' and xp >= 0`)
@Check('player_stats_system_tallies', `jsonb_typeof(system_tallies) = 'object'`)
@Check('player_stats_system', `system_played between 0 and played and system_won between 0 and won and system_xp between 0 and xp`)
@Index('player_stats_board', ['game', 'xp'])
@Entity('player_stats')
export class PlayerStats
{
    @PrimaryColumn({ name: 'user_id', type: 'uuid' })
    userId!: string;

    @PrimaryColumn({ type: 'varchar', length: 32 })
    game!: string;

    @Column({ type: 'integer', default: 1200 })
    rating!: number;

    /**
     * The highest this rating has ever been. A rating that only goes up is a lie and a rating that
     * only shows today forgets the best somebody ever played, so both are kept.
     */
    @Column({ name: 'peak_rating', type: 'integer', default: 1200 })
    peakRating!: number;

    /**
     * The running total, per game. An account's XP is the SUM of these and is never stored.
     *
     * Storing an account total beside them would be a second copy of a derivable fact, which is the
     * mistake `tables.status` exists to avoid and the one the entities drifting from the schema made
     * invisible for months. Six rows summed on a profile read is not a cost worth a second source of
     * truth.
     */
    @Column({ type: 'integer', default: 0 })
    xp!: number;

    @Column({ type: 'integer', default: 0 })
    played!: number;

    @Column({ type: 'integer', default: 0 })
    won!: number;

    /** Games that ended level with every side this person was counted against: played, and neither won nor lost. */
    @Column({ type: 'integer', default: 0 })
    drawn!: number;

    /** Games this person walked out of or was forfeited from. Never somebody else's walkout. */
    @Column({ type: 'integer', default: 0 })
    abandoned!: number;

    /** Wins in a row, as it stands. Reset by anything that is not a win. */
    @Column({ type: 'integer', default: 0 })
    streak!: number;

    @Column({ name: 'best_streak', type: 'integer', default: 0 })
    bestStreak!: number;

    /**
     * The part of `played`, `won` and `xp` that came from matches with a system player in a seat.
     *
     * Still counted in `played`, `won` and `xp`, because the person really played them, and kept
     * apart so every board can rank on what is left: a game against the server is not a game against
     * people. Wins are split too, or a board would show more wins than games.
     */
    @Column({ name: 'system_played', type: 'integer', default: 0 })
    systemPlayed!: number;

    @Column({ name: 'system_won', type: 'integer', default: 0 })
    systemWon!: number;

    @Column({ name: 'system_xp', type: 'integer', default: 0 })
    systemXp!: number;

    /**
     * What this person DID at this game, in the engine's own words.
     *
     * Three integer columns before - `captures`, `rolls`, `tokens_home` - which are ludo's
     * vocabulary on a table every game shares: hokm would have wanted `tricks`, poker `showdowns`,
     * and every game would have stored zero in the others' columns forever. The row is keyed
     * `(user_id, game)`, so the names only ever have to make sense within one game.
     *
     * No rating or level reads one. The achievement ladders read what is left after `system_tallies`,
     * and a profile shows them whole, which is why an engine names them and no shared code has an
     * opinion.
     */
    @Column({ type: 'jsonb', default: () => `'{}'` })
    tallies!: Record<string, number>;

    /**
     * The part of `tallies` from matches with a system player in a seat, kept apart for the reason
     * `system_xp` is: an achievement must not be earned against opponents summoned at will.
     */
    @Column({ name: 'system_tallies', type: 'jsonb', default: () => `'{}'` })
    systemTallies!: Record<string, number>;

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date;

    @ManyToOne(() => Game, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'game', referencedColumnName: 'id' })
    gameRef!: Relation<Game>;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id', referencedColumnName: 'id' })
    user!: Relation<User>;
}
