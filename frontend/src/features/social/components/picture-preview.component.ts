import { createSignal, h, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.ts';

/** A person's picture, large. A tap on it zooms in and a second tap back out; the one way out is a full-width Close. */
export default function PicturePreview(props: OverlayProps & { src: string; name: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const [zoomed, setZoomed] = createSignal(false);

        return h('div', { class: 'flex flex-col gap-4 p-5' },
            h('button',
                {
                    type: 'button',
                    class: () => [
                        'block aspect-square w-full overflow-hidden rounded-panel border border-line bg-sunk',
                        zoomed() ? 'cursor-zoom-out' : 'cursor-zoom-in'
                    ].join(' '),
                    'aria-pressed': () => zoomed(),
                    onClick: () => setZoomed.set(!zoomed())
                },
                h('img',
                    {
                        class: () => [
                            'h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-ui)] motion-reduce:transition-none',
                            zoomed() ? 'scale-[1.8]' : ''
                        ].join(' '),
                        src: () => props.src,
                        alt: () => locale.t('profile.pictureOf', { name: props.name })
                    }
                )
            ),
            Button({
                variant: 'secondary',
                size: 'lg',
                block: true,
                onClick: () => props.close(),
                children: () => locale.t('common.close')
            })
        );
    });
}
