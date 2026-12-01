import { object, enumOf, number, boolean, array } from '@azerothjs/schema';
import { string, SAYS_SOMETHING } from '../../core/lib/wire.ts';
import { SUPPORT_ID, SUBJECT_LIMIT, BODY_LIMIT, SUPPORT_STATES } from './support.rules.ts';

const supportText = (max: number) => string({ trim: true, min: 1, max, pattern: SAYS_SOMETHING });
const supportRequest = string({ pattern: SUPPORT_ID });
export const supportCreate = object({ requestId: supportRequest, subject: supportText(SUBJECT_LIMIT), body: supportText(BODY_LIMIT) });
export const supportReply = object({ requestId: supportRequest, body: supportText(BODY_LIMIT) });
export const supportRef = object({ id: string() });
export const supportListQuery = object({
    status: enumOf(SUPPORT_STATES).optional(),
    page: string({ pattern: /^[1-9][0-9]{0,5}$/ }).optional()
});
export const supportThreadQuery = object({ before: string({ pattern: /^[1-9][0-9]{0,8}$/ }).optional() });
const supportSummary = object({ id: string(), subject: string(), owner: string(), status: enumOf(SUPPORT_STATES), updatedAt: string() });
const supportMessage = object({ sequence: number(), staff: boolean(), body: string(), at: string() });
export const supportList = object({ tickets: array(supportSummary), more: boolean() });
export const supportThread = object({ ticket: supportSummary, messages: array(supportMessage), older: boolean() });
