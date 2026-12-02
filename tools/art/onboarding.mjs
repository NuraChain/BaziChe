#!/usr/bin/env node

/**
 * The onboarding's art, cut from the designer's bundle (`frontend/Baziche-Onboarding-Assets`) into
 * what the page asks for: `public/onboarding` (the wallpaper's layers, the avatar frames, the
 * control surfaces) and `public/faces` (the starter faces).
 *
 * The bundle is the source and stays as it was handed over. Its vectors are drawn on one phone
 * screen (316 by 696), so a layer the page pins to a corner or to the avatar is cut down to the part
 * that is drawn, and a surface the page stretches over a control is told it may be stretched. Its
 * portraits are a megabyte each, far past what a 165px disc can show, so each face is written twice:
 * framed inside the avatar's square on nothing, for the page to lay over a disc, and on the disc's
 * own blue, as the picture the onboarding uploads (`profile.avatar.ts` takes PNG, JPEG or WebP).
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { launchChrome } from '../chrome.mjs';

const FRONTEND = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend');
const BUNDLE = join(FRONTEND, 'Baziche-Onboarding-Assets');
const SVG = join(BUNDLE, '03-svg');
const ART = join(FRONTEND, 'public', 'onboarding');
const FACES_OUT = join(FRONTEND, 'public', 'faces');

/**
 * Each vector the page uses. `box` cuts a full-screen layer down to what it draws (x, y, width,
 * height on the 316 by 696 screen); `stretch` lets a surface fill a box of another shape.
 */
const VECTORS = [
    { from: 'background/layers/base.svg', to: 'base.svg', stretch: true },
    { from: 'background/layers/specks.svg', to: 'specks.svg' },
    { from: 'background/layers/arc-top-left.svg', to: 'arc-top.svg', box: [0, 0, 144, 112] },
    { from: 'background/layers/arc-bottom-right.svg', to: 'arc-bottom.svg', box: [134, 594, 182, 102] },
    { from: 'background/layers/sweep-middle.svg', to: 'sweep.svg', box: [0, 78, 316, 252] },
    { from: 'brand/baziche-chip.svg', to: 'chip.svg' },
    { from: 'avatar-ui/hero-glow.svg', to: 'hero-glow.svg' },
    { from: 'avatar-ui/hero-disc.svg', to: 'hero-disc.svg' },
    { from: 'avatar-ui/hero-rim.svg', to: 'hero-rim.svg' },
    { from: 'avatar-ui/idle-disc.svg', to: 'idle-disc.svg' },
    { from: 'avatar-ui/idle-rim.svg', to: 'idle-rim.svg' },
    { from: 'avatar-ui/selected-glow.svg', to: 'selected-glow.svg' },
    { from: 'avatar-ui/selected-disc.svg', to: 'selected-disc.svg' },
    { from: 'avatar-ui/selected-rim.svg', to: 'selected-rim.svg' },
    { from: 'icons/selection-badge.svg', to: 'badge.svg' },
    { from: 'icons/person.svg', to: 'person.svg' },
    { from: 'controls/name-field-empty.svg', to: 'field.svg', stretch: true },
    { from: 'controls/start-button-empty.svg', to: 'start.svg', stretch: true },
    { from: 'controls/start-button-glow.svg', to: 'start-glow.svg', stretch: true },
    { from: 'controls/load-account-button-empty.svg', to: 'load.svg', stretch: true }
];

/** The order the onboarding shows them in; the first is the one it starts with. */
const FACES = {
    'hoodie': '01-hoodie',
    'white-hoodie': '02-white-hoodie',
    'glasses': '03-glasses',
    'bun': '04-bun'
};

/**
 * Where a portrait sits in the avatar's square, measured off the designer's own framed avatars
 * (`02-avatars/in-frame`): the crown of the head an eighth of the way down, and the shoulders low
 * enough to run into the rim, so the rough lower edge of a cutout falls outside the disc.
 */
const FRAME = { scale: 0.92, down: 0.09 };

/** The face the page lays over a disc: sharp on a 3x phone at the size of the large avatar. */
const FACE_SIDE = 400;

/** The picture that is uploaded: `shrinkPicture` brings it down to the 256 the server keeps. */
const PICTURE_SIDE = 512;

