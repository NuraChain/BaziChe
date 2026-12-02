import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm';
import { Game } from '../../games/index.ts';
import { Table } from '../../tables/index.ts';
import type { Variant } from '../../../engines/shared/sides.ts';
import type { RandomnessProtocol } from '../../../engines/shared/randomness.ts';

export type MatchOutcome = 'won' | 'drawn' | 'abandoned';

/**
 * One game somebody actually played.
 *
 * A table is a seat container and stops there; this is what plugs into that seam. `state` is the
 * authority and is read whole on every action, which is why it is jsonb rather than sixteen rows in
 * a piece table: Postgres cannot check a single ludo rule as a constraint, so normalising the board
 * would buy no integrity and cost a read and a write per token.
 *
 * `rev` is the one derivable-looking number that is deliberately stored. It is the precondition a
 * `where rev = $n` uses to make a stale action write nothing, and `matches_rev_matches_state` holds
 * it equal to the copy inside the snapshot so a state lifted out of the row still describes itself.
 */
@Check('matches_finished_has_outcome', `(finished_at is null) = (outcome is null)`)
@Check('matches_live_has_deadline', `(finished_at is null) = (deadline_at is not null)`)
@Check('matches_outcome_known', `outcome is null or outcome in ('won', 'drawn', 'abandoned')`)
@Check('matches_rev_matches_state', `(state ->> 'rev')::int = rev`)
@Check('matches_rev_positive', `rev >= 0`)
@Check('matches_randomness_protocol_known', `randomness_protocol is null or randomness_protocol in ('server-v2', 'stake-v2')`)
@Check('matches_seats_range', `seats between 2 and 9`)
@Check('matches_teams_four', `variant <> 'teams' or seats = 4`)
@Check('matches_variant_known', `variant in ('standard', 'teams')`)
@Check('matches_winner_seat_range', `winner_seat is null or winner_seat >= 0`)
@Index('matches_one_live', ['tableId'], { unique: true, where: `finished_at is null` })
@Index('matches_due', ['deadlineAt'], { where: `finished_at is null` })
@Index('matches_table', ['tableId'])
@Entity('matches')
export class Match
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ name: 'table_id', type: 'uuid' })
    tableId!: string;

    @Column({ type: 'varchar', length: 32 })
    game!: string;

    @Column({ type: 'varchar', length: 24 })
    variant!: Variant;

    @Column({ type: 'smallint' })
    seats!: number;

    @Column({ type: 'jsonb' })
    state!: unknown;

    @Column({ type: 'integer', default: 0 })
    rev!: number;

    @Column({ name: 'randomness_protocol', type: 'varchar', length: 24, nullable: true })
    randomnessProtocol!: RandomnessProtocol | null;

    @Column({ name: 'deadline_at', type: 'timestamptz', nullable: true })
    deadlineAt!: Date | null;

    @Column({ name: 'winner_seat', type: 'smallint', nullable: true })
    winnerSeat!: number | null;

    @Column({ type: 'varchar', length: 16, nullable: true })
    outcome!: MatchOutcome | null;

    @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
    startedAt!: Date;

    @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
    finishedAt!: Date | null;

    @ManyToOne(() => Game)
    @JoinColumn({ name: 'game', referencedColumnName: 'id' })
    gameRef!: Relation<Game>;

    @ManyToOne(() => Table, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'table_id', referencedColumnName: 'id' })
    table!: Relation<Table>;
}
