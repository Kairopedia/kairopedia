import assert from 'node:assert/strict'

import { it } from 'vitest'

import { packRows, unpackRows } from '@/lib/page-rows'
import { entrySourceSites } from '@/lib/source-sites'

it('preserves sparse rows and item order through hydration', () => {
	const rows = [
		{ bonus: 0, items: [3, 0, 3], verified: false },
		{ items: [0, 1], note: '"A&B"\n中文', verified: true },
		{ stats: { cost: 0 } },
	]
	assert.deepEqual(unpackRows(packRows(rows)), rows)
	assert.deepEqual(unpackRows(packRows([])), [])
})

it('publishes only the WikiWiki game link from mixed entry sources', () => {
	const internal = 'Switch 版游戏数据：xls/English.lproj/Item.txt 第 3 行'
	assert.deepEqual(entrySourceSites([{ source: internal }]), [])
	assert.deepEqual(entrySourceSites([
		{ source: `${internal}；https://wikiwiki.jp/kairoparknew/zoo/06#animal` },
		{ source: 'https://wikiwiki.jp/kairoparknew/zoo/02' },
	]), [{ host: 'wikiwiki.jp', pages: [{ href: 'https://wikiwiki.jp/kairoparknew/zoo', label: '本作首页' }] }])
})
