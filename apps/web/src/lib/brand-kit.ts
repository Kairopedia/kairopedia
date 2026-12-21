import { KAIRO_BOOK_LOGO_PATHS } from '@kairopedia/ui'

export type LockupText = 'KAIRO-UI' | 'KAIROPEDIA'

type GlyphKey = '-' | 'A' | 'D' | 'E' | 'I' | 'K' | 'O' | 'P' | 'R' | 'U'

export const LOCKUP_WORDMARK_X = 21
export const LOCKUP_WORDMARK_Y = 6
const WORDMARK_LETTER_GAP = 2

/** Native Silkscreen 400 uppercase bitmap glyphs (5px tall) matching the site wordmark. */
const PIXEL_GLYPHS: Record<GlyphKey, readonly string[]> = {
	'-': [
		'...',
		'...',
		'###',
		'...',
		'...',
	],
	'A': [
		'.##.',
		'#..#',
		'####',
		'#..#',
		'#..#',
	],
	'D': [
		'###.',
		'#..#',
		'#..#',
		'#..#',
		'###.',
	],
	'E': [
		'###',
		'#..',
		'###',
		'#..',
		'###',
	],
	'I': [
		'#',
		'#',
		'#',
		'#',
		'#',
	],
	'K': [
		'#..#',
		'#.#.',
		'##..',
		'#.#.',
		'#..#',
	],
	'O': [
		'.##.',
		'#..#',
		'#..#',
		'#..#',
		'.##.',
	],
	'P': [
		'###.',
		'#..#',
		'###.',
		'#...',
		'#...',
	],
	'R': [
		'###.',
		'#..#',
		'###.',
		'#.#.',
		'#..#',
	],
	'U': [
		'#..#',
		'#..#',
		'#..#',
		'#..#',
		'.##.',
	],
}

export function buildWordmarkPath(text: LockupText, offsetX = 0, offsetY = 0): { d: string, width: number } {
	const parts: string[] = []
	let cursorX = offsetX

	for (let i = 0; i < text.length; i += 1) {
		const ch = text[i] as GlyphKey
		const rows = PIXEL_GLYPHS[ch]
		const glyphWidth = rows[0]!.length
		rows.forEach((row, ry) => {
			let rx = 0
			while (rx < glyphWidth) {
				if (row[rx] !== '#') {
					rx += 1
					continue
				}
				const start = rx
				while (rx < glyphWidth && row[rx] === '#') {
					rx += 1
				}
				parts.push(`M${cursorX + start} ${offsetY + ry}h${rx - start}v1h-${rx - start}z`)
			}
		})
		cursorX += glyphWidth + (i < text.length - 1 ? WORDMARK_LETTER_GAP : 0)
	}

	return { d: parts.join(''), width: cursorX - offsetX }
}

export interface LockupSvgOptions {
	accentColor?: string
	text: LockupText
	textColor: string
}

export function getLockupDimensions(text: LockupText): { height: number, width: number } {
	const { width } = buildWordmarkPath(text)
	return { height: 16, width: LOCKUP_WORDMARK_X + width }
}

/** Full horizontal logo + pixel wordmark lockup with zero font dependencies. */
export function buildLockupSvg({ accentColor, text, textColor }: LockupSvgOptions): string {
	const { d, width: wordmarkWidth } = buildWordmarkPath(text, LOCKUP_WORDMARK_X, LOCKUP_WORDMARK_Y)
	const totalWidth = LOCKUP_WORDMARK_X + wordmarkWidth

	const bookLayers = KAIRO_BOOK_LOGO_PATHS.map(
		layer => `\t\t<path d="${layer.d}" fill="${layer.fill}" />`,
	)
	const wordmarkFill = accentColor ?? textColor

	const lines = [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} 16" shape-rendering="crispEdges">`,
		'\t<g>',
		...bookLayers,
		'\t</g>',
		`\t<path d="${d}" fill="${wordmarkFill}" />`,
		'</svg>',
		'',
	]
	return lines.join('\n')
}

export interface AvatarSvgOptions {
	background: string
	padding?: number
	rounded?: boolean
}

