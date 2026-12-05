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
            div({
                class: [
                    'aspect-square w-36 overflow-hidden rounded-full border-2 border-accent bg-[color-mix(in_oklab,var(--field)_50%,transparent)]',
                    'shadow-[0_0_0_6px_color-mix(in_oklab,var(--accent)_14%,transparent),0_0_36px_color-mix(in_oklab,var(--accent-fill)_65%,transparent)]'
                ],
                'aria-hidden': 'true'
            },
                img({ class: 'size-full object-cover', src: () => props.src, alt: '', width: 512, height: 512, decoding: 'async', draggable: 'false' })),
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
                // A see-through disabled button over the picture would read as the button slipping behind
                // it, so while disabled it stays solid and only its icon dims.
                class: [
                    'absolute -end-1 -bottom-1 z-1 grid size-10 cursor-pointer place-items-center rounded-full text-text shadow-2',
                    'border border-[color-mix(in_oklab,var(--accent)_35%,transparent)] bg-[color-mix(in_oklab,var(--lifted)_70%,transparent)] backdrop-blur-md',
                    'transition-[filter,scale] duration-150 ease-ui hover:brightness-125 active:scale-95 coarse:size-11',
                    'disabled:cursor-not-allowed disabled:text-text/40 disabled:hover:brightness-100 disabled:active:scale-100'
                ],
                disabled: () => props.disabled === true,
                'aria-label': () => props.label,
                onClick: () => chooser?.click()
            },
            Icon({ name: 'camera', size: 18 })));
    });
}
