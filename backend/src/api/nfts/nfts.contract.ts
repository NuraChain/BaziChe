/**
 * What the nfts module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export { nftItem, nftMark, nftPage, nftQuery } from './nfts.schema.ts';
export { type NftItem, type NftPage } from './nfts.types.ts';
export {
    NFT_ATTEMPTS_MOST,
    NFT_BATCH_MOST,
    NFT_COLLECTIONS,
    NFT_LIVE,
    NFT_LOST_AFTER_MS,
    NFT_SENDS_PER_PASS,
    NFT_STATES,
    type NftCollection,
    type NftState
} from './nfts.rules.ts';
