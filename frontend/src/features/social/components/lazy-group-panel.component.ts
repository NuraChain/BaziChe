import { Dynamic, type MountNode, createSignal, onMount, createMemo, Show, h, componentScope } from 'azerothjs';

import type { GroupSummary } from '../../../shared/api/api.ts';
import { chunk } from '../../../shared/lib/chunks.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { asDynamic } from '../../../shared/lib/dynamic.ts';

/** The panels of a group's page only some of its staff open, each a chunk of its own. */
export type GroupPanelName = 'requests' | 'reports' | 'links' | 'banned' | 'log' | 'permissions';

type Panel = (props: { group: GroupSummary }) => MountNode;

const LOADERS: Record<GroupPanelName, () => Promise<{ default: unknown }>> = {
    requests: chunk(() => import('../../groups/components/group-requests.component.ts')),
    reports: chunk(() => import('../../groups/components/group-reports.component.ts')),
    links: chunk(() => import('../../groups/components/group-links.component.ts')),
    banned: chunk(() => import('../../groups/components/group-banned.component.ts')),
    log: chunk(() => import('../../groups/components/group-log.component.ts')),
    permissions: chunk(() => import('../../groups/components/group-permissions.component.ts'))
};

/**
 * One staff panel of a group's page, fetched the first time its tab is opened, so the page itself
 * carries none of them: a placeholder while it comes, and a failure with Try again if it cannot.
 */
export default function LazyGroupPanel(props: { panel: GroupPanelName; group: GroupSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const name = props.panel;

        let Shown: Panel | null = null;
        const [loaded, setLoaded] = createSignal(false);
        const [failure, setFailure] = createSignal(null as unknown);
        const load = () =>
        {
            setFailure.set(null);
            void LOADERS[name]().then((module) =>
            {
                Shown = module.default as Panel;
                setLoaded.set(true);
            }, (error: unknown) =>
            {
                setFailure.set(error);
            });
        };
        onMount(() => {
            load();
        });
        const failed = createMemo(() => failure() !== null);

        return Show({
            get when() { return loaded(); },
            fallback: () => Show({
                get when() { return failed(); },
                fallback: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                    h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                    Skeleton({ class: 'h-24 w-full rounded-tile' })
                ),
                children: () => ErrorState({
                    compact: true,
                    get error() { return failure(); },
                    get title() { return locale.t('state.errorTitle'); },
                    get lead() { return locale.t('state.errorLead'); },
                    get onRetry() { return load; }
                })
            }),
            children: () => Dynamic({ component: () => asDynamic(Shown!), props: () => ({ group: props.group }) })
        });
    });
}
