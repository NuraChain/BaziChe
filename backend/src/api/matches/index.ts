/** Matches: games being played and played, the actions in them and their records. The module's public surface. */
import { MatchAction } from './entities/match-action.entity.ts';
import { MatchPlayer } from './entities/match-player.entity.ts';
import { Match } from './entities/match.entity.ts';
import { PlayerStats } from './entities/player-stats.entity.ts';

export * from './matches.contract.ts';
export { createAiSource, createSeatLogs, type Feed, follows, LOGS_MOST, turnOf } from './matches.ai-source.ts';
export { endingOf } from './matches.declare.ts';
export { envelopeOf } from './matches.envelope.ts';
export { createMatchPort, type MatchPortDeps } from './matches.port.ts';
export { matchFrames, refusalOf } from './matches.realtime.ts';
export { apartOf, createRecorder, playedOf, type Recorder, streakOf, talliesApartOf } from './matches.record.ts';
export {
    type ActionLog,
    createMatchService,
    ENGINES,
    type Expired,
    FOLD_MAX,
    type MatchLoad,
    type MatchSeatRow,
    type MatchWalkout,
    refuse,
    sameTurn,
    seatsAPerson,
    VOIDED,
    voidedOf
} from './matches.service.ts';
export { type MatchActionKind } from './entities/match-action.entity.ts';
export { type MatchResult } from './entities/match-player.entity.ts';
export { type MatchOutcome } from './entities/match.entity.ts';
export { MatchAction, MatchPlayer, Match, PlayerStats };

/** The module's entities, for the data source. */
export const MATCHES_ENTITIES = [MatchAction, MatchPlayer, Match, PlayerStats];
