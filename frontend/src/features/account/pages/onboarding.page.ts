import { componentScope, createMemo, createSignal, For, h, onMount, useHead, useNavigate } from 'azerothjs';

import '../../../shared/icons/all.ts';
import LanguageSwitch from '../../../shared/ui/language-switch.component.ts';
import LiquidGlass from '../../../shared/ui/liquid-glass.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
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

/** A face on nothing, framed to sit inside one of the discs in `public/onboarding`. */
const faceSrc = (face: Face) => `/faces/${ face }.webp`;

/** The same face on the disc's blue, filling its square: the picture the new profile keeps. */
const pictureSrc = (face: Face) => `/faces/picture/${ face }.webp`;

/** A piece of the screen's artwork from `public/onboarding`. It says nothing a reader needs. */
const art = (name: string, look: string) =>
    h('img', { class: look, src: `/onboarding/${ name }.svg`, alt: '', decoding: 'async', draggable: 'false' });

/** A glow, drawn a tenth wider than its disc on every side. */
const HALO = 'absolute -top-[10%] -left-[10%] size-[120%] max-w-none';

/** The disc, the face and the rim each fill the avatar's square. */
const FILL = 'absolute inset-0 size-full';

/**
 * Aceternity's Liquid Glass App Chrome, in its dark look: the name field is its top bar and the
 * language picker its tab bar, with the same lens and tint, in the source's dark-mode neutral-900.
 * Where a browser cannot bend light the glass is frosted, or solid for a viewer who asked for less
 * transparency, both in the source's dark colours.
 */
