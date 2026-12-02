import { h, For, componentScope } from 'azerothjs';

import { SWITCHES, type GroupSwitch, type GroupSwitches } from '../../../../../backend/src/contract.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Toggle from '../../../shared/ui/switch.component.ts';

/** What a group's members may do, a switch each, and whether joining asks first: the owner's tab and a group being made draw the same rows. */
export default function GroupSwitchList(props: {
    switches: GroupSwitches;
    approval: boolean;
    onSwitch: (name: GroupSwitch, on: boolean) => void;
    onApproval: (on: boolean) => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return h('div', { class: 'flex flex-col gap-4' },
            h('div',
                {
                    class: 'flex flex-col divide-y divide-line rounded-panel border border-line bg-field px-3',
                    'data-switches': true
                },
                For({
                    get each() { return Array.from(SWITCHES); },
                    key: (name) => name,
                    children: (name) => h('div', {},
                        Toggle({
                            get label() { return locale.t(`groups.perm.${ name() }`); },
                            get checked() { return props.switches[name()]; },
                            onChange: (on) => props.onSwitch(name(), on)
                        })
                    )
                })
            ),
            h('div',
                {
                    class: 'flex flex-col gap-1.5 rounded-panel border border-line bg-field px-3 pb-3',
                    'data-approval': true
                },
                Toggle({
                    get label() { return locale.t('groups.perm.approval'); },
                    get checked() { return props.approval; },
                    onChange: (on) => props.onApproval(on)
                }),
                h('p', { class: 'text-ui-xs text-faint' }, () => locale.t('groups.perm.approvalLead'))
            )
        );
    });
}
