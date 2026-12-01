/**
 * What the chat module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export {
    albumInput,
    albumSent,
    chatMessage,
    chatRelation,
    conversationKind,
    conversationList,
    conversationRef,
    conversationSummary,
    epochQuery,
    epochState,
    expiryInput,
    expiryResult,
    line,
    lineParams,
    mediaPage,
    mediaQuery,
    messageKind,
    messagePage,
    mintEpochInput,
    mintResult,
    pinInput,
    pinLineInput,
    pinnedLine,
    sendInput,
    threadQuery,
    wrappedKey
} from './chat.schema.ts';
export {
    type ChatMessage,
    type ChatPort,
    type ChatRelation,
    type ConversationSummary,
    type EpochState,
    type MediaPage,
    type MessagePage,
    type SealedSend
} from './chat.types.ts';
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
export { MEDIA_KINDS, MEDIA_PAGE, type MediaKind, THREAD_MOST, THREAD_PAGE, threadSize } from './chat.pages.ts';
export { isMessageRefusal, MESSAGE_REFUSALS, type MessageRefused } from './chat.refusals.ts';
export { chatRoutes } from './chat.routes.ts';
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
