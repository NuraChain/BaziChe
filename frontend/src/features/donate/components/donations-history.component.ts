import { createSignal, createMemo, createEffect, onMount, h, Show, For, componentScope } from 'azerothjs';

import { useDonations, type Side } from '../stores/donations.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import EmptyState from '../../../shared/ui/empty-state.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import LoadMore from '../../../shared/ui/load-more.component.ts';
import SectionHeading from '../../../shared/ui/section-heading.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import DonationRow from './donation-row.component.ts';
import '../../../locales/donate-catalogue.ts';

/** NURA sent to the reader while somebody watched their game, and NURA the reader sent players: a page at a time. */
export default function DonationsHistory(props: { class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const donations = useDonations();
        const people = usePeople();
        const [side, setSide] = createSignal('received' as Side);
        const [paging, setPaging] = createSignal(false);
        const [pageFailed, setPageFailed] = createSignal(false);
        const rows = createMemo(() => donations.list(side()));
        const awaited = createMemo(() => donations.listLoading(side()) && rows().length === 0);
        const refused = createMemo(() => donations.listFailed(side()));
        const bare = createMemo(() => !donations.listLoading(side()) && !refused() && rows().length === 0);
        const listed = createMemo(() => rows().length > 0);
        const more = createMemo(() => donations.hasOlder(side()));
        const given = createMemo(() => side() === 'given');
        const sides = createMemo(() => [
            { id: 'received', label: locale.t('donate.history.received') },
            { id: 'given', label: locale.t('donate.history.given') }
        ]);
        createEffect(() => {
            donations.want(side());
        });
        createEffect(() => {
            const handles = rows().map((one) => one.from ?? one.to ?? '').filter((one) => one !== '');

            if (handles.length > 0)
            {
                void people.want(handles);
            }
        });
        onMount(() => {
            return donations.listen();
        });
        const older = async () =>
        {
            if (paging())
            {
                return;
            }

            setPaging.set(true);
            setPageFailed.set(false);

            try
            {
                await donations.older(side());
            }
            catch
            {
                setPageFailed.set(true);
            }
            finally
            {
                setPaging.set(false);
            }
        };

        return h('section',
            {
                'aria-labelledby': 'donations-title',
                'data-donations': true,
                class: () => [ 'flex flex-col gap-3', props.class ?? '' ].join(' ')
            },
            SectionHeading({ id: 'donations-title', get title() { return locale.t('donate.history.title'); } }),
            h('p', { class: '-mt-2 text-ui-sm text-muted' }, () => locale.t('donate.history.lead')),
            Segmented({
                get items() { return sides(); },
                get value() { return side(); },
                get label() { return locale.t('donate.history.title'); },
                onChange: (id) => setSide.set(id === 'given' ? 'given' : 'received')
            }),
            Show({
                get when() { return awaited(); },
                children: () => Skeleton({
                    get lines() { return 3; },
                    avatar: true,
                    class: 'rounded-panel border border-line bg-field p-4'
                })
            }),
            Show({
                get when() { return refused(); },
                children: () => ErrorState({
                    get error() { return donations.listError(side()); },
                    get title() { return locale.t('donate.history.failed'); },
                    onRetry: () => donations.again(side())
                })
            }),
            Show({
                get when() { return bare(); },
                children: () => EmptyState({
                    icon: 'coins',
                    get title()
                    {
                        return locale.t(given() ? 'donate.history.emptyGiven' : 'donate.history.emptyReceived');
                    },
                    get lead() { return given() ? locale.t('donate.history.emptyGivenLead') : undefined; },
                    get action() { return given() ? locale.t('donate.history.watch') : undefined; },
                    get to() { return given() ? '/app/watch' : undefined; },
                    class: 'py-8'
                })
            }),
            Show({
                get when() { return listed(); },
                children: () => h('ul',
                    {
                        class: 'divide-y divide-line rounded-panel border border-line bg-field',
                        'aria-labelledby': 'donations-title'
                    },
                    For({
                        get each() { return rows(); },
                        key: (one) => one.id,
                        children: (one) => h('li', {}, DonationRow({ get gift() { return one(); } }))
                    })
                )
            }),
            Show({
                get when() { return pageFailed(); },
                children: () => h('p', { class: 'text-center text-ui-xs text-danger', role: 'alert' },
                    () => locale.t('donate.history.failed')
                )
            }),
            Show({
                get when() { return more(); },
                children: () => LoadMore({
                    get label() { return locale.t('donate.history.more'); },
                    get loading() { return paging(); },
                    onMore: () => void older()
                })
            })
        );
    });
}
