import { Link, untrack, createSignal, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { describedBy, focusFirstInvalid } from '../../../shared/lib/form.ts';
import { amountOf, explorerTx, nuraOf } from '../../wallet/lib/nura.ts';
import { shortAddress } from '../../wallet/lib/wallet.ts';
import { useDonations } from '../stores/donations.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Spinner from '../../../shared/ui/spinner.component.ts';
import '../../../locales/donate-catalogue.ts';

/**
 * NURA for a player of the game the reader watches: an amount, then the reader's own wallet sends
 * it to `ArcadeTips`, which passes the whole of it to the player there and then.
 *
 * An amount typed is questioned once the reader leaves the box with something in it, or presses
 * Send, never at each keystroke on its way to being right.
 */
export default function DonateSheet(props: OverlayProps & { match: string; to: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const donations = useDonations();
        const people = usePeople();
        const [chosen, setChosen] = createSignal('');
        const [typed, setTyped] = createSignal('');
        const [typing, setTyping] = createSignal(false);
        const [left, setLeft] = createSignal(false);
        const [tried, setTried] = createSignal(false);
        let sheet: HTMLElement | null = null;

        const figure = (wei: string) => locale.n(nuraOf(wei), { maximumFractionDigits: 4 });
        const person = createMemo(() => people.byHandle(props.to) ?? null);
        const name = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? props.to : personNow.displayName.split(' ')[0];
        });
        const held = createMemo(() => donations.state());
        const may = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.open ? heldNow.may : null;
        });
        const presets = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.open ? heldNow.presets : [];
        });
        const least = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.open ? heldNow.least : '0';
        });
        const most = createMemo(() =>
        {
            const heldNow = held();
            return heldNow !== null && heldNow.open ? heldNow.most : '0';
        });
        const written = createMemo(() => typing() ? amountOf(typed(), least(), most()) : null);
        const amount = createMemo(() => typing() ? written() ?? '' : chosen());
        const ready = createMemo(() => amount() !== '');
        const badTyping = createMemo(() => typing() && written() === null && (tried() || (left() && typed().trim() !== '')));
        const giving = createMemo(() => donations.giving());
        const mine = createMemo(() =>
        {
            const givingNow = giving();
            return givingNow !== null && givingNow.match === props.match && givingNow.to.toLowerCase() === props.to.toLowerCase();
        });
        const step = createMemo(() => mine() ? giving()!.step : null);
        const working = createMemo(() =>
        {
            const stepNow = step();
            return stepNow === 'preparing' || stepNow === 'wallet' || stepNow === 'chain';
        });
        const finished = createMemo(() => step() === 'done');
        const failed = createMemo(() => step() === 'failed');
        const elsewhere = createMemo(() =>
        {
            const givingNow = giving();
            return givingNow !== null && !mine() && (givingNow.step === 'preparing' || givingNow.step === 'wallet' || givingNow.step === 'chain');
        });
        const shown = createMemo(() => mine() ? giving()!.amount : amount());
        const stepWords = createMemo(() => { const stepNow = step(); return stepNow === 'wallet'
            ? locale.t('donate.step.wallet', { amount: figure(shown()), address: shortAddress(giving()?.from ?? '') })
            : locale.t(stepNow === 'chain' ? 'donate.step.chain' : 'donate.step.preparing'); });
        const link = createMemo(() =>
        {
            const givingNow = giving();
            return !mine() || givingNow!.hash === null || givingNow!.chainId === null
                ? null
                : explorerTx(givingNow!.chainId, givingNow!.hash);
        });
        const linked = createMemo(() => link() !== null);
        const doneWords = createMemo(() => locale.t('donate.step.done', { name: name(), amount: figure(shown()) }));
        const short = createMemo(() =>
        {
            const givingNow = giving();
            return failed() && givingNow!.said === 'donate.refused.donate-funds' && givingNow!.held !== null;
        });
        const shortWords = createMemo(() => locale.t('donate.short', { held: figure(giving()?.held ?? '0'), amount: figure(shown()) }));
        const plainFail = createMemo(() => failed() && !short());
        const failWords = createMemo(() => locale.t(giving()?.said ?? 'common.actionFailed'));
        const terms = createMemo(() => may() === 'donate-terms');
        const resting = createMemo(() => may() === 'donate-break');
        const choosing = createMemo(() => may() === 'yes' && !working() && !finished() && !elsewhere());
        const sendWords = createMemo(() => ready() ? locale.t('donate.send', { amount: figure(amount()) }) : locale.t('donate.sendSome'));
        const rangeWords = createMemo(() => locale.t('donate.otherHint', { least: figure(least()), most: figure(most()) }));
        const badWords = createMemo(() => locale.t('donate.otherBad', { least: figure(least()), most: figure(most()) }));
        onMount(() => {
            const unlisten = donations.listen();
            const offered = untrack(() => presets());

            if (offered.length > 1)
            {
                setChosen.set(offered[1]);
            }

            return () =>
            {
                unlisten();
                donations.forget();
            };
        });
        const pick = (wei: string) =>
        {
            setTyping.set(false);
            setChosen.set(wei);
        };

        const send = () =>
        {
            if (working())
            {
                return;
            }

            if (!ready())
            {
                setTried.set(true);
                focusFirstInvalid(sheet);
                return;
            }

            void donations.give(props.match, props.to, amount());
        };

        return h('div',
            { class: 'flex flex-col gap-4 p-4', 'data-donate': true, ref: (element: HTMLDivElement) => sheet = element },
            h('header', { class: 'flex items-center gap-3' },
                Avatar({ get person() { return person(); }, size: 'md' }),
                h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                    h('span', { class: 'truncate text-ui-lg font-semibold text-text', dir: 'auto' },
                        () => locale.t('donate.title', { name: name() })
                    ),
                    h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' },
                        '@',
                        () => person()?.handle ?? props.to
                    )
                ),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'ghost',
                    onClick: () => props.close()
                })
            ),
            h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('donate.lead')),
            Show({
                get when() { return terms(); },
                children: () => h('div', { class: 'flex flex-col gap-2 rounded-tile border border-line bg-sunk p-3' },
                    h('p', { class: 'text-ui-sm text-text' }, () => locale.t('donate.may.terms')),
                    Link({
                        to: '/app/me/wallet',
                        class: 'self-start text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                        onClick: () => props.close(),
                        children: () => locale.t('donate.toWallet')
                    })
                )
            }),
            Show({
                get when() { return resting(); },
                children: () => h('p', { class: 'rounded-tile border border-line bg-sunk p-3 text-ui-sm text-muted' },
                    () => locale.t('donate.refused.donate-break')
                )
            }),
            Show({
                get when() { return choosing(); },
                children: () => h('fieldset', { class: 'flex flex-col gap-3' },
                    h('legend', { class: 'mb-2 text-ui-sm font-semibold text-text' }, () => locale.t('donate.amount')),
                    h('ul', { class: 'grid grid-cols-3 gap-2' },
                        For({
                            get each() { return presets(); },
                            key: (wei) => wei,
                            children: (wei) => h('li', {},
                                h('button',
                                    {
                                        type: 'button',
                                        class: () => [
                                            'flex min-h-11 w-full cursor-pointer items-center justify-center gap-1 rounded-control border text-ui-md font-semibold transition-colors',
                                            !typing() && chosen() === wei()
                                                ? 'border-accent bg-accent-fill/15 text-text'
                                                : 'border-line bg-field text-muted hover:bg-raised'
                                        ].join(' '),
                                        'aria-pressed': () => !typing() && chosen() === wei(),
                                        'data-preset': () => wei(),
                                        onClick: () => pick(wei())
                                    },
                                    h('span', { class: 'tally' }, () => figure(wei())),
                                    ' NURA '
                                )
                            )
                        })
                    ),
                    h('button',
                        {
                            type: 'button',
                            class: 'min-h-11 cursor-pointer self-start text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                            'data-other': true,
                            'aria-pressed': () => typing(),
                            onClick: () => setTyping.set(true)
                        },
                        () => locale.t('donate.other')
                    ),
                    Show({
                        get when() { return typing(); },
                        children: () => h('div', { class: 'flex flex-col gap-1' },
                            Input({
                                id: 'donate-other',
                                get value() { return typed(); },
                                onInput: (value) => setTyped.set(value),
                                onBlur: () => setLeft.set(left() || typed().trim() !== ''),
                                inputmode: 'decimal',
                                autofocus: true,
                                get label() { return locale.t('donate.other'); },
                                get invalid() { return badTyping(); },
                                get describedBy()
                                {
                                    return describedBy('donate-other', badTyping() ? badWords() : null);
                                },
                                get onEnter() { return send; }
                            }),
                            Show({
                                get when() { return badTyping(); },
                                fallback: () => h('p', { id: 'donate-other-hint', class: 'text-ui-xs text-muted' },
                                    () => rangeWords()
                                ),
                                children: () => h('p',
                                    {
                                        id: 'donate-other-error',
                                        class: 'text-ui-xs font-medium text-danger',
                                        role: 'alert',
                                        'data-bad-amount': true
                                    },
                                    () => badWords()
                                )
                            })
                        )
                    })
                )
            }),
            Show({
                get when() { return elsewhere(); },
                children: () => h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('donate.busy'))
            }),
            Show({
                get when() { return working(); },
                children: () => h('div',
                    {
                        role: 'status',
                        class: 'flex items-start gap-3 rounded-tile border border-line bg-sunk p-3',
                        'data-give-step': () => step() ?? ''
                    },
                    Spinner({ get size() { return 16; } }),
                    h('div', { class: 'flex min-w-0 flex-col gap-1' },
                        h('p', { class: 'text-ui-sm text-text' }, () => stepWords()),
                        Show({
                            get when() { return linked(); },
                            children: () => h('a',
                                {
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    class: 'text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                                    href: () => link() ?? ''
                                },
                                () => locale.t('donate.step.transaction')
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return finished(); },
                children: () => h('div',
                    {
                        role: 'status',
                        class: 'flex items-start gap-3 rounded-tile border border-live/40 bg-live/10 p-3',
                        'data-give-step': 'done'
                    },
                    Icon({ name: 'check-circle', get size() { return 18; }, class: 'shrink-0 text-live' }),
                    h('div', { class: 'flex min-w-0 flex-col gap-1' },
                        h('p', { class: 'text-ui-sm font-semibold text-text' }, () => doneWords()),
                        Show({
                            get when() { return linked(); },
                            children: () => h('a',
                                {
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    class: 'text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                                    href: () => link() ?? ''
                                },
                                () => locale.t('donate.step.transaction')
                            )
                        })
                    )
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => h('div',
                    {
                        role: 'alert',
                        class: 'flex flex-col gap-2 rounded-tile border border-gold/40 bg-gold/10 p-3',
                        'data-give-step': 'failed'
                    },
                    Show({
                        get when() { return plainFail(); },
                        children: () => h('p', { class: 'text-ui-sm text-text' }, () => failWords())
                    }),
                    Show({
                        get when() { return short(); },
                        children: () => [
                            h('p', { class: 'text-ui-sm text-text' }, () => shortWords()),
                            h('a',
                                {
                                    target: '_blank',
                                    rel: 'noopener noreferrer',
                                    class: 'self-start text-ui-sm font-semibold text-accent underline-offset-2 hover:underline',
                                    href: NURA_CHAIN.site
                                },
                                () => locale.t('donate.getNura')
                            )
                        ]
                    })
                )
            }),
            Show({
                get when() { return choosing(); },
                children: () => Button({
                    variant: 'primary',
                    size: 'lg',
                    block: true,
                    leading: 'coins',
                    get onClick() { return send; },
                    children: () => sendWords()
                })
            })
        );
    });
}
