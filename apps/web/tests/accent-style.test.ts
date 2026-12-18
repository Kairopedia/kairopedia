import assert from 'node:assert/strict'

import { accentColorSchema } from '@kairopedia/schema'
import { ACCENT_STYLE, KAIRO_ACCENTS } from '@kairopedia/ui'
import { it } from 'vitest'

it('keeps @kairopedia/ui accents aligned with the schema accentColor enum', () => {
	assert.deepEqual([...KAIRO_ACCENTS], [...accentColorSchema.options])
	assert.deepEqual(Object.keys(ACCENT_STYLE), [...accentColorSchema.options])
})
