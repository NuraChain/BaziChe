import { componentScope, createMemo, createSignal, For, h, onMount, useHead, useNavigate } from 'azerothjs';

import '../../../shared/icons/all.ts';
import BrandMark from '../../../shared/ui/brand-mark.component.ts';
import LanguageSwitch from '../../../shared/ui/language-switch.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { shrinkPicture } from '../../../shared/lib/picture.ts';
import '../../../locales/app-catalogue.ts';
import { useAccount } from '../stores/account.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useWallet } from '../../wallet/stores/wallet.store.ts';

/** The starter faces in `public/faces`, drawn by `tools/art/faces.mjs`. The first is chosen to begin with. */
export const FACES = ['hoodie', 'bob', 'glasses', 'bun'] as const;

type Face = typeof FACES[number];

/** A name short enough for a seat plate at the table, and long enough to be told apart. */
export const NAME_LEAST = 3;
export const NAME_MOST = 16;

const faceSrc = (face: Face) => `/faces/${ face }.png`;

/** The night sky behind everything: a scatter of stars and a blue glow high in the middle. */
const SKY = 'bg-[radial-gradient(1px_1px_at_12%_18%,rgb(255_255_255/55%)_50%,transparent_51%),radial-gradient(1px_1px_at_82%_9%,rgb(255_255_255/45%)_50%,transparent_51%),radial-gradient(1.5px_1.5px_at_68%_31%,rgb(160_196_255/60%)_50%,transparent_51%),radial-gradient(1px_1px_at_22%_47%,rgb(255_255_255/35%)_50%,transparent_51%),radial-gradient(1px_1px_at_91%_58%,rgb(255_255_255/40%)_50%,transparent_51%),radial-gradient(1.5px_1.5px_at_8%_72%,rgb(160_196_255/50%)_50%,transparent_51%),radial-gradient(1px_1px_at_54%_86%,rgb(255_255_255/35%)_50%,transparent_51%),radial-gradient(1px_1px_at_36%_12%,rgb(255_255_255/30%)_50%,transparent_51%),radial-gradient(90%_55%_at_50%_30%,rgb(29_78_216/22%),transparent_70%)]';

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
 */
