import { createSignal, createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import type { Tip } from '../../game/helpers/tip.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useSettings } from '../../features/account/stores/settings.store.ts';

export default function CoachLine(props: { tip: Tip | null; class?: string; lamp?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();
        const [open, setOpen] = createSignal(false);
        const lit = createMemo(() => props.tip !== null && settings.settings().hintRules);
        const toggle = () =>
        {
            setOpen.set(!open());
        };

        return Show({
            get when() { return lit(); },
            children: () => h('p',
                {
                    role: 'button',
                    tabindex: '0',
                    class: [ 'coach-line flex cursor-pointer items-start gap-2 coarse:min-h-11 rounded-tile border border-line bg-raised/60 px-3 py-2 text-start text-ui-xs text-muted focus-visible:outline-2 focus-visible:outline-accent', props.class ?? '' ].filter(Boolean).join(' '),
                    'aria-expanded': () => open(),
                    'data-open': () => open() ? 'true' : undefined,
                    'data-lamp': () => props.lamp === true ? 'true' : undefined,
                    onClick: toggle,
                    onKeydown: (event: KeyboardEvent) =>
                    {
                        if (event.key === 'Enter' || event.key === ' ')
                        {
                            event.preventDefault();
                            toggle();
                        }
                    }
                },
                Icon({ name: 'idea', get size() { return 14; }, class: 'mt-px shrink-0 text-gold' }),
                h('span', { class: 'sr-only' }, () => locale.t('helpers.tip')),
                h('span', { class: 'min-w-0' },
                    () => props.tip === null ? '' : locale.t(props.tip.key, props.tip.params)
                )
            )
        });
    });
}
