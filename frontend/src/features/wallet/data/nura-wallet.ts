/**
 * Where to get Nura Wallet, platform by platform, exactly as nurachain.net lists them.
 *
 * Copied from the "Nura Wallet" part of https://nurachain.net rather than composed: a store link
 * guessed from a package name is a link that sends somebody to the wrong app. The APK and the
 * desktop installers are GitHub's `latest/download` links, so each points at the newest release
 * without this list changing. macOS is "coming soon" there, and is said so here.
 */
export interface NuraWalletLink
{
    id: string;

    /** A platform or store name, the same in every language. */
    platform: string;

    /** What the link fetches, when the platform alone does not say: an APK beside the store. */
    kind?: 'apk';

    /** The logo of the store or system, a file in public/images. */
    logo: string;

    url: string;
}

export const NURA_WALLET_LINKS: readonly NuraWalletLink[] = [
    { id: 'ios', platform: 'App Store', logo: '/images/app-store.svg', url: 'https://apps.apple.com/us/app/nura-wallet/id6816536281' },
    { id: 'android', platform: 'Google Play', logo: '/images/google-play.svg', url: 'https://play.google.com/store/apps/details?id=wallet.nurachain.net' },
    { id: 'apk', platform: 'Android', kind: 'apk', logo: '/images/android.svg', url: 'https://github.com/NuraChain/Wallet/releases/latest/download/Nura-Wallet-Android-universal.apk' },
    { id: 'chrome', platform: 'Chrome', logo: '/images/chrome.svg', url: 'https://chromewebstore.google.com/detail/nura-wallet/bpcanahgbjafkgflkfbjejipmigakopg' },
    { id: 'windows', platform: 'Windows', logo: '/images/windows11.svg', url: 'https://github.com/NuraChain/Wallet/releases/latest/download/Nura-Wallet-Windows-x64-setup.exe' },
    { id: 'linux', platform: 'Linux', logo: '/images/linux.svg', url: 'https://github.com/NuraChain/Wallet/releases/latest/download/Nura-Wallet-Linux-amd64.deb' }
];

/** Every build and architecture, for anybody whose platform is not one of the above. */
export const NURA_WALLET_RELEASES = 'https://github.com/NuraChain/Wallet/releases';

/** Listed on nurachain.net, without a link yet. */
export const NURA_WALLET_SOON: readonly string[] = ['macOS'];

const linkOf = (id: string) => NURA_WALLET_LINKS.find((link) => link.id === id)?.url ?? NURA_WALLET_RELEASES;

/**
 * Where to get Nura Wallet on the device this page runs on, from its user agent: the App Store on an
 * iPhone or iPad, Google Play on Android, the installer on Windows and Linux, and every release
 * anywhere else (a Mac, until its build is out).
 *
 * An iPad that asks for desktop pages says it is a Mac with a touch screen, so a Mac with touch points is an iPad.
 */
export function nuraWalletDownload(agent: string, touchPoints = 0)
{
    if (/iPhone|iPad|iPod/u.test(agent) || (/Macintosh/u.test(agent) && touchPoints > 1))
    {
        return linkOf('ios');
    }

    if (/Android/u.test(agent))
    {
        return linkOf('android');
    }

    if (/Windows/u.test(agent))
    {
        return linkOf('windows');
    }

    if (/Linux/u.test(agent) && !/CrOS/u.test(agent))
    {
        return linkOf('linux');
    }

    return NURA_WALLET_RELEASES;
}
