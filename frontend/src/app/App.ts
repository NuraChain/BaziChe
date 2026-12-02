import { ErrorBoundary, RouterProvider, Routes, createMemoryHistory, createRouter, untrack, onMount, componentScope } from 'azerothjs';
import type { LoaderHandoff, RouteTransitionContext } from 'azerothjs';

import { routeMeta } from '../shared/lib/route-meta.ts';
import ErrorPage from './pages/error.page.ts';
import NotFoundPage from './pages/not-found.page.ts';
import { routes } from './routes.ts';
import { useDevice } from '../shared/stores/device.store.ts';

function transitionFor(context: RouteTransitionContext): string | null
{
    const { from, to, navigation, delta } = context;
    if (from === null || to === null || from.matched[0] !== to.matched[0] || to.matched[0].path !== '/app')
    {
        return null;
    }
    if (untrack(() => useDevice().posture()) !== 'phone')
    {
        return null;
    }
    if (navigation === 'pop' || delta < 0)
    {
        return 'page-back';
    }
    const target = routeMeta(to);
    const source = routeMeta(from);
    return target.tab !== undefined && source.tab !== undefined && target.parent === undefined ? 'page-fade' : 'page-forward';
}

export default function App(props: { url?: string; handoff?: LoaderHandoff })
{
    return componentScope(() =>
    {
        const router = createRouter({
            routes,
            history: props.url !== undefined ? createMemoryHistory(props.url) : undefined,
            initialLoaderData: props.handoff,

            scroll: false
        });

        // Started HERE rather than in the app shell: the public pages read this store too, through the
        // tooltips and the theme controls, and a watch that began behind the sign-in would leave the
        // public half of the site deaf to a resize.
        onMount(() => {
            return useDevice().start();
        });

        return RouterProvider({
            get router() { return router; },
            children: () => ErrorBoundary({
                fallback: (error, reset) => ErrorPage({ get reset() { return reset; }, get error() { return error; } }),
                children: () => Routes({
                    fallback: () => NotFoundPage({ get holding() { return router.pending(); } }),
                    get transition() { return transitionFor; },
                    get transitionDuration() { return 260; }
                })
            })
        });
    });
}
