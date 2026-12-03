import { componentScope, createMemo, createSignal, For, h, onMount, useHead, useNavigate } from 'azerothjs';

import '../../../shared/icons/all.ts';
import LanguageSwitch from '../../../shared/ui/language-switch.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { shrinkPicture } from '../../../shared/lib/picture.ts';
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
 * Where somebody who is not signed in lands: a face, a name, and they are in.
 *
 * Start makes a browser wallet (the key this browser keeps, `lib/browser-wallet.ts`) and writes the name
 * and the chosen face as its profile, through the same upload and profile routes the profile
 * sheet uses, so nothing about an account made here differs from one made at `/sign-in`. A browser
 * that already holds a key resumes that account and renames it: the key is the account.
 *
 * Load account goes to `/sign-in`, which is where a wallet app, a wallet file and the wallet this
 * browser already holds are all offered.
 *
 * The look is daisyUI's `night` theme, which the page turns on for itself with `data-theme`: the
 * plugin in `shared/styles/styles.css` builds no other theme and makes none the default, so the
 * rest of the app keeps its own colours. Its classes carry the `daisy-` prefix.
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
        let picker: HTMLInputElement | undefined;

        /** Shrinks a picture from the device as soon as it is chosen, so the avatar shows what will be kept. */
        const pick = async (event: Event) =>
        {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];

            input.value = '';

            if (file === undefined)
            {
                return;
            }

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

                account.adoptWallet(established);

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

        /**
         * One face to choose. A native radio laid over the avatar, so the arrow keys move along the row on
         * their own; the avatar only shows which one is chosen, with the primary ring and a check.
         */
        const choice = (one: () => Face, index: () => number) =>
            h('label',
                {
                    class: 'group/face relative cursor-pointer',
                    'data-on': () => face() === one() ? '' : undefined
                },
                h('input', {
                    type: 'radio',
                    name: 'face',
                    value: () => one(),
                    class: 'peer absolute inset-0 z-1 m-0 size-full cursor-pointer opacity-0',
                    checked: () => face() === one(),
                    onChange: () =>
                    {
                        setFace.set(one());
                        setUnreadable.set(false);
                    },
                    'aria-label': () => locale.t('onboarding.faceN', { number: index() + 1 })
                }),
                // daisyUI rounds and clips only a <div> inside an avatar, and a label may hold no <div>, so this
                // span clips itself.
                h('span', { class: 'daisy-avatar', 'aria-hidden': 'true' },
                    h('span',
                        {
                            class: [
                                'block aspect-square w-16 overflow-hidden rounded-full ring-2 ring-base-content/15 ring-offset-2 ring-offset-base-200',
                                'transition-[scale,box-shadow] duration-(--duration-ui) ease-ui',
                                'group-hover/face:ring-base-content/40 group-data-on/face:scale-105 group-data-on/face:ring-primary',
                                // Pressed wins over chosen, so a press on the chosen face still gives way under the finger.
                                'group-active/face:scale-95! group-active/face:duration-(--duration-fast)!',
                                'group-has-[:focus-visible]/face:outline-2 group-has-[:focus-visible]/face:outline-offset-6 group-has-[:focus-visible]/face:outline-primary'
                            ].join(' ')
                        },
                        h('img', { class: 'size-full object-cover', src: () => pictureSrc(one()), alt: '', width: 512, height: 512, decoding: 'async', draggable: 'false' }))),
                h('span',
                    {
                        class: [
                            'pointer-events-none absolute -end-1 -top-1 grid size-6 place-items-center rounded-full',
                            'bg-primary text-primary-content ring-2 ring-base-200',
                            'scale-50 opacity-0 transition-[opacity,scale] duration-(--duration-ui) ease-pop',
                            'group-data-on/face:scale-100 group-data-on/face:opacity-100'
                        ].join(' '),
                        'aria-hidden': 'true'
                    },
                    Icon({ name: 'selected', size: 14, class: 'stroke-3' })));

        return h('div',
            {
                'data-theme': 'night',
                class: [
                    'flex min-h-dvh flex-col bg-base-100 text-base-content',
                    // One focus colour for the whole page: whatever is being used is outlined in primary. The
                    // name field is outlined by daisyUI around its label, so it takes primary there, not on the input.
                    '[&_:focus-visible:not(input)]:outline-2! [&_:focus-visible:not(input)]:outline-offset-2! [&_:focus-visible:not(input)]:outline-primary!',
                    '[&_.daisy-input:focus-within]:outline-primary! [&_.daisy-input:focus-within]:border-base-content/20!',
                    // A faint wash of the theme's primary from above, so the page is not one flat colour.
                    'bg-[radial-gradient(60rem_28rem_at_50%_-8rem,color-mix(in_oklab,var(--color-primary)_20%,transparent),transparent_70%)]'
                ].join(' ')
            },
            // The language picker is the app's own select in its daisyUI look, so it and its list match the page.
            h('div',
                {
                    class: [
                        'flex justify-end rtl:justify-start bg-transparent pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]',
                        'pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]'
                    ].join(' ')
                },
                LanguageSwitch({ iconOnly: true, look: 'daisy' })),

            h('main',
                {
                    id: 'main',
                    class: [
                        'mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6',
                        'px-4 pt-4 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]',
                        '[@media(min-height:46rem)]:justify-center [@media(min-height:46rem)]:pt-0'
                    ].join(' ')
                },
                h('h1', { class: 'sr-only' }, () => locale.t('onboarding.title')),

                // The emblem over the wordmark, one drawing in the brand's own colours.
                h('img', {
                    class: 'h-auto w-40',
                    src: '/images/onboarding.svg',
                    alt: () => locale.t('brand.name'),
                    width: 290,
                    height: 233,
                    decoding: 'async',
                    draggable: 'false'
                }),

                h('div', { class: 'daisy-card w-full border border-base-content/10 bg-base-200 shadow-xl' },
                    h('form',
                        {
                            class: 'daisy-card-body items-center gap-6',
                            novalidate: true,
                            onSubmit: (event: Event) => void start(event)
                        },
                        // The large avatar shows the face that will be kept; only its camera button is read out.
                        h('div', { class: 'relative motion-safe:animate-arrive' },
                            h('div', { class: 'daisy-avatar', 'aria-hidden': 'true' },
                                h('div', { class: 'w-36 rounded-full ring-4 ring-primary ring-offset-4 ring-offset-base-200' },
                                    h('img', {
                                        src: () =>
                                        {
                                            const chosen = face();
                                            const mine = own();
                                            return chosen === 'own' && mine !== null ? mine.preview : pictureSrc(chosen === 'own' ? FACES[0] : chosen);
                                        },
                                        alt: '',
                                        width: 512,
                                        height: 512,
                                        decoding: 'async',
                                        draggable: 'false'
                                    }))),
                            h('input', {
                                ref: (element: HTMLInputElement) => picker = element,
                                type: 'file',
                                // Named types, not image/*: an iPhone then hands over a JPEG instead of a HEIC no browser here can draw.
                                accept: 'image/png,image/jpeg,image/webp',
                                class: 'hidden',
                                tabindex: '-1',
                                onChange: (event: Event) => void pick(event)
                            }),
                            h('button',
                                {
                                    type: 'button',
                                    class: 'daisy-btn daisy-btn-circle daisy-btn-neutral absolute -end-1 -bottom-1 shadow-lg',
                                    disabled: () => busy(),
                                    'aria-label': () => locale.t('onboarding.upload'),
                                    onClick: () => picker?.click()
                                },
                                Icon({ name: 'camera', size: 18 }))),

                        h('fieldset', { class: 'm-0 flex min-w-0 justify-center gap-4 border-0 p-0' },
                            h('legend', { class: 'sr-only' }, () => locale.t('onboarding.face')),
                            For({ each: [...FACES], key: (one) => one, children: choice })),

                        h('p',
                            { class: 'm-0 -mt-3 text-center text-ui-xs text-error', role: 'alert', hidden: () => !unreadable() },
                            () => unreadable() ? locale.t('profile.pictureFailed') : ''),

                        h('div', { class: 'flex w-full flex-col gap-1.5' },
                            h('div', { class: 'flex flex-wrap items-baseline gap-x-2' },
                                h('label', { class: 'text-ui-base font-semibold', for: 'ob-name' }, () => locale.t('onboarding.name')),
                                h('p', { id: 'ob-name-hint', class: 'm-0 text-ui-xs text-base-content/60' }, () => locale.t('onboarding.nameHint'))),
                            // daisyUI styles the box that holds the input, so the icon sits inside the field.
                            h('label',
                                {
                                    class: () => ['daisy-input daisy-input-lg w-full', refused() ? 'daisy-input-error' : ''].filter(Boolean).join(' ')
                                },
                                Icon({ name: 'person', size: 20, class: 'shrink-0 opacity-60' }),
                                h('input', {
                                    id: 'ob-name',
                                    class: 'grow text-ui-input',
                                    ref: (element: HTMLInputElement) => field = element,
                                    type: 'text',
                                    name: 'name',
                                    autocomplete: 'nickname',
                                    spellcheck: 'false',
                                    enterkeyhint: 'go',
                                    maxlength: NAME_MOST,
                                    required: true,
                                    placeholder: () => locale.t('onboarding.namePlaceholder'),
                                    value: () => name(),
                                    'aria-invalid': () => refused() ? 'true' : undefined,
                                    'aria-describedby': () => refused() ? 'ob-name-refused ob-name-hint' : 'ob-name-hint',
                                    onInput: (event: Event) => setName.set((event.currentTarget as HTMLInputElement).value)
                                })),
                            h('p',
                                { id: 'ob-name-refused', class: 'm-0 text-ui-xs text-error', role: 'alert', hidden: () => !refused() },
                                () => refused() ? locale.t('onboarding.nameShort') : '')),

                        h('div', { class: 'flex w-full flex-col gap-2' },
                            // Start is the page's one primary action.
                            h('button',
                                {
                                    type: 'submit',
                                    class: 'group/start daisy-btn daisy-btn-primary daisy-btn-lg daisy-btn-block relative text-white',
                                    disabled: () => busy(),
                                    'aria-busy': () => busy() ? 'true' : undefined
                                },
                                h('span', { class: 'inline-flex items-center gap-1.5 group-aria-busy/start:invisible' },
                                    () => locale.t('onboarding.start'),
                                    // The arrow leans the way it points: right, or left in a right-to-left language.
                                    h('span', {
                                        class: [
                                            'inline-flex transition-[translate] duration-(--duration-ui) ease-ui',
                                            'group-hover/start:translate-x-1 rtl:group-hover/start:-translate-x-1'
                                        ].join(' ')
                                    }, Icon({ name: 'chevron-right', size: 20, class: 'icon-flip' }))),
                                h('span', { class: 'daisy-loading daisy-loading-spinner absolute', hidden: () => !busy() })),

                            h('button',
                                {
                                    type: 'button',
                                    class: 'daisy-btn daisy-btn-ghost daisy-btn-block',
                                    disabled: () => busy(),
                                    onClick: () => navigate('/sign-in')
                                },
                                () => locale.t('onboarding.load'))),

                        h('div',
                            { class: 'daisy-alert daisy-alert-error daisy-alert-soft w-full', role: 'alert', hidden: () => !failed() },
                            () => failed() ? locale.t('onboarding.failed') : '')))));
    });
}
