import { union, type Infer } from '@azerothjs/schema';
import { backgammonBoard, backgammonLog, backgammonPlay } from './backgammon/backgammon.schema.ts';
import { chessBoard, chessLog, chessPlay } from './chess/chess.schema.ts';
import { hokmBoard, hokmLog, hokmPlay } from './hokm/hokm.schema.ts';
import { ludoBoard, ludoLog, ludoPlay } from './ludo/ludo.schema.ts';
import { pokerBoard, pokerLog, pokerPlay } from './poker/poker.schema.ts';

export const matchBoard = union([ludoBoard, hokmBoard, backgammonBoard, pokerBoard, chessBoard]);

export type MatchBoard = Infer<typeof matchBoard>;

export const matchLog = union([ludoLog, hokmLog, backgammonLog, pokerLog, chessLog]);

export type MatchLog = Infer<typeof matchLog>;

export const matchPlay = union([ludoPlay, hokmPlay, backgammonPlay, pokerPlay, chessPlay]);

export type MatchPlay = Infer<typeof matchPlay>;
