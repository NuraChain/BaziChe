import { describe, expect, it } from 'vitest';

import { crc32, isZip, unzip, zipOne } from '../src/shared/lib/zip.ts';

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const bytes = (words: string) => new TextEncoder().encode(words);

/** An archive of one deflated entry, laid out by hand the way a desktop zip tool writes one. */
const deflated = async (name: string, data: Uint8Array) =>
{
    const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const packed = new Uint8Array(await new Response(stream).arrayBuffer());
    const stored = zipOne(name, packed);
    const view = new DataView(stored.buffer);
    const title = bytes(name).length;
    const central = 30 + title + packed.length;

    for (const header of [0, central + 2])
    {
        view.setUint16(header + 8, 8, true);
        view.setUint32(header + 14, crc32(data), true);
        view.setUint32(header + 22, data.length, true);
    }

    return stored;
};

describe('a zip archive', () =>
{
    it('carries the CRC-32 every unzip tool checks', () =>
    {
        expect(crc32(bytes('123456789'))).toBe(0xcbf43926);
        expect(crc32(new Uint8Array())).toBe(0);
    });

    it('holds one stored file that comes back out as it went in, under its UTF-8 name', async () =>
    {
        const archive = zipOne('بازیچه-wallet.json', bytes('{"kind":"wallet"}'));

        expect(isZip(archive)).toBe(true);
        expect(await unzip(archive)).toEqual([{ name: 'بازیچه-wallet.json', data: bytes('{"kind":"wallet"}') }]);
    });

    it('reads a file that was zipped again with compression', async () =>
    {
        const words = '{"kind":"wallet","address":"0xabc"}'.repeat(8);
        const files = await unzip(await deflated('wallet.json', bytes(words)));

        expect(files?.map((file) => [file.name, text(file.data)])).toEqual([['wallet.json', words]]);
    });

    it('is not anything that only looks like one, nor one whose file was damaged', async () =>
    {
        const damaged = zipOne('wallet.json', bytes('{"kind":"wallet"}'));
        damaged[31 + 'wallet.json'.length] ^= 0xff;

        expect(isZip(bytes('{"kind":"wallet"}'))).toBe(false);
        expect(await unzip(bytes('{"kind":"wallet"}'))).toBeNull();
        expect(await unzip(damaged)).toBeNull();
    });
});