const GLASS_FALLBACK = { tone: 'dark' as const, simpleClass: 'bg-neutral-900/60', opaqueClass: 'bg-neutral-900' };
const GLASS_BAR = { ...GLASS_FALLBACK, radius: 28, bevelDepth: 12, scale: 36, tint: 0.35 };
const GLASS_PILL = { ...GLASS_FALLBACK, bevelDepth: 10, scale: 28, aberration: 2, tint: 0.55 };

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
 * The look is the designer's (`frontend/Baziche-Onboarding-Assets`), drawn on a phone 316 wide with
 * 282 of it for the column. The column here is measured in container units against that, so the
 * avatar and the sweep behind it keep the drawing's proportions on any phone.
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
            }
            catch
            {
                // Not a picture this browser can read: the face already chosen stays.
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
         * One face to choose. A native radio, so the arrow keys move along the row on their own. The dark
         * disc is always there; the lit disc, its glow and the badge fade in over it while it is chosen.
         * The face is cut to the inside of whichever disc shows, and the rim is laid over its edge.
         */
        const choice = (one: () => Face, index: () => number) =>
            h('label',
                {
                    class: 'group/face relative aspect-square w-[calc((100cqw-1.5rem)*0.21)] cursor-pointer',
                    'data-on': () => face() === one() ? '' : undefined
                },
                h('input', {
                    type: 'radio',
                    name: 'face',
                    value: () => one(),
                    class: 'peer absolute inset-0 z-1 m-0 size-full cursor-pointer opacity-0',
                    checked: () => face() === one(),
                    onChange: () => setFace.set(one()),
                    'aria-label': () => locale.t('onboarding.faceN', { number: index() + 1 })
                }),
                h('span',
                    {
                        class: [
                            'pointer-events-none absolute inset-0 rounded-full',
                            'transition-[scale,filter] duration-(--duration-ui) ease-ui',
                            'group-hover/face:brightness-115 group-data-on/face:scale-106 group-data-on/face:brightness-100',
                            // Pressed wins over chosen, so a press on the chosen face still gives way under the finger.
                            'group-active/face:scale-94! group-active/face:brightness-90! group-active/face:duration-(--duration-fast)!',
                            'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-night-ink'
                        ].join(' '),
                        'aria-hidden': 'true'
                    },
                    art('idle-disc', FILL),
                    art('idle-rim', `${ FILL } transition-opacity duration-(--duration-ui) ease-ui group-data-on/face:opacity-0`),
                    h('span', { class: 'absolute inset-0 opacity-0 transition-opacity duration-(--duration-ui) ease-ui group-data-on/face:opacity-100' },
                        art('selected-glow', HALO),
                        art('selected-disc', FILL)),
                    h('img', {
                        class: [
                            `${ FILL } [clip-path:circle(48.7%)] transition-[clip-path] duration-(--duration-ui) ease-ui`,
                            'group-data-on/face:[clip-path:circle(46.7%)]'
                        ].join(' '),
                        src: () => faceSrc(one()),
                        alt: '',
                        width: 400,
                        height: 400,
                        decoding: 'async',
                        draggable: 'false'
                    }),
                    art('selected-rim', `${ FILL } opacity-0 transition-opacity duration-(--duration-ui) ease-ui group-data-on/face:opacity-100`),
                    h('span',
                        {
                            class: [
                                'absolute -end-[3%] -top-[3%] grid size-[33%] place-items-center rounded-full',
                                'border-2 border-night bg-[linear-gradient(180deg,#4A8DFF_0%,#1F5FEA_100%)] text-white',
                                'scale-50 opacity-0 transition-[opacity,scale] duration-(--duration-ui) ease-pop',
                                'group-data-on/face:scale-100 group-data-on/face:opacity-100'
                            ].join(' ')
                        },
                        Icon({ name: 'selected', size: 14, class: 'stroke-3' }))));

        return h('div', { class: 'relative isolate flex min-h-dvh flex-col overflow-hidden bg-night text-night-ink [color-scheme:dark]' },
            // The wallpaper, in its layers: the night stretched to the screen, the stars at the size they
            // were drawn, and the two arcs kept to their own corners whatever the screen's shape.
            h('div', { class: 'pointer-events-none absolute inset-0 -z-1', 'aria-hidden': 'true' },
                art('base', `${ FILL } object-fill`),
                h('span', { class: 'absolute inset-0 bg-[url(/onboarding/specks.svg)] bg-size-[19.75rem_43.5rem] bg-top' }),
                art('arc-top', 'absolute top-0 left-0 w-[min(45.6vw,12rem)] max-w-none sm:w-[19rem] lg:w-[26rem]'),
                art('arc-bottom', 'absolute right-0 bottom-0 w-[min(57.6vw,15rem)] max-w-none sm:w-[24rem] lg:w-[33rem]')),

            h('div',
                {
                    class: [
                        'flex justify-end rtl:justify-start pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]',
                        'pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]'
                    ].join(' ')
                },
                LiquidGlass({
                    ...GLASS_PILL,
                    class: 'w-36 brightness-160 shadow-[0_6px_20px_rgb(0_0_0/0.30),0_0_0_1px_rgb(255_255_255/0.08),inset_0_1px_0_rgb(255_255_255/0.15)]',
                    children: LanguageSwitch({ look: 'glass' })
                })),

            h('main',
                {
                    id: 'main',
                    class: [
                        '@container mx-auto flex w-full max-w-[27rem] flex-1 flex-col items-center',
                        'px-5 pt-5 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]',
                        '[@media(min-height:46rem)]:justify-center [@media(min-height:46rem)]:pt-0'
                    ].join(' ')
                },
                h('h1', { class: 'sr-only' }, () => locale.t('onboarding.title')),

                // The emblem over the wordmark, one drawing. It lives in `public/images`, not `public/onboarding`,
                // because `tools/art/onboarding.mjs` empties that folder each time it cuts the screen's art.
                h('img', {
                    class: 'h-auto w-40 max-w-[45cqw]',
                    src: '/images/onboarding.svg',
                    alt: () => locale.t('brand.name'),
                    width: 290,
                    height: 195,
                    decoding: 'async',
                    draggable: 'false'
                }),

                // The large avatar, with the wallpaper's sweep passing behind it. The sweep is a phone's
                // width and is drawn running off both its edges, so where the column is narrower than the
                // screen its ends fade instead of stopping.
                // Every drawing here has an empty alt; only the camera button is read out.
                h('div', { class: 'relative mt-9 grid w-full place-items-center' },
                    art('sweep', [
                        'pointer-events-none absolute top-1/2 left-1/2 -z-1 w-[calc(100cqw+2.5rem)] max-w-none',
                        '-translate-x-1/2 -translate-y-[58.7%]',
                        'min-[27rem]:mask-x-from-80% min-[27rem]:mask-x-to-100%'
                    ].join(' ')),
                    h('div', { class: 'relative size-[47.5cqw] motion-safe:animate-arrive' },
                        art('hero-glow', HALO),
                        art('hero-disc', FILL),
                        h('img', {
                            class: `${ FILL } object-cover [clip-path:circle(46.4%)]`,
                            src: () =>
                            {
                                const chosen = face();
                                const mine = own();
                                return chosen === 'own' && mine !== null ? mine.preview : faceSrc(chosen === 'own' ? FACES[0] : chosen);
                            },
                            alt: '',
                            width: 400,
                            height: 400,
                            decoding: 'async',
                            draggable: 'false'
                        }),
                        art('hero-rim', FILL),
                        h('input', {
                            ref: (element: HTMLInputElement) => picker = element,
                            type: 'file',
                            accept: 'image/*',
                            class: 'hidden',
                            tabindex: '-1',
                            onChange: (event: Event) => void pick(event)
                        }),
                        h('button',
                            {
                                type: 'button',
                                class: [
                                    'absolute end-[4%] bottom-[4%] grid size-[24%] cursor-pointer place-items-center rounded-full',
                                    'border-2 border-night bg-[linear-gradient(180deg,#4A8DFF_0%,#1F5FEA_100%)] text-white',
                                    'shadow-[0_4px_14px_rgb(31_95_234/45%)] transition-[scale,filter] duration-(--duration-fast) ease-ui',
                                    'hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50',
                                    'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-night-ink'
                                ].join(' '),
                                disabled: () => busy(),
                                'aria-label': () => locale.t('onboarding.upload'),
                                onClick: () => picker?.click()
                            },
                            Icon({ name: 'camera', size: 18 })))),

                h('form', { class: 'mt-4 flex w-full flex-col', novalidate: true, onSubmit: (event: Event) => void start(event) },
                    h('fieldset', { class: 'm-0 flex min-w-0 justify-center gap-2 border-0 p-0' },
                        h('legend', { class: 'sr-only' }, () => locale.t('onboarding.face')),
                        For({ each: [...FACES], key: (one) => one, children: choice })),

                    h('div', { class: 'mt-9 flex flex-col' },
                        h('div', { class: 'flex flex-wrap items-baseline gap-x-2' },
                            h('label', { class: 'text-ui-base font-semibold', for: 'ob-name' }, () => locale.t('onboarding.name')),
                            h('p', { id: 'ob-name-hint', class: 'm-0 text-ui-xs text-night-soft' }, () => locale.t('onboarding.nameHint'))),
                        // The glass clips what overflows it, so the focus and refused rings are drawn inside the edge.
                        LiquidGlass({
                            ...GLASS_BAR,
                            class: 'mt-1.5 h-14 shadow-[0_4px_20px_rgb(0_0_0/0.25),0_0_0_1px_rgb(255_255_255/0.08),inset_0_1px_0_rgb(255_255_255/0.12)]',
                            children: h('div',
                            {
                                class: [
                                    'flex h-full items-center gap-3 rounded-[28px] ps-5 pe-5',
                                    'transition-[background-color,box-shadow] duration-(--duration-ui) ease-ui',
                                    'hover:bg-white/[0.04]',
                                    'focus-within:shadow-[inset_0_0_0_2px_rgb(59_130_246/55%)]',
                                    'data-refused:shadow-[inset_0_0_0_2px_var(--color-night-refused)]'
                                ].join(' '),
                                'data-refused': () => refused() ? '' : undefined
                            },
                            Icon({ name: 'person', size: 20, class: 'shrink-0 text-neutral-400' }),
                            h('input', {
                                id: 'ob-name',
                                class: 'h-full min-w-0 flex-1 border-0 bg-transparent text-base font-medium text-white outline-none placeholder:text-neutral-400',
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
                            }))
                        }),
                        h('p',
                            { id: 'ob-name-refused', class: 'mt-2 mb-0 text-ui-xs text-night-refused', role: 'alert', hidden: () => !refused() },
                            () => refused() ? locale.t('onboarding.nameShort') : '')),

                    // Start is the same glass as the field, tinted blue so it stays the page's one strong choice.
                    // The glass clips what overflows it, so the button's focus ring is drawn inside the edge, and
                    // the lift and the press move the glass itself.
                    LiquidGlass({
                        ...GLASS_FALLBACK,
                        color: '59 130 246',
                        simpleClass: 'bg-blue-500/60',
                        opaqueClass: 'bg-blue-600',
                        radius: 30,
                        bevelDepth: 12,
                        scale: 36,
                        aberration: 2,
                        tint: 0.55,
                        class: [
                            // The glass buttons sit 60% brighter than the glass field, so they read as pressable.
                            'mt-5.5 h-[3.75rem] brightness-160',
                            'shadow-[0_8px_24px_rgb(21_138_255/35%),0_0_0_1px_rgb(255_255_255/0.15),inset_0_1px_0_rgb(255_255_255/0.4)]',
                            'transition-[translate,scale,box-shadow] duration-(--duration-fast) ease-ui',
                            'has-[button:hover:enabled]:-translate-y-0.5',
                            'has-[button:hover:enabled]:shadow-[0_12px_32px_rgb(21_138_255/55%),0_0_0_1px_rgb(255_255_255/0.22),inset_0_1px_0_rgb(255_255_255/0.5)]',
                            'has-[button:active:enabled]:translate-y-0 has-[button:active:enabled]:scale-[0.97]',
                            'has-[button:active:enabled]:shadow-[0_4px_12px_rgb(21_138_255/25%),0_0_0_1px_rgb(255_255_255/0.12),inset_0_1px_0_rgb(255_255_255/0.3)]'
                        ].join(' '),
                        children: h('button',
                            {
                                type: 'submit',
                                class: [
                                    'group/start relative grid size-full cursor-pointer place-items-center rounded-[30px] bg-transparent',
                                    'text-ui-lg font-bold text-white transition-[background-color] duration-(--duration-fast) ease-ui',
                                    'hover:bg-white/10 active:bg-white/5 disabled:cursor-progress',
                                    'focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_rgb(255_255_255/85%)]'
                                ].join(' '),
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
                            h('span', { class: 'absolute grid place-items-center', hidden: () => !busy() }, Spinner({})))
                    }),

                    h('button',
                        {
                            type: 'button',
                            class: [
                                // No surface at rest: a quiet second choice under Start, lit only under the pointer.
                                // A ghost: the shared `ghost` button, in the night colours.
                                'mt-3 h-12 cursor-pointer rounded-[1.4rem] bg-transparent',
                                'text-ui-base font-semibold text-night-soft',
                                'transition-[color,background-color,scale] duration-(--duration-ui) ease-ui',
                                'hover:bg-white/6 hover:text-night-ink',
                                'active:scale-[0.98] active:bg-white/10 active:text-night-ink',
                                'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-night-ink',
                                'disabled:cursor-not-allowed disabled:opacity-50'
                            ].join(' '),
                            disabled: () => busy(),
                            onClick: () => navigate('/sign-in')
                        },
                        () => locale.t('onboarding.load')),

                    h('p',
                        { class: 'mt-3.5 mb-0 text-center text-ui-sm text-night-refused', role: 'alert', hidden: () => !failed() },
                        () => failed() ? locale.t('onboarding.failed') : ''))));
    });
}
