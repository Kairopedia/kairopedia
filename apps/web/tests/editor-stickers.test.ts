import assert from 'node:assert/strict'

import { catalogItemSchema } from '@kairopedia/schema'
import { EDITOR_STICKER_NAMES, EditorSticker } from '@kairopedia/ui'
import { it } from 'vitest'

it('keeps @kairopedia/ui editor stickers aligned with the catalog schema enum', () => {
	const stickerField = catalogItemSchema.shape.editorComment.unwrap().shape.sticker.unwrap()
	assert.deepEqual([...EDITOR_STICKER_NAMES], [...stickerField.options])
})

it('renders every editor sticker on a unified 20x20 grid at 40x40 by default', () => {
	for (const name of EDITOR_STICKER_NAMES) {
		const element = EditorSticker({ name })
		assert.equal(element.props.viewBox, '0 0 20 20', `${name} viewBox`)
		assert.equal(element.props.width, 40, `${name} width`)
		assert.equal(element.props.height, 40, `${name} height`)
	}
})
