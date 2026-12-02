import { createMemo, h, componentScope } from 'azerothjs';

import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.component.ts';

export default function PicturePreview(props: OverlayProps & { src: string; name: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const file = createMemo(() => `${ props.name.replace(/[^\p{L}\p{N}._-]+/gu, '-') || 'picture' }.${ props.src.split('.').pop() ?? 'webp' }`);

        return h('div', { class: 'flex flex-col gap-4 p-5' },
            h('img',
                {
                    class: 'aspect-square w-full rounded-panel border border-line bg-sunk object-cover',
                    src: () => props.src,
                    alt: () => locale.t('profile.pictureOf', { name: props.name })
                }
            ),
            h('div', { class: 'flex justify-end gap-2' },
                Button({ variant: 'ghost', onClick: () => props.close(), children: () => locale.t('common.close') }),
                Button({
                    variant: 'primary',
                    leading: 'download',
                    get href() { return props.src; },
                    get download() { return file(); },
                    children: () => locale.t('profile.pictureDownload')
                })
            )
        );
    });
}
