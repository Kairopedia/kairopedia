import assert from 'node:assert/strict'

import { it } from 'vitest'

import { entryHref, findEntries, prepareEntries } from '@/lib/entry-search'

const entries = prepareEntries([{
	entries: [['g1', '苹果派', 'Apple Pie', 1], ['g2', '苹果', '蘋果 g3', 2]],
	game: 'shops',
	gameName: '商店街',
	type: 'product',
	typeLabel: '商品',
}])

it('narrows by game without returning its entire catalog and ranks exact matches first', () => {
	assert.deepEqual(findEntries(entries, ['商店街']), [])
	assert.deepEqual(findEntries(entries, ['商店街', '苹果']).map(item => item.name), ['苹果', '苹果派'])
	assert.deepEqual(findEntries(entries, ['商品', 'pie']).map(entryHref), ['/games/shops/catalog?type=product&q=%E8%8B%B9%E6%9E%9C%E6%B4%BE'])
})

it('keeps aliases and secondary IDs searchable without losing the exact group link', () => {
	for (const term of ['蘋果', 'g3', 'shops:product:g2']) {
		assert.deepEqual(findEntries(entries, [term]).map(entryHref), ['/games/shops/catalog?type=product&q=%E8%8B%B9%E6%9E%9C&exact=1'])
	}
})
