import type { Infer } from '@azerothjs/schema';
import type { nftItem, nftPage } from './nfts.schema.ts';

export type NftItem = Infer<typeof nftItem>;

export type NftPage = Infer<typeof nftPage>;
