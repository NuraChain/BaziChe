import type { MountNode } from 'azerothjs';

/**
 * A component, as `Dynamic` takes one.
 *
 * `Dynamic` passes its props through as a plain record, so it is typed to take a component of
 * plain-record props, and a component typed with props of its own does not fit, though it is
 * called with exactly those props. Getting them right stays the caller's job, as it always was.
 */
export function asDynamic<P>(component: (props: P) => MountNode): (props: Record<string, unknown>) => MountNode
{
    return component as unknown as (props: Record<string, unknown>) => MountNode;
}
