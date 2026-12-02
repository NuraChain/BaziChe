import { type Child, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import type { Readiness } from '../../../shared/crypto/device-state.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Panel from '../../../shared/ui/panel.component.ts';

const ICON: Record<Readiness, IconName> = {
    unsupported: 'error-circle',
    absent: 'key',
    ready: 'check-circle'
};

const TITLE: Record<Readiness, MessageKey> = {
    unsupported: 'devices.self.unsupported',
    absent: 'devices.self.absent',
    ready: 'devices.self.ready'
};

const LEAD: Record<Readiness, MessageKey> = {
    unsupported: 'devices.self.unsupportedLead',
    absent: 'devices.self.absentLead',
    ready: 'devices.self.readyLead'
};

const TONE: Record<Readiness, string> = {
    unsupported: 'text-danger',
    absent: 'text-accent',
    ready: 'text-live'
};

/**
 * What this browser can do, said once at the top of the list.
 *
 * `state` is required and covers every value of `Readiness`, so a state added later cannot be
 * rendered as nothing: the record would stop compiling. That matters more than it looks - the
 * states this says are the ones nobody sees on the happy path, and a missing branch there is a
 * blank panel somebody meets for the first time on the day their laptop is stolen.
 */
export default function KeyNotice(props: { state: Readiness; children?: Child })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return Panel({
            stack: 'sm',
            class: 'sm:flex-row sm:items-center sm:justify-between',
            children: () => [
                h('div', { class: 'flex items-start gap-3' },
                    Icon({
                        get name() { return ICON[props.state]; },
                        get size() { return 18; },
                        get class() { return `mt-0.5 shrink-0 ${ TONE[props.state] }`; }
                    }),
                    h('div', { class: 'min-w-0' },
                        h('p', { class: 'text-ui-base font-semibold text-text' }, () => locale.t(TITLE[props.state])),
                        h('p', { class: 'mt-1 text-ui-sm text-muted' }, () => locale.t(LEAD[props.state]))
                    )
                ),
                Show({
                    get when() { return props.children !== undefined; },
                    children: () => h('div', { class: 'flex shrink-0 flex-wrap gap-2' }, props.children)
                })
            ]
        });
    });
}
