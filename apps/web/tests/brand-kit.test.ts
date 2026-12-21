import assert from 'node:assert/strict'

import {
	bookLogoSvg,
	EDITOR_STICKER_NAMES,
	editorStickerSvg,
	KAIRO_BOOK_LOGO_PATHS,
} from '@kairopedia/ui'
import { describe, it } from 'vitest'

import {
	buildAvatarSvg,
	buildLockupSvg,
	createZipBlob,
	getLockupDimensions,
	scaleSvgDimensions,
} from '@/lib/brand-kit'

describe('brand kit SVG generators', () => {
	it('serializes the 16x16 book logo with every color layer', () => {
		const svg = bookLogoSvg()
		assert.match(svg, /viewBox="0 0 16 16"/)
		assert.match(svg, /shape-rendering="crispEdges"/)
		for (const layer of KAIRO_BOOK_LOGO_PATHS) {
			assert.ok(svg.includes(`fill="${layer.fill}"`), `missing fill ${layer.fill}`)
		}
	})

	it('serializes all 25 editor stickers on a unified 20x20 grid', () => {
		for (const name of EDITOR_STICKER_NAMES) {
			const svg = editorStickerSvg(name)
			assert.match(svg, /viewBox="0 0 20 20"/, `${name} viewBox`)
			assert.match(svg, /width="40"/, `${name} width`)
			assert.match(svg, /height="40"/, `${name} height`)
			assert.match(svg, /shape-rendering="crispEdges"/, `${name} shape-rendering`)
		}
	})

	it('builds font-free horizontal lockup SVGs for KAIROPEDIA and KAIRO-UI', () => {
		for (const text of ['KAIROPEDIA', 'KAIRO-UI'] as const) {
			const dims = getLockupDimensions(text)
			const svg = buildLockupSvg({ text, textColor: '#2C2119' })
			assert.equal(dims.height, 16)
			assert.ok(dims.width > 50)
			assert.ok(svg.includes(`viewBox="0 0 ${dims.width} 16"`))
			assert.ok(svg.includes('shape-rendering="crispEdges"'))
			assert.ok(!svg.includes('<text'), 'lockup should not depend on external fonts')
			assert.ok(svg.includes('fill="#2C2119"'))
			for (const layer of KAIRO_BOOK_LOGO_PATHS) {
				assert.ok(svg.includes(`fill="${layer.fill}"`))
			}
		}
	})

	it('builds avatar containers and rewrites root SVG dimensions', () => {
		const avatar = buildAvatarSvg({ background: '#FAF8F3', padding: 4, rounded: true })
		assert.ok(avatar.includes('viewBox="0 0 24 24"'))
		assert.ok(avatar.includes('fill="#FAF8F3"'))

		const resized = scaleSvgDimensions(avatar, 576, 576)
		const resizedAgain = scaleSvgDimensions(resized, 256, 256)
		const rootTag = resizedAgain.match(/<svg\b[^>]*>/)?.[0] ?? ''
		assert.ok(resized.includes('width="576"'))
		assert.ok(resized.includes('height="576"'))
		assert.ok(rootTag.includes('width="256"'))
		assert.ok(rootTag.includes('height="256"'))
		assert.equal(rootTag.match(/width="/g)?.length, 1)
	})

	it('creates a valid uncompressed ZIP blob with local headers and EOCD', async () => {
		const blob = createZipBlob([
			{ data: 'hello brand kit', name: 'README.txt' },
			{ data: new Uint8Array([1, 2, 3, 4]), name: 'nested/data.bin' },
		])
		const bytes = new Uint8Array(await blob.arrayBuffer())
		const view = new DataView(bytes.buffer)
		assert.equal(view.getUint32(0, true), 0x04034B50) // PK\x03\x04
		assert.equal(view.getUint32(bytes.length - 22, true), 0x06054B50) // PK\x05\x06
		assert.equal(view.getUint16(bytes.length - 12, true), 2) // 2 entries
		const text = new TextDecoder().decode(bytes)
		assert.ok(text.includes('README.txt'))
		assert.ok(text.includes('nested/data.bin'))
	})
})