const vector = ({ from, box, stretch }) =>
{
    const source = readFileSync(join(SVG, from), 'utf8');
    const root = /^<svg[^>]*>/.exec(source);
    const size = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(root?.[0] ?? '');

    if (root === null || size === null)
    {
        throw new Error(`${ from } does not start with an <svg> that has a viewBox from 0 0`);
    }

    const [x, y, width, height] = box ?? [0, 0, Number(size[1]), Number(size[2])];
    const open = [
        '<svg xmlns="http://www.w3.org/2000/svg"',
        `width="${ width }" height="${ height }" viewBox="${ x } ${ y } ${ width } ${ height }"`,
        ...(stretch === true ? ['preserveAspectRatio="none"'] : []),
        'color-interpolation="sRGB">'
    ].join(' ');

    return open + source.slice(root[0].length).replace(/<title>[^<]*<\/title>/, '');
};

rmSync(ART, { recursive: true, force: true });
rmSync(FACES_OUT, { recursive: true, force: true });
mkdirSync(ART, { recursive: true });
mkdirSync(join(FACES_OUT, 'picture'), { recursive: true });

for (const one of VECTORS)
{
    writeFileSync(join(ART, one.to), vector(one));
    console.log(`cut onboarding/${ one.to }`);
}

const browser = await launchChrome();
const page = await browser.newPage({ deviceScaleFactor: 1 });

/**
 * Drawn in the page, since a canvas is what scales a portrait down and encodes WebP with its alpha.
 * The picture's ground is the fill of `avatar-ui/hero-disc.svg`, with its light from the upper left
 * kept faint: a picture is cropped to a circle of any size later, where a strong gloss would read
 * as a smudge.
 */
const draw = ({ url, frame, faceSide, pictureSide }) => new Promise((resolve, reject) =>
{
    const image = new Image();

    image.onerror = () => reject(new Error('the portrait did not load'));
    image.onload = () =>
    {
        const canvasOf = (side) =>
        {
            const canvas = document.createElement('canvas');

            canvas.width = side;
            canvas.height = side;

            const context = canvas.getContext('2d');

            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';

            return { canvas, context };
        };

        const place = (context, side) =>
        {
            const drawn = side * frame.scale;

            context.drawImage(image, (side - drawn) / 2, side * frame.down, drawn, drawn);
        };

        const face = canvasOf(faceSide);

        place(face.context, faceSide);

        const picture = canvasOf(pictureSide);
        const unit = pictureSide / 100;
        const fill = picture.context.createLinearGradient(54 * unit, 3 * unit, 44 * unit, 95 * unit);

        fill.addColorStop(0, '#247af3');
        fill.addColorStop(0.4, '#348af9');
        fill.addColorStop(0.78, '#4cabfd');
        fill.addColorStop(1, '#62cbff');
        picture.context.fillStyle = fill;
        picture.context.fillRect(0, 0, pictureSide, pictureSide);

        const light = picture.context.createRadialGradient(20 * unit, 12 * unit, 0, 20 * unit, 12 * unit, 44 * unit);

        light.addColorStop(0, 'rgb(195 238 255 / 38%)');
        light.addColorStop(0.36, 'rgb(195 238 255 / 18%)');
        light.addColorStop(1, 'rgb(195 238 255 / 0%)');
        picture.context.fillStyle = light;
        picture.context.fillRect(0, 0, pictureSide, pictureSide);
        place(picture.context, pictureSide);

        resolve({
            face: face.canvas.toDataURL('image/webp', 0.9),
            picture: picture.canvas.toDataURL('image/webp', 0.92)
        });
    };
    image.src = url;
});

const bytesOf = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

for (const [name, file] of Object.entries(FACES))
{
    const portrait = readFileSync(join(BUNDLE, '02-avatars', 'cutouts', `${ file }.png`));
    const drawn = await page.evaluate(draw, {
        url: `data:image/png;base64,${ portrait.toString('base64') }`,
        frame: FRAME,
        faceSide: FACE_SIDE,
        pictureSide: PICTURE_SIDE
    });

    writeFileSync(join(FACES_OUT, `${ name }.webp`), bytesOf(drawn.face));
    writeFileSync(join(FACES_OUT, 'picture', `${ name }.webp`), bytesOf(drawn.picture));
    console.log(`raster faces/${ name }.webp, faces/picture/${ name }.webp`);
}

await browser.close();
