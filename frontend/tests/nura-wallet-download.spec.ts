import { describe, expect, it } from 'vitest';

import { nuraWalletDownload, NURA_WALLET_RELEASES } from '../src/features/wallet/data/nura-wallet.ts';

describe('where to get Nura Wallet', () =>
{
    it('is the store or the installer for the device the page runs on', () =>
    {
        expect(nuraWalletDownload('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('https://apps.apple.com/us/app/nura-wallet/id6816536281');
        expect(nuraWalletDownload('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('https://apps.apple.com/us/app/nura-wallet/id6816536281');
        expect(nuraWalletDownload('Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe('https://play.google.com/store/apps/details?id=wallet.nurachain.net');
        expect(nuraWalletDownload('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('https://github.com/NuraChain/Wallet/releases/latest/download/Nura-Wallet-Windows-x64-setup.exe');
        expect(nuraWalletDownload('Mozilla/5.0 (X11; Linux x86_64)')).toMatch(/\.deb$/u);
    });

    it('is every release on a device with no build of its own yet', () =>
    {
        expect(nuraWalletDownload('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe(NURA_WALLET_RELEASES);
        expect(nuraWalletDownload('Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)')).toBe(NURA_WALLET_RELEASES);
    });
});
