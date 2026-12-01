/** Auth: signing in with a wallet, sessions, and the account a session belongs to. The module's public surface. */
import { Session } from './entities/session.entity.ts';
import { SiweNonce } from './entities/siwe-nonce.entity.ts';
import { User } from './entities/user.entity.ts';
import { Wallet } from './entities/wallet.entity.ts';

export * from './auth.contract.ts';
export * from './auth.admin.ts';
export * from './auth.port.ts';
export * from './auth.routes.ts';
export * from './auth.service.ts';
export * from './auth.signature.ts';
export { Session, SiweNonce, User, Wallet };

/** The module's entities, for the data source. */
export const AUTH_ENTITIES = [Session, SiweNonce, User, Wallet];
