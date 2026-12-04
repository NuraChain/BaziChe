import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { Device } from '../../../shared/api/api.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import type { DeviceState } from '../../../shared/crypto/device-state.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.ts';
import TrustBadge from './trust-badge.component.ts';

const ICON: Record<DeviceState, IconName> = {
    ready: 'check-circle',
    locked: 'lock',
    tampered: 'alert'
};

const SAYS: Record<DeviceState, MessageKey> = {
    ready: 'devices.state.ready',
    locked: 'devices.state.locked',
    tampered: 'devices.state.tampered'
};

const LEAD: Record<DeviceState, MessageKey> = {
    ready: 'devices.state.readyLead',
    locked: 'devices.state.lockedLead',
    tampered: 'devices.state.tamperedLead'
};

const TONE: Record<DeviceState, string> = {
    ready: 'text-live',
    locked: 'text-faint',
    tampered: 'text-danger'
};

/**
 * One device, and what is true about it.
 *
 * A `tampered` row is deliberately stripped: no trust badge, no rename. Its id does
 * not match the keys published beside it, which means the list is not a truthful statement about
 * this account - and the one thing that is safe to offer about a device you cannot identify is to
 * get rid of it.
 */
export default function DeviceRow(props: {
    device: Device;
    state: DeviceState;
    current: boolean;
    busy: boolean;
    onRevoke: (id: string) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const named = createMemo(() => props.device.label === '' ? locale.t('devices.unnamed') : props.device.label);
        const own = createMemo(() => props.current);
        const readable = createMemo(() => props.state !== 'tampered');
        const revocable = createMemo(() => props.state !== 'locked');

        return h('div',
            {
                class: 'flex flex-col gap-3 rounded-tile border border-line bg-field p-3 sm:flex-row sm:items-start sm:justify-between'
            },
            h('div', { class: 'flex min-w-0 items-start gap-3' },
                Icon({
                    get name() { return ICON[props.state]; },
                    get size() { return 18; },
                    get class() { return `mt-0.5 shrink-0 ${ TONE[props.state] }`; }
                }),
                h('div', { class: 'min-w-0' },
                    h('p', { class: 'flex flex-wrap items-center gap-2' },
                        h('span', { class: 'text-ui-base font-semibold text-text' }, () => named()),
                        Show({
                            get when() { return own(); },
                            children: () => h('span', { class: 'text-ui-xs font-semibold text-accent' },
                                () => locale.t('devices.thisOne')
                            )
                        }),
                        Show({
                            get when() { return readable(); },
                            children: () => TrustBadge({ get attested() { return props.device.attested; } })
                        })
                    ),
                    h('p', { class: () => `mt-1 text-ui-sm font-semibold ${ TONE[props.state] }` },
                        () => locale.t(SAYS[props.state])
                    ),
                    h('p', { class: 'mt-1 text-ui-sm text-muted' }, () => locale.t(LEAD[props.state])),
                    h('p', { class: 'mt-2 font-mono text-ui-2xs tally text-faint', dir: 'ltr' }, () => props.device.id)
                )
            ),
            h('div', { class: 'flex shrink-0 flex-wrap gap-2' },
                Show({
                    get when() { return revocable(); },
                    children: () => Button({
                        variant: 'destructive-ghost',
                        size: 'sm',
                        leading: 'sign-out',
                        get loading() { return props.busy; },
                        onClick: () => props.onRevoke(props.device.id),
                        children: () => locale.t('devices.revoke')
                    })
                })
            )
        );
    });
}
