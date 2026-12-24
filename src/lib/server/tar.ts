import { gunzipSync } from 'node:zlib';

export interface TarFile {
	path: string;
	data: Buffer;
}

const LIMIT_FILES = 2000;
const LIMIT_BYTES = 20 * 1024 * 1024;

const field = (b: Buffer, start: number, length: number) =>
	b
		.subarray(start, start + length)
		.toString('utf8')
		.replace(/\0.*$/s, '');

const octal = (b: Buffer, start: number, length: number) =>
	parseInt(field(b, start, length).trim() || '0', 8);

/**
 * Reads the regular files of a tar archive, gzipped or not: what
 * `tar -c -C .memoria .` sends. Long names (GNU and pax) are honoured;
 * links, devices and folders are skipped.
 */
export function readTar(input: Uint8Array): TarFile[] {
	let buf = Buffer.from(input);
	if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf, { maxOutputLength: LIMIT_BYTES });
	const files: TarFile[] = [];
	let longName: string | null = null;
	let paxPath: string | null = null;
	let at = 0;
	let total = 0;
	while (at + 512 <= buf.length) {
		const header = buf.subarray(at, at + 512);
		if (header.every((x) => x === 0)) break;
		const size = octal(header, 124, 12);
		const type = String.fromCharCode(header[156] || 48);
		const ustar = field(header, 257, 6) === 'ustar';
		const prefix = ustar ? field(header, 345, 155) : '';
		const name = field(header, 0, 100);
		const data = buf.subarray(at + 512, at + 512 + size);
		at += 512 + Math.ceil(size / 512) * 512;

		if (type === 'L') {
			longName = data.toString('utf8').replace(/\0.*$/s, '');
			continue;
		}
		if (type === 'x') {
			const m = /\d+ path=([^\n]*)\n/.exec(data.toString('utf8'));
			paxPath = m ? m[1] : null;
			continue;
		}
		const path = (paxPath ?? longName ?? (prefix ? `${prefix}/${name}` : name)).replace(
			/^\.?\/+/,
			''
		);
		longName = paxPath = null;
		if (type !== '0' && type !== '\0') continue;
		total += size;
		if (files.length >= LIMIT_FILES || total > LIMIT_BYTES)
			throw new Error('The archive is too large.');
		files.push({ path, data: Buffer.from(data) });
	}
	return files;
}
