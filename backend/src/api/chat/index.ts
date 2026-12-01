/** Chat: sealed conversations, their messages, files, voice notes and keys. The module's public surface. */
import { ChatFile } from './entities/chat-file.entity.ts';
import { ConversationEpoch } from './entities/conversation-epoch.entity.ts';
import { ConversationMember } from './entities/conversation-member.entity.ts';
import { ConversationPin } from './entities/conversation-pin.entity.ts';
import { Conversation } from './entities/conversation.entity.ts';
import { EpochArchive } from './entities/epoch-archive.entity.ts';
import { EpochKey } from './entities/epoch-key.entity.ts';
import { Message } from './entities/message.entity.ts';
import { VoiceNote } from './entities/voice-note.entity.ts';
import { VoicePlay } from './entities/voice-play.entity.ts';

export * from './chat.contract.ts';
export { createEpochService, type EpochRow, type MintInput, type WrappedRow } from './chat.epochs.ts';
export { createFranking, discloses, type Franking } from './chat.franking.ts';
export { type ChatPortDeps, createChatPort } from './chat.port.ts';
export { chatFrames } from './chat.realtime.ts';
export {
    type ConversationRow,
    createChatService,
    type GroupGate,
    LIST_PAGE,
    type MessageRow,
    PAGE,
    pairKeyOf,
    type PinRow,
    type SealedInput,
    type VoiceLimits
} from './chat.service.ts';
export { type ConversationKind } from './entities/conversation.entity.ts';
export { type MessageKind } from './entities/message.entity.ts';
export { ChatFile, ConversationEpoch, ConversationMember, ConversationPin, Conversation, EpochArchive, EpochKey, Message, VoiceNote, VoicePlay };

/** The module's entities, for the data source. */
export const CHAT_ENTITIES = [ChatFile, ConversationEpoch, ConversationMember, ConversationPin, Conversation, EpochArchive, EpochKey, Message, VoiceNote, VoicePlay];
