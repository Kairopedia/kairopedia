import assert from 'node:assert/strict'

import { it } from 'vitest'

import { getOtherNames, getSearchAliases } from '@/lib/data.ts'

it('keeps distinct translations with their source without repeating displayed names', () => {
	const alias = { name: '农民', note: '识君版' }
	const entry = {
		names: { 'ja': '農家', 'zh-Hans': '农夫', 'zh-Hant': '農夫' },
		otherNames: [{ name: '农夫' }, { name: '農家' }, { name: '農夫' }, alias, { name: '农民' }],
	}
	assert.deepEqual(getOtherNames(entry), [alias])
	assert.deepEqual(getSearchAliases(entry), ['農夫', '农民'])
})

it('does not show an alias section for a traditional translation alone', () => {
	const entry = { names: { 'zh-Hans': '咖啡店', 'zh-Hant': '咖啡廳' }, otherNames: [] }
	assert.deepEqual(getOtherNames(entry), [])
	assert.deepEqual(getSearchAliases(entry), ['咖啡廳'])
})
