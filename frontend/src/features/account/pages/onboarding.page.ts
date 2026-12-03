import { componentScope, createMemo, createSignal, onMount, useHead, useNavigate } from 'azerothjs';

import type { Account } from '../../../shared/api/api.ts';

import '../../../shared/icons/all.ts';
import { shrinkPicture } from '../../../shared/lib/picture.ts';
import Action from '../../../shared/ui/action.ts';
import Alert from '../../../shared/ui/alert.ts';
import Card from '../../../shared/ui/card.ts';
import Img from '../../../shared/ui/img.ts';
import LanguageSwitch from '../../../shared/ui/language-switch.ts';
import PictureChoices from '../../../shared/ui/picture-choices.ts';
import PicturePicker from '../../../shared/ui/picture-picker.ts';
import Screen from '../../../shared/ui/screen.ts';
import Stack from '../../../shared/ui/stack.ts';
import TextField from '../../../shared/ui/text-field.ts';
import '../../../locales/app-catalogue.ts';
import { useAccount } from '../stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../../wallet/stores/wallet.store.ts';

/** The starter faces in `public/faces`, cut by `tools/art/onboarding.mjs`. The first is chosen to begin with. */
export const FACES = ['hoodie', 'white-hoodie'] as const;

type Face = typeof FACES[number];

/** A name short enough for a seat plate at the table, and long enough to be told apart. */
export const NAME_LEAST = 3;
export const NAME_MOST = 16;

/** A face on the disc's blue, filling its square: what the avatars show, and the picture the new profile keeps. */
const pictureSrc = (face: Face) => `/faces/picture/${ face }.webp`;

/**
 * Whether an account was set up before: it has a picture, or a name other than the short address the
 * server gives a wallet the first time it signs in (`0x1234…abcd`). One made here always has both.
 */
export const setUp = (account: Account) =>
{
    const address = account.address ?? '';

    return account.avatar !== undefined || account.displayName !== `${ address.slice(0, 6) }…${ address.slice(-4) }`;
};

/**
 * Where somebody who is not signed in lands: a face, a name, and they are in.
 *
 * Start makes a browser wallet (the key this browser keeps, `lib/browser-wallet.ts`) and writes the name
 * and the chosen face as its profile, through the same upload and profile routes the profile
 * sheet uses, so nothing about an account made here differs from one made at `/sign-in`.
 *
 * One browser is one account. The key is kept until the browser's data is cleared, signing out
 * included, so a browser that already holds one never makes another: Start signs that account back
 * in, leaving its name and picture as they were. Only an account the key made but never set up (the
 * page was left before its profile was written) is given the name and face chosen here.
 *
 * The page does not sign that account in by itself as it opens: a sign-out lands here, and it has
 * to stay signed out until the person presses Start.
 *
 * Load account goes to `/sign-in`, which is where a wallet app, a wallet file and the wallet this
 * browser already holds are all offered.
 *
 * The page is built only from `shared/ui`'s pieces, in daisyUI's `night` theme, which `Screen`
 * turns on for itself: no element and no class of its own (the UI layer rule in `frontend-ui`).
 */
