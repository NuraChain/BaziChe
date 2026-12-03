import { componentScope } from 'azerothjs';

import Icon from '../icons/icon.component.ts';
import { button, div, img, input } from './tags.ts';

/**
 * A large round picture with a camera button on its rim, which opens the device's pictures.
 *
 * The picture itself is only shown; the camera button is what a screen reader hears, by `label`. The
 * file chooser asks for PNG, JPEG or WebP by name rather than `image/*`, so an iPhone hands over a
 * JPEG instead of a HEIC no browser here can draw. Whether what came back is a picture at all is the
 * caller's to judge, in `onPick`.
 */
export default function PicturePicker(props: { src: string; label: string; disabled?: boolean; onPick: (file: File) => void })
{
    return componentScope(() =>
    {
        let chooser: HTMLInputElement | undefined;

        return div('relative motion-safe:animate-arrive',
            div({ class: 'daisy-avatar', 'aria-hidden': 'true' },
                div('w-36 rounded-full ring-4 ring-primary ring-offset-4 ring-offset-base-200',
                    img({ src: () => props.src, alt: '', width: 512, height: 512, decoding: 'async', draggable: 'false' }))),
            input({
                ref: (element: HTMLInputElement) => chooser = element,
                type: 'file',
                accept: 'image/png,image/jpeg,image/webp',
                class: 'hidden',
                tabindex: '-1',
                onChange: (event: Event) =>
                {
                    const field = event.currentTarget as HTMLInputElement;
                    const file = field.files?.[0];

                    // Emptied at once, so choosing the same file again is a change too.
                    field.value = '';

                    if (file !== undefined)
                    {
                        props.onPick(file);
                    }
                }
            }),
            button({
                type: 'button',
                // daisyUI makes a disabled button see-through, which over the picture reads as the button
                // slipping behind it; it stays solid and only dims.
                class: [
                    'daisy-btn daisy-btn-circle daisy-btn-neutral absolute -end-1 -bottom-1 z-1 shadow-lg',
                    'disabled:bg-neutral! disabled:text-neutral-content/40!'
                ],
                disabled: () => props.disabled === true,
                'aria-label': () => props.label,
                onClick: () => chooser?.click()
            },
            Icon({ name: 'camera', size: 18 })));
    });
}
