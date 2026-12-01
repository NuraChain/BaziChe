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
export { EDIT_HOURS } from './chat.edits.ts';
export {
    epochCommitment,
    type EpochCommitment,
    epochConfirmationText,
    fileAad,
    frankContext,
    type FrankContext,
    label,
    messageAad,
    type MessageAad,
    PROTOCOL,
    recipientList,
    voiceAad
} from './chat.envelope.ts';
export { createEpochService, type EpochRow, type MintInput, type WrappedRow } from './chat.epochs.ts';
export { FILE_REACHED_BY_ME, fileNamed } from './chat.file-rules.ts';
export {
    ALBUM_HOLDS,
    type AlbumHolds,
    type AlbumMark,
    albumMarkOf,
    FILE_ALBUM_LEAST,
    FILE_ALBUM_MOST,
    FILE_AS,
    FILE_CAPTION_MOST,
    FILE_DAY_BYTES,
    FILE_HOLD_MINUTES,
    FILE_MOST,
    FILE_NAME_MOST,
    FILE_PENDING_MOST,
    FILE_PHOTO_MOST,
    FILE_PHOTO_SIDE,
    FILE_REFUSALS,
    FILE_SEALED_LEAST,
    FILE_SEALED_MOST,
    FILE_THUMB_MOST,
    type FileAs,
    type FileRefusal,
    type SentFile,
    sentFileOf
} from './chat.files.ts';
export { createFranking, discloses, type Franking } from './chat.franking.ts';
export { MEDIA_KINDS, MEDIA_PAGE, type MediaKind, THREAD_MOST, THREAD_PAGE, threadSize } from './chat.pages.ts';
export { type ChatPortDeps, createChatPort } from './chat.port.ts';
export { chatRoutes } from './chat.routes.ts';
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
export {
    VOICE_DAY_BYTES,
    VOICE_FILE_LEAST,
    VOICE_FILE_MOST,
    VOICE_HOLD_MINUTES,
    VOICE_MOST_MS,
    VOICE_PENDING_MOST,
    VOICE_REFUSALS,
    VOICE_WAVE_BARS,
    type VoiceRefusal
} from './chat.voice.ts';
export { ChatFile, ConversationEpoch, ConversationMember, ConversationPin, Conversation, EpochArchive, EpochKey, Message, VoiceNote, VoicePlay };

/** The module's entities, for the data source. */
export const CHAT_ENTITIES = [ChatFile, ConversationEpoch, ConversationMember, ConversationPin, Conversation, EpochArchive, EpochKey, Message, VoiceNote, VoicePlay];
