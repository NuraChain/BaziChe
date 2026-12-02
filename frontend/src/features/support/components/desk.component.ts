import { useHead, useParams, createMemo, Show, For, h, componentScope } from 'azerothjs';

import TicketList from './ticket-list.component.ts';
import TicketThread from './ticket-thread.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function SupportDesk(props: { staff: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const params = useParams();
        const base = createMemo(() => props.staff ? '/admin/support' : '/app/support');
        const id = createMemo(() => params().id ?? '');
        useHead({ title: () => locale.t('support.title') });

        return Show({
            get when() { return id() !== ''; },
            fallback: () => TicketList({ get staff() { return props.staff; }, get base() { return base(); } }),
            children: () => For({
                get each() { return [id()]; },
                key: (key) => key,
                children: (key) => h('div', {},
                    TicketThread({
                        get staff() { return props.staff; },
                        get base() { return base(); },
                        get id() { return key(); }
                    })
                )
            })
        });
    });
}
