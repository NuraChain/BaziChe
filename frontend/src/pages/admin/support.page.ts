import { h, componentScope } from 'azerothjs';

import SupportDesk from '../../features/support/components/desk.component.ts';

export default function SupportQueuePage()
{
    return componentScope(() =>
    {
        return h('div', { class: 'max-w-[48rem]' }, SupportDesk({ get staff() { return true; } }));
    });
}
