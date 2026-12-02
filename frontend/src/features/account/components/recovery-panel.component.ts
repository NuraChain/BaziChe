import { createSignal, createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useRecovery } from '../stores/recovery.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';

/**
 * The recovery phrase: making one, seeing it once, and using one.
 *
 * The phrase is shown exactly once and nothing here can bring it back. That is the honest shape of
 * the promise - a browser that could re-display it would be a browser holding it, and the whole
 * premise is that it lives only where the person put it.
 *
 * The copy says what it costs rather than what it saves. A backup phrase reads like free insurance
 * until somebody works out that whoever holds it reads everything, forever, with no way to take it
 * back; that sentence is on the screen before the button, not buried under it.
 */
export default function RecoveryPanel(props: { device?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const recovery = useRecovery();
        const toasts = useToasts();
        const [typed, setTyped] = createSignal('');
        const [wrong, setWrong] = createSignal(false);
        const state = createMemo(() => recovery.state());
        const configured = createMemo(() => state()?.configured === true);
        const read = createMemo(() => recovery.reading());
        const asking = createMemo(() => read() === 'reading');
        const refused = createMemo(() => read() === 'failed');
        const answered = createMemo(() => read() === 'read');
        const make = async () =>
        {
            const made = await recovery.setUp();

            if (!made)
            {
                toasts.show({ kind: 'error', text: locale.t('recovery.failed') });
            }
        };

        const turnOff = async () =>
        {
            await recovery.turnOff();
            toasts.show({ kind: 'info', text: locale.t('recovery.off') });
        };

        const copy = async () =>
        {
            const phrase = recovery.freshPhrase();

            if (phrase === null)
            {
                return;
            }

            await copyText(phrase, 'recovery.copied', { secret: true });
        };

        const use = async () =>
        {
            const deviceId = props.device;

            if (deviceId === undefined)
            {
                return;
            }

            setWrong.set(false);
            const outcome = await recovery.recover(deviceId, typed());

            if (outcome === 'ok')
            {
                setTyped.set('');
                toasts.show({ kind: 'success', text: locale.t('recovery.restored', { count: String(recovery.restored()) }) });
                return;
            }

            setWrong.set(outcome === 'bad-phrase');

            if (!wrong())
            {
                toasts.show({ kind: 'error', text: locale.t(outcome === 'no-vault' ? 'recovery.none' : 'recovery.failed') });
            }
        };

        return Panel({
            stack: 'sm',
            children: () => [
                Show({
                    get when() { return asking(); },
                    children: () => h('div', { 'data-reading': true },
                        h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                        Skeleton({ get lines() { return 3; } })
                    )
                }),
                Show({
                    get when() { return refused(); },
                    children: () => ErrorState({
                        compact: true,
                        get error() { return recovery.failure(); },
                        onRetry: () => void recovery.refresh()
                    })
                }),
                Show({
                    get when() { return answered(); },
                    children: () => Show({
                        get when() { return recovery.freshPhrase() !== null; },
                        fallback: () => Show({
                            get when()
                            {
                                return props.device !== undefined && configured() && recovery.holdsArchive() === false;
                            },
                            fallback: () => h('div', { class: 'flex flex-col gap-3' },
                                h('p', { class: 'text-ui-sm text-muted' },
                                    () => locale.t(configured() ? 'recovery.onLead' : 'recovery.offLead')
                                ),
                                h('p', { class: 'flex items-start gap-2 text-ui-xs text-faint' },
                                    Icon({ name: 'alert', get size() { return 13; }, class: 'mt-0.5 shrink-0' }),
                                    h('span', {}, () => locale.t('recovery.cost'))
                                ),
                                h('div', { class: 'flex flex-col gap-2' },
                                    Button({
                                        get variant() { return configured() ? 'outline' : 'primary'; },
                                        block: true,
                                        leading: 'key',
                                        get loading() { return recovery.busy(); },
                                        onClick: () => void make(),
                                        children: () => locale.t(configured() ? 'recovery.roll' : 'recovery.make')
                                    }),
                                    Show({
                                        get when() { return configured(); },
                                        children: () => Button({
                                            variant: 'ghost',
                                            block: true,
                                            leading: 'close',
                                            get loading() { return recovery.busy(); },
                                            onClick: () => void turnOff(),
                                            children: () => locale.t('recovery.turnOff')
                                        })
                                    })
                                )
                            ),
                            children: () => h('div', { class: 'flex flex-col gap-3' },
                                h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('recovery.useLead')),
                                Input({
                                    id: 'recovery-phrase',
                                    get label() { return locale.t('recovery.field'); },
                                    get value() { return typed(); },
                                    autocomplete: 'off',
                                    get invalid() { return wrong(); },
                                    onEnter: () => void use(),
                                    onInput: (value) =>
                                    {
                                        setTyped.set(value);
                                        setWrong.set(false);
                                    }
                                }),
                                Show({
                                    get when() { return wrong(); },
                                    children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert' },
                                        () => locale.t('recovery.wrong')
                                    )
                                }),
                                Button({
                                    variant: 'primary',
                                    block: true,
                                    leading: 'key',
                                    get loading() { return recovery.busy(); },
                                    onClick: () => void use(),
                                    children: () => locale.t('recovery.use')
                                })
                            )
                        }),
                        children: () => h('div', { class: 'flex flex-col gap-3' },
                            h('p', { class: 'flex items-start gap-2 text-ui-sm text-text' },
                                Icon({ name: 'alert', get size() { return 15; }, class: 'mt-0.5 shrink-0 text-gold' }),
                                h('span', {}, () => locale.t('recovery.writeItDown'))
                            ),
                            h('code',
                                {
                                    dir: 'ltr',
                                    class: 'tally select-all rounded-tile bg-sunk px-3 py-3 text-center text-ui-lg tracking-widest text-text'
                                },
                                () => recovery.freshPhrase()
                            ),
                            h('div', { class: 'flex flex-col gap-2' },
                                Button({
                                    variant: 'outline',
                                    block: true,
                                    leading: 'copy',
                                    onClick: () => void copy(),
                                    children: () => locale.t('recovery.copy')
                                }),
                                Button({
                                    variant: 'primary',
                                    block: true,
                                    leading: 'check-circle',
                                    onClick: () => recovery.dismissPhrase(),
                                    children: () => locale.t('recovery.saved')
                                })
                            )
                        )
                    })
                })
            ]
        });
    });
}