export default function OnboardingPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const wallet = useWallet();
        const { navigate } = useNavigate();

        const [face, setFace] = createSignal<Face>(FACES[0]);
        const [name, setName] = createSignal('');
        const [tried, setTried] = createSignal(false);
        const [busy, setBusy] = createSignal(false);
        const [failed, setFailed] = createSignal(false);

        const short = createMemo(() => name().trim().length < NAME_LEAST);
        const refused = createMemo(() => tried() && short());

        let field: HTMLInputElement | undefined;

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

                const picture = await fetch(faceSrc(face())).then((response) => response.blob());
                const avatar = await account.uploadAvatar((await shrinkPicture(picture)).data);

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

        /** One face to choose. A native radio, so the arrow keys move along the row on their own. */
        const choice = (one: () => Face, index: () => number) =>
            h('label', { class: 'group relative aspect-square flex-[0_1_4.25rem] cursor-pointer' },
                h('input', {
                    type: 'radio',
                    name: 'face',
                    value: () => one(),
                    class: 'peer absolute inset-0 m-0 cursor-pointer opacity-0',
                    checked: () => face() === one(),
                    onChange: () => setFace.set(one()),
                    'aria-label': () => locale.t('onboarding.faceN', { number: index() + 1 })
                }),
                h('img', {
                    class: [
                        'pointer-events-none size-full rounded-full border-2 border-[rgb(132_168_255/25%)] opacity-72',
                        'transition-[opacity,border-color,box-shadow,scale] duration-(--duration-ui) ease-ui group-hover:opacity-100',
                        'peer-checked:scale-104 peer-checked:border-night-bright peer-checked:opacity-100',
                        'peer-checked:shadow-[0_0_0_3px_rgb(59_130_246/22%),0_0_22px_rgb(59_130_246/55%)]',
                        'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-night-ink'
                    ].join(' '),
                    src: () => faceSrc(one()),
                    alt: '',
                    width: 128,
                    height: 128,
                    decoding: 'async',
                    draggable: 'false'
                }),
                h('span',
                    {
                        class: [
                            'pointer-events-none absolute -end-0.5 -top-0.5 grid size-[1.375rem] scale-50 place-items-center rounded-full',
                            'border-2 border-night bg-night-blue text-white opacity-0',
                            'transition-[opacity,scale] duration-(--duration-ui) ease-pop peer-checked:scale-100 peer-checked:opacity-100'
                        ].join(' '),
                        'aria-hidden': 'true'
                    },
                    Icon({ name: 'selected', size: 14 })));

        /** A planet at the edge of the sky: a dark disc lit from one side. */
        const planet = 'absolute rounded-full bg-[radial-gradient(circle_at_30%_70%,#0B1B4A_0%,#071131_60%,#050C26_100%)]';

        return h('div', { class: 'relative isolate flex min-h-dvh flex-col overflow-hidden bg-night text-night-ink [color-scheme:dark]' },
            h('div', { class: `pointer-events-none absolute inset-0 -z-1 ${ SKY }`, 'aria-hidden': 'true' },
                h('span', {
                    class: [
                        planet,
                        '-top-[22rem] -right-[16rem] size-[30rem]',
                        'shadow-[inset_0_0_0_1.5px_rgb(111_168_255/55%),inset_18px_-18px_60px_-20px_rgb(59_130_246/55%),0_0_80px_-10px_rgb(59_130_246/45%)]'
                    ].join(' ')
                }),
                h('span', {
                    class: [
                        planet,
                        '-bottom-[26rem] -left-[8rem] size-[34rem]',
                        'shadow-[inset_0_0_0_1.5px_rgb(111_168_255/50%),inset_-24px_24px_70px_-24px_rgb(59_130_246/50%),0_0_90px_-10px_rgb(59_130_246/40%)]'
                    ].join(' ')
                })),

            h('div',
                {
                    class: [
                        'flex justify-end pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]',
                        'pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]'
                    ].join(' ')
                },
                LanguageSwitch({ class: 'w-36' })),

            h('main',
                {
                    id: 'main',
                    class: [
                        'mx-auto flex w-full max-w-[23rem] flex-1 flex-col items-center',
                        'px-6 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]',
                        '[@media(min-height:46rem)]:justify-center [@media(min-height:46rem)]:pt-0'
                    ].join(' ')
                },
                h('h1', { class: 'sr-only' }, () => locale.t('onboarding.title')),

                h('p', { class: 'm-0 flex items-center gap-3' },
                    h('img', {
                        class: 'size-11 drop-shadow-[0_0_14px_rgb(59_130_246/55%)]',
                        src: '/brand-chip.png',
                        alt: '',
                        width: 44,
                        height: 44,
                        decoding: 'async'
                    }),
                    BrandMark({ class: 'text-[1.625rem] text-night-ink [&_.text-accent]:text-night-ink' })),

                h('div', { class: 'relative mt-8 grid w-full place-items-center', 'aria-hidden': 'true' },
                    h('span', {
                        class: [
                            'absolute top-1/2 left-1/2 h-[38%] w-[150%] rounded-[50%] border-[1.5px] border-[rgb(111_168_255/35%)]',
                            'shadow-[0_0_24px_-4px_rgb(59_130_246/45%)] [transform:translate(-50%,-30%)_rotate(-12deg)]'
                        ].join(' ')
                    }),
                    h('img', {
                        class: [
                            'relative size-[9.5rem] rounded-full border-3 border-night-bright motion-safe:animate-arrive',
                            'shadow-[0_0_0_6px_rgb(59_130_246/14%),0_0_48px_4px_rgb(59_130_246/50%)]'
                        ].join(' '),
                        src: () => faceSrc(face()),
                        alt: '',
                        width: 256,
                        height: 256,
                        decoding: 'async'
                    })),

                h('form', { class: 'mt-7 flex w-full flex-col', novalidate: true, onSubmit: (event: Event) => void start(event) },
                    h('fieldset', { class: 'm-0 flex justify-between gap-2.5 border-0 p-0' },
                        h('legend', { class: 'sr-only' }, () => locale.t('onboarding.face')),
                        For({ each: [...FACES], key: (one) => one, children: choice })),

                    h('div', { class: 'mt-7 flex flex-col gap-2' },
                        h('label', { class: 'text-ui-base font-semibold', for: 'ob-name' }, () => locale.t('onboarding.name')),
                        h('div',
                            {
                                class: [
                                    'flex h-[3.125rem] items-center gap-3 rounded-[0.875rem] border border-[rgb(132_168_255/22%)] bg-white/5 px-4',
                                    'transition-[border-color,box-shadow] duration-(--duration-ui) ease-ui',
                                    'focus-within:border-night-bright focus-within:shadow-[0_0_0_3px_rgb(59_130_246/25%)]',
                                    'data-refused:border-night-refused'
                                ].join(' '),
                                'data-refused': () => refused() ? '' : undefined
                            },
                            Icon({ name: 'me', size: 20, class: 'shrink-0 text-night-faint' }),
                            h('input', {
                                id: 'ob-name',
                                class: 'h-full min-w-0 flex-1 border-0 bg-transparent text-base text-night-ink outline-none placeholder:text-night-faint',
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
                            { id: 'ob-name-refused', class: 'm-0 text-ui-xs text-night-refused', role: 'alert', hidden: () => !refused() },
                            () => refused() ? locale.t('onboarding.nameShort') : ''),
                        h('p', { id: 'ob-name-hint', class: 'm-0 text-ui-xs text-night-soft' }, () => locale.t('onboarding.nameHint'))),

                    h('button',
                        {
                            type: 'submit',
                            class: [
                                'group/start relative mt-7 grid h-14 cursor-pointer place-items-center rounded-[1.125rem]',
                                'border border-[rgb(160_196_255/55%)] bg-[linear-gradient(180deg,#4A8DFF_0%,#1F5FEA_100%)]',
                                'shadow-[inset_0_1px_0_rgb(255_255_255/35%),0_10px_32px_-8px_rgb(37_99_235/75%),0_0_0_1px_rgb(37_99_235/40%)]',
                                'text-ui-lg font-bold text-white transition-[scale,filter] duration-(--duration-fast) ease-ui',
                                'hover:brightness-108 active:scale-[0.985] disabled:cursor-progress',
                                'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-night-ink'
                            ].join(' '),
                            disabled: () => busy(),
                            'aria-busy': () => busy() ? 'true' : undefined
                        },
                        h('span', { class: 'inline-flex items-center gap-1.5 group-aria-busy/start:invisible' },
                            () => locale.t('onboarding.start'),
                            Icon({ name: 'chevron-right', size: 20, class: 'icon-flip' })),
                        h('span', { class: 'absolute grid place-items-center', hidden: () => !busy() }, Spinner({}))),

                    h('button',
                        {
                            type: 'button',
                            class: [
                                'mt-3.5 h-12 cursor-pointer rounded-2xl border border-[rgb(132_168_255/22%)] bg-white/5',
                                'text-ui-md font-semibold text-night-ink transition-colors duration-(--duration-ui) ease-ui',
                                'hover:border-[rgb(132_168_255/40%)] hover:bg-white/9',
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