export default function OnboardingPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const wallet = useWallet();
        const { navigate } = useNavigate();

        // 'own' is a picture brought from the device, already squared and shrunk, kept in `own`.
        const [face, setFace] = createSignal<Face | 'own'>(FACES[0]);
        const [own, setOwn] = createSignal<{ data: string; preview: string } | null>(null);
        const [name, setName] = createSignal('');
        const [tried, setTried] = createSignal(false);
        const [busy, setBusy] = createSignal(false);
        const [failed, setFailed] = createSignal(false);
        const [unreadable, setUnreadable] = createSignal(false);

        const short = createMemo(() => name().trim().length < NAME_LEAST);
        const refused = createMemo(() => tried() && short());

        let field: HTMLInputElement | undefined;
        /** Shrinks a picture from the device as soon as it is chosen, so the avatar shows what will be kept. */
        const pick = async (file: File) =>
        {
            try
            {
                setOwn.set(await shrinkPicture(file));
                setFace.set('own');
                setUnreadable.set(false);
            }
            catch
            {
                // Not a picture this browser can read: the face already chosen stays, and the page says why.
                setUnreadable.set(true);
            }
        };

        useHead({ title: () => `${ locale.t('onboarding.title') } · ${ locale.t('brand.name') }` });

        /** The account this browser's key holds, signed back in and on to the app, if it was set up before. */
        const resumed = (established: Account) =>
        {
            account.adoptWallet(established);

            if (!setUp(established))
            {
                return false;
            }

            navigate('/app', { replace: true });
            return true;
        };

        onMount(() => wallet.start());

        const start = async (event: Event) =>
        {
            event.preventDefault();

            if (busy())
            {
                return;
            }

            setTried.set(true);
            setFailed.set(false);

            if (short())
            {
                field?.focus();
                return;
            }

            setBusy.set(true);

            try
            {
                const established = await wallet.connectInBrowser();

                if (established === null)
                {
                    setFailed.set(true);
                    return;
                }

                if (resumed(established))
                {
                    return;
                }

                const chosen = face();
                const mine = own();
                const data = chosen === 'own' && mine !== null
                    ? mine.data
                    : (await shrinkPicture(await fetch(pictureSrc(chosen === 'own' ? FACES[0] : chosen)).then((response) => response.blob()))).data;
                const avatar = await account.uploadAvatar(data);

                await account.setProfile({ displayName: name().trim(), bio: established.bio, avatar });
                navigate('/app', { replace: true });
            }
            catch
            {
                setFailed.set(true);
            }
            finally
            {
                setBusy.set(false);
            }
        };

        /** The face the avatar shows: the picture brought from the device, or the starter face chosen. */
        const shown = () =>
        {
            const chosen = face();
            const mine = own();

            return chosen === 'own' && mine !== null ? mine.preview : pictureSrc(chosen === 'own' ? FACES[0] : chosen);
        };

        return Screen({
            get title() { return locale.t('onboarding.title'); },
            corner: LanguageSwitch({ iconOnly: true, look: 'daisy' }),
            children: [
                // The emblem over the wordmark, one drawing in the brand's own colours.
                Img({ src: '/images/onboarding.svg', get alt() { return locale.t('brand.name'); }, width: 290, height: 233, size: 'md' }),

                Card({
                    onSubmit: (event) => void start(event),
                    children: [
                        PicturePicker({
                            get src() { return shown(); },
                            get label() { return locale.t('onboarding.upload'); },
                            get disabled() { return busy(); },
                            onPick: (file) => void pick(file)
                        }),

                        Stack({
                            gap: 3,
                            children: [
                                PictureChoices({
                                    name: 'face',
                                    get legend() { return locale.t('onboarding.face'); },
                                    items: FACES,
                                    get value() { return face(); },
                                    src: pictureSrc,
                                    label: (index) => locale.t('onboarding.faceN', { number: index + 1 }),
                                    onChange: (one) =>
                                    {
                                        setFace.set(one);
                                        setUnreadable.set(false);
                                    }
                                }),
                                Alert({ look: 'line', center: true, get show() { return unreadable(); }, get text() { return locale.t('profile.pictureFailed'); } })
                            ]
                        }),

                        TextField({
                            id: 'ob-name',
                            name: 'name',
                            icon: 'person',
                            get label() { return locale.t('onboarding.name'); },
                            get hint() { return locale.t('onboarding.nameHint'); },
                            get placeholder() { return locale.t('onboarding.namePlaceholder'); },
                            get error() { return refused() ? locale.t('onboarding.nameShort') : ''; },
                            get value() { return name(); },
                            onInput: (value) => setName.set(value),
                            maxlength: NAME_MOST,
                            autocomplete: 'nickname',
                            enterkeyhint: 'go',
                            ref: (element) => field = element
                        }),

                        Stack({
                            gap: 2,
                            children: [
                                // Start is the screen's one primary action, so it alone wears the silver aura.
                                Action({
                                    look: 'primary',
                                    size: 'lg',
                                    block: true,
                                    submit: true,
                                    aura: true,
                                    get busy() { return busy(); },
                                    children: () => locale.t('onboarding.start')
                                }),
                                Action({
                                    look: 'ghost',
                                    block: true,
                                    get disabled() { return busy(); },
                                    onClick: () => navigate('/sign-in'),
                                    children: () => locale.t('onboarding.load')
                                })
                            ]
                        }),

                        Alert({ look: 'box', get show() { return failed(); }, get text() { return locale.t('onboarding.failed'); } })
                    ]
                })
            ]
        });
    });
}
