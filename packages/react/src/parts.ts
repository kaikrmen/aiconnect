// The conversation parts of the interface modules, for a host that draws a conversation in its own React
// pages and supplies the turns and the callbacks itself: the question box, what a turn shows under its
// question, and the files of a question. The parts read their copy from PartsProvider and need no
// AiConnect client. Their styles are in parts.css.

export { PartsProvider } from './modules/parts/PartsProvider.tsx';
export type { PartsProviderProps } from './modules/parts/PartsProvider.tsx';
export { Composer } from './modules/parts/Composer.tsx';
export type { ComposerProps } from './modules/parts/Composer.tsx';
export { TurnBody } from './modules/parts/TurnBody.tsx';
export type { TurnBodyProps, TurnView } from './modules/parts/TurnBody.tsx';
export { AnswerText } from './modules/parts/AnswerText.tsx';
export type { AnswerTextProps } from './modules/parts/AnswerText.tsx';
export { ToolActivityList } from './modules/parts/ToolActivity.tsx';
export type { ToolActivityListProps } from './modules/parts/ToolActivity.tsx';
export { ApprovalCard } from './modules/parts/ApprovalCard.tsx';
export type { ApprovalDetails } from './modules/parts/ApprovalCard.tsx';
export type { ToolApproval } from './chatApproval.ts';
export { useAttachments } from './modules/parts/attachments/useAttachments.ts';
export type { Attachments } from './modules/parts/attachments/useAttachments.ts';
export type { AttachmentItem } from './modules/parts/attachments/attachmentList.ts';
export { DropZone } from './modules/parts/attachments/DropZone.tsx';
export type { DropZoneProps } from './modules/parts/attachments/DropZone.tsx';
export { AttachButton } from './modules/parts/attachments/AttachButton.tsx';
export type { AttachButtonProps } from './modules/parts/attachments/AttachButton.tsx';
export { AttachmentChip } from './modules/parts/attachments/AttachmentChip.tsx';
export type { AttachmentChipProps } from './modules/parts/attachments/AttachmentChip.tsx';
export { ComposerAttachments, QuestionAttachments } from './modules/parts/attachments/AttachmentRows.tsx';
export type {
  ComposerAttachmentsProps, QuestionAttachmentsProps,
} from './modules/parts/attachments/AttachmentRows.tsx';
export { Lightbox } from './modules/parts/attachments/Lightbox.tsx';
export type { LightboxImage, LightboxProps } from './modules/parts/attachments/Lightbox.tsx';
export type { ChatTurn, ToolActivity } from './useAiChat.ts';
export type { ToolResultsContext } from './modules/types.ts';
export type { ModuleMessages } from './moduleMessages.ts';
export type { Locale } from './pickerMessages.ts';
export type { ReadableParts } from '@tensorpass/aiconnect';
export type { AttachmentKind, AttachmentPolicy, PreparedAttachment } from '@tensorpass/aiconnect/attachments';
