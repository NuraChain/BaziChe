import { componentScope } from 'azerothjs';

import { div, p } from './tags.ts';
import { PANEL_TONE } from './variants.ts';

const BOX = 'w-full rounded-panel px-4 py-3 text-ui-base';

/**
 * Something that went wrong, said where the reader is looking, and read out the moment it shows.
 *
 * `line` is a short line of red text under what it is about (a field, a choice), centred under a
 * centred row with `center`; `box` is a red-tinted panel across the column, for a failure of the
 * whole screen. `note` is the same box in the accent, for news that is not a failure (why the
 * reader was signed out), read out politely rather than at once. Hidden, not removed, while
 * `show` is false, so a screen reader hears it as it appears.
 */
export default function Alert(props: { show: boolean; text: string; look: 'line' | 'box' | 'note'; center?: boolean; id?: string })
{
    return componentScope(() =>
    {
        const said = () => props.show ? props.text : '';
        const hidden = () => !props.show;

        if (props.look === 'note')
        {
            return div({ class: [BOX, PANEL_TONE.accent, 'text-text'], role: 'status', hidden }, said);
        }

        return props.look === 'box'
            ? div({ class: [BOX, PANEL_TONE.danger, 'text-danger'], role: 'alert', hidden }, said)
            : p({ id: props.id, class: ['m-0 text-ui-xs text-danger', props.center === true && 'text-center'], role: 'alert', hidden }, said);
    });
}
