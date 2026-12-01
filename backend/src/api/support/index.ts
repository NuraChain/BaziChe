/** Support: tickets people open with the staff, and the staff's queue. The module's public surface. */
import { SupportMessage } from './entities/support-message.entity.ts';
import { SupportTicket } from './entities/support-ticket.entity.ts';

export * from './support.contract.ts';
export { createSupportPort, type SupportPortDeps } from './support.port.ts';
export { supportRoutes } from './support.routes.ts';
export { createSupportService } from './support.service.ts';
export { SupportMessage, SupportTicket };

/** The module's entities, for the data source. */
export const SUPPORT_ENTITIES = [SupportTicket, SupportMessage];
