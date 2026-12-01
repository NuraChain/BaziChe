/** Auth: signing in with a wallet, sessions, and the account a session belongs to. The module's public surface. */
import { Session } from './entities/session.entity.ts';
import { SiweNonce } from './entities/siwe-nonce.entity.ts';
import { User } from './entities/user.entity.ts';
import { Wallet } from './entities/wallet.entity.ts';

export * from './auth.contract.ts';
export { isAdminAddress } from './auth.admin.ts';
export { createIdentityPort, type IdentityPortDeps } from './auth.port.ts';
export {
    createIdentityService,
    type IdentityConfig,
    type ProfileRow,
    type SignedIn,
    type WalletProof
} from './auth.service.ts';
export { type Attestation } from './entities/wallet.entity.ts';
export { Session, SiweNonce, User, Wallet };

/** The module's entities, for the data source. */
export const AUTH_ENTITIES = [Session, SiweNonce, User, Wallet];
