import { encodeAbiParameters, hashTypedData, keccak256, type Address, type Hex } from 'viem';

/**
 * The stake a player signs, and the hashes over it: pure, so the browser takes them through the
 * contract. vault.ts holds the rest of the vault, which talks to the chain and the server, and must
 * stay out of the client.
 */

export const STAKE_FIELDS = [
    { name: 'player', type: 'address' },
    { name: 'game', type: 'string' },
    { name: 'amount', type: 'uint256' },
    { name: 'feeBps', type: 'uint16' },
    { name: 'commit', type: 'bytes32' },
    { name: 'nonce', type: 'bytes32' },
    { name: 'deadline', type: 'uint64' }
] as const;

const DOMAIN_FIELDS = [
    { name: 'name', type: 'string' },
    { name: 'version', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'verifyingContract', type: 'address' }
] as const;

export interface Stake
{
    player: Address;
    game: string;
    amount: bigint;
    feeBps: number;
    commit: Hex;
    nonce: Hex;
    deadline: bigint;
}

export function commitOf(secret: Hex)
{
    return keccak256(encodeAbiParameters([{ type: 'bytes32' }], [secret]));
}

export function stakeDomain(chainId: number, vault: Address)
{
    return { name: 'ArcadeVault', version: '1', chainId, verifyingContract: vault } as const;
}

export function stakeDigest(chainId: number, vault: Address, stake: Stake)
{
    return hashTypedData({ domain: stakeDomain(chainId, vault), types: { Stake: STAKE_FIELDS }, primaryType: 'Stake', message: stake });
}

export function stakeTypedData(chainId: number, vault: Address, stake: Stake)
{
    return JSON.stringify({
        types: { EIP712Domain: DOMAIN_FIELDS, Stake: STAKE_FIELDS },
        primaryType: 'Stake',
        domain: stakeDomain(chainId, vault),
        message: { ...stake, amount: stake.amount.toString(), deadline: stake.deadline.toString() }
    });
}