/** Square or rounded-square avatar container around the 16×16 book logo. */
export function buildAvatarSvg({ background, padding = 4, rounded = true }: AvatarSvgOptions): string {
	const size = 16 + padding * 2
	const rx = rounded ? Math.round(size * 0.2) : 0
	const bookLayers = KAIRO_BOOK_LOGO_PATHS.map(
		layer => `\t\t<path d="${layer.d}" fill="${layer.fill}" />`,
	)
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">`,
		`\t<rect fill="${background}" height="${size}"${rx > 0 ? ` rx="${rx}"` : ''} width="${size}" />`,
		`\t<g transform="translate(${padding} ${padding})">`,
		...bookLayers,
		'\t</g>',
		'</svg>',
		'',
	].join('\n')
}

/** Set explicit integer width/height on the root <svg> tag for crisp rasterization. */
export function scaleSvgDimensions(svg: string, width: number, height: number): string {
	return svg.replace(/<svg\b([^>]*)>/, (_match, rawAttrs: string) => {
		const cleaned = rawAttrs
			.replace(/\s+width="[^"]*"/g, '')
			.replace(/\s+height="[^"]*"/g, '')
		return `<svg${cleaned} width="${width}" height="${height}">`
	})
}

export function buildBrandKitReadme(): string {
	return [
		'Kairopedia Brand Kit',
		'====================',
		'',
		'https://kairopedia.com/brand',
		'https://ui.kairopedia.com/design',
		'',
		'Contents',
		'--------',
		'- logo/        16×16 pixel book mark (SVG + 512px PNG)',
		'- lockups/     KAIROPEDIA & KAIRO-UI horizontal lockups (SVG + 16× PNG, zero font deps)',
		'- avatars/     Square rounded avatar containers (SVG + 576px PNG)',
		'- mascot/      Xat mascot & all 25 editor stickers (20×20 SVG + Xat 400px PNG)',
		'- pattern/     160×160 seamless footer motif tile (SVG)',
		'',
		'Guidelines',
		'----------',
		'- Scale pixel assets at integer multiples using nearest-neighbor (image-rendering: pixelated).',
		'- Keep clear space around the logo and lockups; do not stretch, skew, blur, or recolor book layers.',
		'- Pixel fonts: Fusion Pixel 12px Proportional SC & Silkscreen (weight 400 only, no faux bold).',
		'',
		'Copyright Boundary',
		'------------------',
		'This kit includes ONLY Kairopedia original visual assets (MIT / community attribution).',
		'It does NOT include official game icons, screenshots, catalog art, or character sprites.',
		'All game assets belong to © Kairosoft Co., Ltd. and respective rights holders.',
		'',
	].join('\n')
}

export async function svgToPngBlob(svg: string, width: number, height: number): Promise<Blob> {
	const sized = scaleSvgDimensions(svg, width, height)
	const svgBlob = new Blob([sized], { type: 'image/svg+xml;charset=utf-8' })
	const url = URL.createObjectURL(svgBlob)
	try {
		const image = await new Promise<HTMLImageElement>((resolve, reject) => {
			const img = new Image()
			img.onload = () => resolve(img)
			img.onerror = () => reject(new Error('Failed to load SVG into image'))
			img.src = url
		})
		const canvas = document.createElement('canvas')
		canvas.width = width
		canvas.height = height
		const context = canvas.getContext('2d')
		if (!context) {
			throw new Error('Canvas 2D context unavailable')
		}
		context.imageSmoothingEnabled = false
		context.drawImage(image, 0, 0, width, height)
		const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
		if (!blob) {
			throw new Error('Failed to encode PNG blob')
		}
		return blob
	}
	finally {
		URL.revokeObjectURL(url)
	}
}

export function downloadBlob(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob)
	const anchor = document.createElement('a')
	anchor.download = filename
	anchor.href = url
	document.body.append(anchor)
	anchor.click()
	anchor.remove()
	setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadText(content: string, filename: string, mimeType = 'image/svg+xml;charset=utf-8'): void {
	downloadBlob(new Blob([content], { type: mimeType }), filename)
}

