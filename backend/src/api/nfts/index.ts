/** NFTs: the tokens minted for looks and achievements, and reading them back from chain. The module's public surface. */
import { MinterChange } from './entities/minter-change.entity.ts';
import { NftToken } from './entities/nft-token.entity.ts';

export * from './nfts.contract.ts';
export { achievementMedal, achievementMetadata, lookMetadata, type NftMetadata } from './nfts.metadata.ts';
export { markOf, type NftMark, nftsOf, unlinked } from './nfts.read.ts';
export { createNftService, LEGENDARY, type NftService, type NftSweep } from './nfts.service.ts';
export {
    awardAchievement,
    burnLook,
    type Change,
    MinterNotGranted,
    mintLooks,
    settleSent,
    type TokenRow
} from './nfts.steps.ts';
export { MinterChange, NftToken };

/** The module's entities, for the data source. */
export const NFTS_ENTITIES = [MinterChange, NftToken];
