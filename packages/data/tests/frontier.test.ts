import { frontierAllows, frontierDestruct, frontierMarks, frontierMove, frontierRotate } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import catalog from '../games/final-frontier-story/facility.json'

const key = (id: number) => `facility:facility-c${id}`
const keys = catalog.items.map(item => `facility:${item.id}`)
const cell = (x: number, y: number) => ({ h: 1, w: 1, x, y })

describe('final Frontier Story terrain', () => {
	it('keeps water under removable objects and preserves both islands and shoreline gaps', () => {
		expect(frontierMarks.filter(c => c.label === '海面')).toHaveLength(81)
		expect(frontierMarks.filter(c => c.label === '雪湖')).toHaveLength(31)
		expect(new Set(frontierMarks.map(c => c.y * 32 + c.x)).size).toBe(112)
		expect(frontierAllows(cell(13, 23), key(21))).toBe(false)
		expect(frontierAllows(cell(14, 23), key(21))).toBe(true)
		expect(frontierAllows(cell(24, 5), key(21))).toBe(true)
		expect(frontierAllows(cell(19, 30), key(21))).toBe(true)
		expect(frontierAllows(cell(19, 31), key(21))).toBe(false)
	})

	it('accepts only the bridge and all 15 ground models on either kind of water', () => {
		for (const rect of [cell(2, 2), cell(28, 8)]) {
			expect(frontierAllows(rect)).toBe(false)
			expect(new Set(keys.filter(k => frontierAllows(rect, k)))).toEqual(new Set([
				2,
				18,
				19,
				33,
				48,
				49,
				87,
				158,
				159,
				170,
				171,
				172,
				192,
				200,
				202,
				204,
			].map(key)))
		}
		expect(frontierAllows(cell(31, 31), key(1))).toBe(true)
		expect(frontierAllows(cell(31, 31), key(87))).toBe(true)
	})

	it('checks the full oriented rectangle, including edges before ground exemptions', () => {
		expect(frontierAllows({ h: 1, w: 2, x: 1, y: 2 }, key(59))).toBe(false)
		expect(frontierAllows({ h: 2, w: 1, x: 1, y: 2 }, key(59))).toBe(true)
		expect(frontierAllows({ h: 2, w: 2, x: 28, y: 8 }, key(40))).toBe(false)
		expect(frontierAllows({ h: 2, w: 2, x: 30, y: 30 }, key(40))).toBe(true)
		for (const rect of [cell(-1, 0), cell(1, 32), cell(0.5, 0), { ...cell(31, 0), w: 2 }, { ...cell(0, 0), h: 0 }])
			expect(frontierAllows(rect, key(18))).toBe(false)
	})
})

describe('final Frontier Story static model permissions', () => {
	it('distinguishes rotation from movement and demolition across the catalog', () => {
		expect(keys.filter(frontierRotate)).toHaveLength(105)
		expect(keys.filter(frontierMove)).toHaveLength(121)
		expect(keys.filter(frontierDestruct)).toHaveLength(125)
		expect(keys.filter(k => frontierMove(k) && !frontierDestruct(k))).toEqual([key(69)])
		expect(new Set(keys.filter(k => frontierDestruct(k) && !frontierMove(k)))).toEqual(new Set([1, 157, 201, 203, 261].map(key)))
		expect(frontierRotate(key(70))).toBe(true)
		expect(frontierRotate(key(220))).toBe(false)
		expect(frontierMove(key(220))).toBe(true)
		for (const k of [key(2), key(18), key(94), key(244), key(999)])
			expect([frontierMove(k), frontierRotate(k), frontierDestruct(k)]).toEqual([false, false, false])
	})
})
