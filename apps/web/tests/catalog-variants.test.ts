import type { CatalogRowView } from '@/components/catalog-table'

import assert from 'node:assert/strict'

import { it } from 'vitest'

import { labelVariants } from '@/lib/catalog-variants'

it('distinguishes all namesakes by a shared field without changing exact search names', () => {
	const rows: CatalogRowView[] = [2, 20, 36].map(wins => ({
		category: '投资',
		id: `expand-${wins}`,
		name: '总店扩张',
		stats: { condition: `事件条件：赢得${wins}次大赛` },
		verified: false,
	}))
	labelVariants({ rows, stats: [{ key: 'condition', label: '条件', suffix: '' }] })
	assert.deepEqual(rows.map(row => row.variant), ['赢得2次大赛', '赢得20次大赛', '赢得36次大赛'])
	assert.ok(rows.every(row => row.name === '总店扩张'))
})

it('keeps tab numbering when the only comparison field is missing for one peer', () => {
	const rows: CatalogRowView[] = ['车站', '市场', '车站'].map((name, index) => ({
		id: String(index),
		name,
		stats: {},
		verified: false,
	}))
	rows[0].category = '小型'
	labelVariants({ rows, stats: [] })
	assert.deepEqual(rows.map(row => row.variant), ['#001', undefined, '#003'])
})
