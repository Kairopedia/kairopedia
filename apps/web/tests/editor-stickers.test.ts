import assert from 'node:assert/strict'

import { catalogItemSchema } from '@kairopedia/schema'
import { EDITOR_STICKER_NAMES } from '@kairopedia/ui'
import { it } from 'vitest'

it('keeps @kairopedia/ui editor stickers aligned with the catalog schema enum', () => {
	const stickerField = catalogItemSchema.shape.editorComment.unwrap().shape.sticker.unwrap()
	assert.deepEqual([...EDITOR_STICKER_NAMES], [...stickerField.options])
})
