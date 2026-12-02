#!/usr/bin/env node

/**
 * The starter faces the onboarding offers before somebody has a picture of their own.
 *
 * Drawn here as SVG and written out as PNG, because a profile picture is uploaded as PNG, JPEG or
 * WebP (`profile.avatar.ts` sniffs the bytes) and the onboarding sends the chosen one through that
 * same upload. Each face fills its square, backdrop included, so it reads the same in any circle
 * the app later crops it to.
 */

import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'public', 'faces');
const SIDE = 256;

const INK = '#1B1A2B';

/** Hair, drawn over the head: a back layer behind it and a front layer over the brow. */
const HAIR = {
    messy: (c) => ({
        back: `<path d="M70 124 C60 70 96 40 134 42 C176 44 200 78 188 126 C184 108 178 98 170 92 L86 92 C80 100 74 110 70 124 Z" fill="${ c }"/>`,
        front: `<path d="M74 110 C76 74 104 52 136 54 C170 56 190 82 184 112 C176 96 166 88 156 86 L160 100 L144 84 L140 98 L126 82 L120 98 L108 84 L104 100 L94 88 C86 94 78 102 74 110 Z" fill="${ c }"/>
                <path d="M120 60 C132 50 150 50 162 58 M96 66 C104 58 114 56 122 58" stroke="#ffffff" stroke-opacity=".18" stroke-width="4" fill="none" stroke-linecap="round"/>`
    }),
    bob: (c) => ({
        back: `<path d="M66 128 C56 70 92 42 128 42 C166 42 200 70 190 128 L192 168 C180 176 166 176 160 170 L96 170 C90 176 76 176 64 168 Z" fill="${ c }"/>`,
        front: `<path d="M76 116 C74 78 100 56 130 56 C162 56 186 80 182 116 C170 98 150 86 128 84 C110 90 92 100 76 116 Z" fill="${ c }"/>
                <path d="M104 64 C116 56 136 54 150 60" stroke="#ffffff" stroke-opacity=".2" stroke-width="4" fill="none" stroke-linecap="round"/>`
    }),
    part: (c) => ({
        back: `<path d="M72 120 C64 74 96 46 132 46 C170 46 196 74 186 120 C182 104 176 96 168 92 L88 92 C80 100 76 108 72 120 Z" fill="${ c }"/>`,
        front: `<path d="M76 108 C76 74 102 54 132 54 C166 54 188 78 182 108 C176 96 168 88 156 84 C140 80 122 82 112 74 C104 86 90 96 76 108 Z" fill="${ c }"/>
                <path d="M118 62 C134 56 152 58 166 68" stroke="#ffffff" stroke-opacity=".18" stroke-width="4" fill="none" stroke-linecap="round"/>`
    }),
    bun: (c) => ({
        back: `<circle cx="128" cy="40" r="22" fill="${ c }"/>
               <path d="M70 124 C60 76 94 52 128 52 C162 52 196 76 186 124 C184 110 180 100 172 94 L84 94 C76 100 72 110 70 124 Z" fill="${ c }"/>`,
        front: `<path d="M76 112 C76 80 100 60 128 60 C156 60 180 80 180 112 C170 96 150 84 128 82 C106 84 86 96 76 112 Z" fill="${ c }"/>
                <path d="M106 66 C118 60 138 60 150 66" stroke="#ffffff" stroke-opacity=".2" stroke-width="4" fill="none" stroke-linecap="round"/>`
    })
};

/** What they wear: the body below the neck. */
const OUTFIT = {
    hoodie: (c) => `<path d="M34 256 C38 204 76 180 128 180 C180 180 218 204 222 256 Z" fill="${ c }"/>
        <path d="M92 182 C100 206 156 206 164 182 C152 176 104 176 92 182 Z" fill="#000000" fill-opacity=".28"/>
        <path d="M112 198 L110 232 M144 198 L146 232" stroke="#E8EEF8" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="110" cy="235" r="3.5" fill="#E8EEF8"/><circle cx="146" cy="235" r="3.5" fill="#E8EEF8"/>`,
    tee: (c) => `<path d="M34 256 C38 204 76 182 128 182 C180 182 218 204 222 256 Z" fill="${ c }"/>
        <path d="M108 182 C114 196 142 196 148 182" fill="none" stroke="#000000" stroke-opacity=".16" stroke-width="4" stroke-linecap="round"/>`,
    jacket: (c) => `<path d="M34 256 C38 204 76 180 128 180 C180 180 218 204 222 256 Z" fill="${ c }"/>
        <path d="M110 180 L128 214 L146 180 Z" fill="#E8EEF8"/>
        <path d="M110 180 L128 214 L120 256 M146 180 L128 214 L136 256" fill="none" stroke="#000000" stroke-opacity=".3" stroke-width="3"/>`
};

