import { componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import { span } from './tags.ts';

/**
 * Something on its way: lucide's loader, turning. Given a `label` it is a status a screen reader
 * says; without one it is decoration beside words that already say it.
 */
export default function Spinner(props: { size?: number; label?: string; class?: string })
{
    return componentScope(() => span(
        {
            class: () => [ 'inline-flex', props.class ?? '' ].filter(Boolean).join(' '),
            role: () => props.label === undefined ? undefined : 'status',
            'aria-label': () => props.label,
            'aria-hidden': () => props.label === undefined ? 'true' : undefined
        },
        Icon({ name: 'loader', get size() { return props.size ?? 20; }, class: 'animate-spin motion-reduce:animate-none' })
    ));
}
