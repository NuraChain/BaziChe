/**
 * The little of the ZIP format the app needs, with no library: one file written into an archive,
 * and the files read back out of one.
 *
 * It writes its file stored, not compressed: what goes in is a few hundred bytes, and a stored entry
 * is what every unzip tool opens. It reads stored and deflated entries, the deflated ones through the
 * browser's own `DecompressionStream`, since an archive a person zipped again by hand is deflated.
 */

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;

/** The end record is 22 bytes, followed by a comment of at most 65535. */
const END_REACH = 22 + 0xffff;

const TABLE = (() =>
{
    const table = new Uint32Array(256);

    for (let n = 0; n < 256; n++)
    {
        let c = n;

        for (let k = 0; k < 8; k++)
        {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[n] = c >>> 0;
    }

    return table;
})();

/** The CRC-32 every ZIP entry carries, so an unzip tool can tell its file arrived whole. */
export function crc32(bytes: Uint8Array)
{
    let crc = 0xffffffff;

    for (const byte of bytes)
    {
        crc = TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
    }

    return (crc ^ 0xffffffff) >>> 0;
}

/** The MS-DOS time and date a ZIP entry is stamped with. */
const dosStamp = (when: Date) => ({
    time: (when.getHours() << 11) | (when.getMinutes() << 5) | Math.floor(when.getSeconds() / 2),
    date: (Math.max(0, when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()
});

/** An archive holding one file, `name`, stored as it is; names are written as UTF-8 (flag bit 11). */
export function zipOne(name: string, data: Uint8Array, when: Date = new Date())
{
    const title = new TextEncoder().encode(name);
    const crc = crc32(data);
    const { time, date } = dosStamp(when);
    const out = new Uint8Array(30 + title.length + data.length + 46 + title.length + 22);
    const view = new DataView(out.buffer);
    let at = 0;

    const u16 = (value: number) =>
    {
        view.setUint16(at, value, true);
        at += 2;
    };
    const u32 = (value: number) =>
    {
        view.setUint32(at, value, true);
        at += 4;
    };
    const header = () =>
    {
        u16(20);
        u16(0x0800);
        u16(0);
        u16(time);
        u16(date);
        u32(crc);
        u32(data.length);
        u32(data.length);
        u16(title.length);
        u16(0);
    };

    u32(LOCAL);
    header();
    out.set(title, at);
    at += title.length;
    out.set(data, at);
    at += data.length;

    const central = at;

    u32(CENTRAL);
    u16(20);
    header();
    u16(0);
    u16(0);
    u16(0);
    u32(0);
    u32(0);
    out.set(title, at);
    at += title.length;

    const centralSize = at - central;

    u32(END);
    u16(0);
    u16(0);
    u16(1);
    u16(1);
    u32(centralSize);
    u32(central);
    u16(0);

    return out;
}

/** Whether `bytes` start the way a ZIP archive does. */
export function isZip(bytes: Uint8Array)
{
    return bytes.length >= 4 && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true) === LOCAL;
}

const inflate = async (bytes: Uint8Array) =>
{
    const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('deflate-raw'));

    return new Uint8Array(await new Response(stream).arrayBuffer());
};

/**
 * The files in an archive, read from its central directory, folders left out. Null for anything
 * that is not one, or that holds an entry it cannot read: encrypted, or compressed some other way.
 */
export async function unzip(bytes: Uint8Array): Promise<{ name: string; data: Uint8Array }[] | null>
{
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;

    for (let at = bytes.length - 22; at >= Math.max(0, bytes.length - END_REACH); at--)
    {
        if (view.getUint32(at, true) === END)
        {
            end = at;
            break;
        }
    }

    if (end < 0)
    {
        return null;
    }

    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    const files: { name: string; data: Uint8Array }[] = [];

    try
    {
        for (let one = 0; one < count; one++)
        {
            if (view.getUint32(at, true) !== CENTRAL)
            {
                return null;
            }

            const flags = view.getUint16(at + 8, true);
            const method = view.getUint16(at + 10, true);
            const crc = view.getUint32(at + 16, true);
            const packed = view.getUint32(at + 20, true);
            const titleLength = view.getUint16(at + 28, true);
            const extraLength = view.getUint16(at + 30, true);
            const commentLength = view.getUint16(at + 32, true);
            const local = view.getUint32(at + 42, true);
            const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + titleLength));

            at += 46 + titleLength + extraLength + commentLength;

            if (name.endsWith('/'))
            {
                continue;
            }

            if ((flags & 1) !== 0 || (method !== 0 && method !== 8) || view.getUint32(local, true) !== LOCAL)
            {
                return null;
            }

            const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
            const raw = bytes.subarray(start, start + packed);
            const data = method === 0 ? raw.slice() : await inflate(raw);

            if (crc32(data) !== crc)
            {
                return null;
            }

            files.push({ name, data });
        }
    }
    catch
    {
        return null;
    }

    return files;
}
