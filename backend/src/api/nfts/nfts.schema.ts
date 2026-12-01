import { object, enumOf, number, boolean, array } from '@azerothjs/schema';
import { string } from '../../core/lib/wire.ts';

/**
 * What a page says of something its owner holds on NuraChain as a soulbound token: on its way, or
 * there, with the transaction that minted it for the explorer's link (docs/design/2026-11-02-nft-design.md).
 */
export const nftMark = object({
    state: enumOf(['minting', 'minted']),
    hash: string().optional()
});

export const nftItem = object({
    contract: string(),
    tokenId: string(),
    standard: enumOf(['erc721', 'erc1155']),
    amount: string(),
    collection: string(),
    name: string(),
    image: string()
});

export const nftPage = object({
    configured: boolean(),
    total: number(),
    items: array(nftItem)
});

export const nftQuery = object({ offset: string({ max: 6 }).optional(), limit: string({ max: 3 }).optional() });