/* -------------------------------------------------------------------------- */
/* Minimal zero-dependency ZIP writer (STORE method 0, IEEE CRC32)            */
/* -------------------------------------------------------------------------- */

export interface ZipEntry {
	data: string | Uint8Array
	name: string
}

const CRC32_TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i += 1) {
	let c = i
	for (let k = 0; k < 8; k += 1) {
		c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
	}
	CRC32_TABLE[i] = c >>> 0
}

function crc32(bytes: Uint8Array): number {
	let crc = 0xFFFFFFFF
	for (let i = 0; i < bytes.length; i += 1) {
		crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xFF]! ^ (crc >>> 8)
	}
	return (crc ^ 0xFFFFFFFF) >>> 0
}

const textEncoder = new TextEncoder()

export function createZipBlob(entries: readonly ZipEntry[]): Blob {
	const localChunks: Uint8Array[] = []
	const centralChunks: Uint8Array[] = []
	let offset = 0

	for (const entry of entries) {
		const nameBytes = textEncoder.encode(entry.name)
		const dataBytes = typeof entry.data === 'string' ? textEncoder.encode(entry.data) : entry.data
		const checksum = crc32(dataBytes)

		const localHeader = new Uint8Array(30 + nameBytes.length)
		const lv = new DataView(localHeader.buffer)
		lv.setUint32(0, 0x04034B50, true) // Local file header signature
		lv.setUint16(4, 20, true) // Version needed (2.0)
		lv.setUint16(6, 0x0800, true) // UTF-8 filename flag
		lv.setUint16(8, 0, true) // Compression: STORE
		lv.setUint16(10, 0, true) // Mod time
		lv.setUint16(12, 0, true) // Mod date
		lv.setUint32(14, checksum, true)
		lv.setUint32(18, dataBytes.length, true)
		lv.setUint32(22, dataBytes.length, true)
		lv.setUint16(26, nameBytes.length, true)
		lv.setUint16(28, 0, true) // Extra field length
		localHeader.set(nameBytes, 30)

		const centralHeader = new Uint8Array(46 + nameBytes.length)
		const cv = new DataView(centralHeader.buffer)
		cv.setUint32(0, 0x02014B50, true) // Central directory header signature
		cv.setUint16(4, 20, true) // Version made by
		cv.setUint16(6, 20, true) // Version needed
		cv.setUint16(8, 0x0800, true) // UTF-8 filename flag
		cv.setUint16(10, 0, true) // Compression: STORE
		cv.setUint16(12, 0, true)
		cv.setUint16(14, 0, true)
		cv.setUint32(16, checksum, true)
		cv.setUint32(20, dataBytes.length, true)
		cv.setUint32(24, dataBytes.length, true)
		cv.setUint16(28, nameBytes.length, true)
		cv.setUint16(30, 0, true) // Extra length
		cv.setUint16(32, 0, true) // Comment length
		cv.setUint16(34, 0, true) // Disk start
		cv.setUint16(36, 0, true) // Internal attrs
		cv.setUint32(38, 0, true) // External attrs
		cv.setUint32(42, offset, true) // Local header offset
		centralHeader.set(nameBytes, 46)

		localChunks.push(localHeader, dataBytes)
		centralChunks.push(centralHeader)
		offset += localHeader.length + dataBytes.length
	}

	const centralSize = centralChunks.reduce((sum, chunk) => sum + chunk.length, 0)
	const eocd = new Uint8Array(22)
	const ev = new DataView(eocd.buffer)
	ev.setUint32(0, 0x06054B50, true) // End of central directory signature
	ev.setUint16(4, 0, true)
	ev.setUint16(6, 0, true)
	ev.setUint16(8, entries.length, true)
	ev.setUint16(10, entries.length, true)
	ev.setUint32(12, centralSize, true)
	ev.setUint32(16, offset, true)
	ev.setUint16(20, 0, true)

	const parts: BlobPart[] = [...localChunks, ...centralChunks, eocd].map(chunk => chunk.slice())
	return new Blob(parts, { type: 'application/zip' })
}
