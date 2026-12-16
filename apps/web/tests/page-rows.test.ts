import assert from 'node:assert/strict'

import { it } from 'vitest'

import { packRows, unpackRows } from '@/lib/page-rows'

it('preserves sparse rows, item order and exact citations through hydration', () => {
	const rows = [
		{ bonus: 0, items: [3, 0, 3], source: 'https://example.org/a#4', verified: false },
		{ items: [0, 1], note: '"A&B"\n中文', source: 'https://example.org/a#5；https://example.org/b#2', verified: true },
		{ source: '参考资料', stats: { cost: 0 } },
		{ id: 'no-source' },
	]
	assert.deepEqual(unpackRows(packRows(rows)), rows)
	assert.deepEqual(unpackRows(packRows([])), [])
})