const face = ({ skin, shade, hair, hairColor, outfit, outfitColor, glasses = false, lashes = false, backdrop }) =>
{
    const { back, front } = HAIR[hair](hairColor);

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${ SIDE }" height="${ SIDE }">
    <defs>
        <radialGradient id="bg" cx=".5" cy=".38" r=".7">
            <stop offset="0" stop-color="${ backdrop[0] }"/>
            <stop offset="1" stop-color="${ backdrop[1] }"/>
        </radialGradient>
    </defs>
    <rect width="256" height="256" fill="url(#bg)"/>
    ${ back }
    <path d="M112 146 L144 146 L146 186 C136 194 120 194 110 186 Z" fill="${ shade }"/>
    ${ OUTFIT[outfit](outfitColor) }
    <ellipse cx="80" cy="124" rx="10" ry="13" fill="${ skin }"/>
    <ellipse cx="176" cy="124" rx="10" ry="13" fill="${ skin }"/>
    <path d="M80 118 C80 82 100 66 128 66 C156 66 176 82 176 118 C176 152 156 172 128 172 C100 172 80 152 80 118 Z" fill="${ skin }"/>
    <ellipse cx="102" cy="140" rx="9" ry="5.5" fill="#FF7E8A" fill-opacity=".32"/>
    <ellipse cx="154" cy="140" rx="9" ry="5.5" fill="#FF7E8A" fill-opacity=".32"/>
    <ellipse cx="110" cy="124" rx="6.5" ry="8.5" fill="${ INK }"/>
    <ellipse cx="146" cy="124" rx="6.5" ry="8.5" fill="${ INK }"/>
    <circle cx="112.5" cy="120.5" r="2.4" fill="#FFFFFF"/>
    <circle cx="148.5" cy="120.5" r="2.4" fill="#FFFFFF"/>
    ${ lashes ? `<path d="M102 118 L98 114 M154 118 L158 114" stroke="${ INK }" stroke-width="2.5" stroke-linecap="round"/>` : '' }
    <path d="M100 106 C105 102 113 102 118 105 M138 105 C143 102 151 102 156 106" stroke="${ INK }" stroke-opacity=".8" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M126 134 C128 137 130 137 132 134" stroke="${ shade }" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M115 148 C122 156 134 156 141 148 C134 151 122 151 115 148 Z" fill="#7A2E2E" stroke="#7A2E2E" stroke-width="3" stroke-linejoin="round"/>
    ${ glasses ? `<g fill="none" stroke="${ INK }" stroke-width="3.5"><rect x="96" y="111" width="28" height="24" rx="8"/><rect x="132" y="111" width="28" height="24" rx="8"/><path d="M124 121 C126 118 130 118 132 121 M96 118 L84 114 M160 118 L172 114"/></g>
        <path d="M100 116 L108 114" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/>` : '' }
    ${ front }
</svg>`;
};

/** The order the onboarding shows them in; the first is the one it starts with. */
export const FACES = {
    'hoodie': { skin: '#F5C9A6', shade: '#DFA57F', hair: 'messy', hairColor: '#1C2233', outfit: 'hoodie', outfitColor: '#24304A', backdrop: ['#3F8CFF', '#1846B8'] },
    'bob': { skin: '#F6CFB0', shade: '#E0AA86', hair: 'bob', hairColor: '#5A3524', outfit: 'tee', outfitColor: '#F1F4FA', lashes: true, backdrop: ['#3F8CFF', '#1846B8'] },
    'glasses': { skin: '#EDBE98', shade: '#D29A72', hair: 'part', hairColor: '#202638', outfit: 'jacket', outfitColor: '#2A3550', glasses: true, backdrop: ['#3F8CFF', '#1846B8'] },
    'bun': { skin: '#F7D3B5', shade: '#E1AD89', hair: 'bun', hairColor: '#2B1E1C', outfit: 'tee', outfitColor: '#F1F4FA', lashes: true, backdrop: ['#3F8CFF', '#1846B8'] }
};

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch(process.env.QA_CHROME === undefined ? {} : { executablePath: process.env.QA_CHROME });
const page = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: SIDE, height: SIDE } });

for (const [name, look] of Object.entries(FACES))
{
    await page.setContent(`<!doctype html><html><body style="margin:0">${ face(look) }</body></html>`);
    await page.locator('svg').screenshot({ path: join(OUT, `${ name }.png`), type: 'png' });
    console.log(`raster faces/${ name }.png`);
}

await browser.close();
