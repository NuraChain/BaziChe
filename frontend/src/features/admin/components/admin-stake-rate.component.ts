import { createResource, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { STAKE_STEP_WEI } from '../../../../../backend/src/contract.ts';
import { client } from '../../../shared/api/api.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { amountOf, nuraOf } from '../../wallet/lib/nura.ts';
import { whyStaffRefused } from '../lib/staff-words.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import ReasonSheet from './reason-sheet.component.ts';

/** Well past any stake: this only bounds what can be typed, the vault's own ceiling still bounds a table. */
const RATE_MOST = (10n ** 30n).toString();

/** What a dollar is in NURA, for the shortcuts on the screen that opens a paid table. */
export default function AdminStakeRate()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const overlay = useOverlay();

        const read = createResource(() => client.admin.stakeRate(), { name: 'admin.rate' });
        const [typed, setTyped] = createSignal('');
        const [told, setTold] = createSignal(null as string | null);
        const held = createMemo(() => read.data() ?? null);
        const waiting = createMemo(() => held() === null && read.error() === null);
        const failed = createMemo(() => held() === null && read.error() !== null);
        const shown = createMemo(() => held() !== null);
        const set = createMemo(() => held()?.usd !== undefined);
        const now = createMemo(() =>
        {
            const heldNow = held();
            return heldNow?.usd === undefined ? '' : locale.n(nuraOf(heldNow.usd), { maximumFractionDigits: 4 });
        });
        const standing = createMemo(() => set() ? locale.t('admin.rate.now', { amount: now() }) : locale.t('admin.rate.none'));
        const change = async (usd: string | null) =>
        {
            const asked = usd === null
                ? locale.t('admin.rate.askOff')
                : locale.t('admin.rate.ask', { amount: locale.n(nuraOf(usd), { maximumFractionDigits: 4 }) });
            const reason = await overlay.open(ReasonSheet, { title: asked, confirm: locale.t(usd === null ? 'admin.rate.off' : 'admin.rate.save'), destructive: usd === null }, { label: locale.t('admin.rate.title') }).closed;

            if (typeof reason !== 'string')
            {
                return;
            }

            if (await attempt(client.admin.setStakeRate({ input: { ...(usd === null ? {} : { usd }), reason } }), locale.t('admin.rate.done'), whyStaffRefused))
            {
                setTyped.set('');
            }

            await read.refetch();
        };

        const save = () =>
        {
            const wei = amountOf(typed(), STAKE_STEP_WEI.toString(), RATE_MOST);

            if (wei === null)
            {
                setTold.set(locale.t('admin.rate.bad'));
                return;
            }

            void change(wei);
        };

        return h('section', { class: 'flex flex-col gap-4', 'aria-labelledby': 'admin-rate' },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { id: 'admin-rate', class: 'title text-ui-2xl text-text' }, () => locale.t('admin.rate.title')),
                h('p', { class: 'text-ui-md text-muted' }, () => locale.t('admin.rate.lead'))
            ),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 2; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({ get error() { return read.error(); }, compact: true, onRetry: () => void read.refetch() })
            }),
            Show({
                get when() { return shown(); },
                children: () => h('div',
                    { class: 'flex flex-col gap-3 rounded-panel border border-line bg-field p-4', 'data-rate': true },
                    h('p', { class: 'text-ui-sm font-semibold text-text', 'data-rate-now': true }, () => standing()),
                    Field({
                        id: 'admin-rate-amount',
                        get label() { return locale.t('admin.rate.label'); },
                        get hint() { return locale.t('vault.amountHint'); },
                        get error() { return told(); },
                        children: () => h('div', { class: 'flex flex-wrap items-center gap-2' },
                            Input({
                                id: 'admin-rate-amount',
                                class: 'min-w-40 flex-1',
                                get value() { return typed(); },
                                inputmode: 'decimal',
                                autocomplete: 'off',
                                enterkeyhint: 'send',
                                get invalid() { return told() !== null; },
                                get describedBy()
                                {
                                    return told() !== null ? 'admin-rate-amount-error' : 'admin-rate-amount-hint';
                                },
                                onInput: (value) =>
                                {
                                    setTyped.set(value);
                                    setTold.set(null);
                                },
                                get onEnter() { return save; }
                            }),
                            Button({
                                variant: 'outline',
                                get onClick() { return save; },
                                children: () => locale.t('admin.rate.save')
                            }),
                            Show({
                                get when() { return set(); },
                                children: () => Button({
                                    variant: 'destructive-ghost',
                                    onClick: () => void change(null),
                                    children: () => locale.t('admin.rate.off')
                                })
                            })
                        )
                    })
                )
            })
        );
    });
}
