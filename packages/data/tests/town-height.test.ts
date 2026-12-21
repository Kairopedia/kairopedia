import { editHeight } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import { towns } from '../src/maps/towns.ts'

describe('town height edits', () => {
	it('draws slopes in map orientation without wrapping at the edges', () => {
		const cells = Array.from<number>({ length: 9 }).fill(0)
		expect(editHeight(cells, 3, 4, true, new Set())).toEqual([12, 3, 7, 4, 20, 2, 8, 1, 5])
		expect(editHeight(cells, 3, 0, true, new Set())).toEqual([20, 2, 0, 1, 5, 0, 0, 0, 0])
		expect(editHeight(cells, 3, 9, true, new Set())).toBeNull()
		expect(cells.every(value => value === 0)).toBe(true)
	})

	it('checks the height cap, all eight levels and all nine occupants', () => {
		const cells = Array.from<number>({ length: 9 }).fill(60)
		expect(editHeight(cells, 3, 4, true, new Set())).toBeNull()
		cells.fill(20)
		expect(editHeight(cells, 3, 4, true, new Set())?.[4]).toBe(40)
		expect(editHeight(cells, 3, 4, true, new Set([4]))).toBeNull()
		for (const value of [12, 120, 220]) {
			cells[8] = value
			expect(editHeight(cells, 3, 4, true, new Set())).toBeNull()
		}
	})

	it('prefers the straight knight-step candidate, falls back, or rolls back', () => {
		const cells = Array.from<number>({ length: 25 }).fill(0)
		cells[19] = 20
		expect(editHeight(cells, 5, 12, true, new Set())?.[13]).toBe(20)
		cells[9] = 100
		expect(editHeight(cells, 5, 12, true, new Set())?.[18]).toBe(20)
		cells[9] = 0
		const before = cells.slice()
		expect(editHeight(cells, 5, 12, true, new Set([19]))).toBeNull()
		expect(cells).toEqual(before)
	})

	it('lowers only H, even under roads, water or buildings', () => {
		const cells = [121, 211, 40, 0]
		const occupied = new Set([2])
		expect(editHeight(cells, 2, 0, false, occupied)).toEqual([101, 211, 40, 0])
		expect(editHeight(cells, 2, 1, false, occupied)).toEqual([121, 200, 40, 0])
		expect(editHeight(cells, 2, 2, false, occupied)).toEqual([121, 211, 20, 0])
		expect(editHeight(cells, 2, 3, false, occupied)).not.toBe(cells)
	})

	it('replays every starting cell against layout-placement.md with original buffers', () => {
		const maps = [...towns['oh-edo-towns']!, ...towns['venture-towns']!]
		const occupied = new Set<number>()
		expect(maps.map(({ heights, id, label, marks, w }) => {
			const cells = heights!.slice()
			for (const mark of marks!) {
				const i = mark.y * w + mark.x
				cells[i] = cells[i]! + (mark.label.includes('水域') ? 200 : mark.label.includes('道路') ? 100 : 0)
			}
			let raised = 0
			let recursive = 0
			let lowered = 0
			let max = 0
			for (const [i, value] of cells.entries()) {
				if (editHeight(cells, w, i, false, occupied, id)![i] !== value)
					lowered++
				const next = editHeight(cells, w, i, true, occupied, id)
				if (!next)
					continue
				raised++
				if (next.some((v, j) => j !== i && Math.floor(v / 20) > Math.floor(cells[j]! / 20)))
					recursive++
				max = Math.max(max, next.filter((v, j) => v !== cells[j]).length)
			}
			return [label, raised, recursive, lowered, max]
		})).toEqual([
			['平凡之国', 481, 66, 129, 13],
			['山谷之国', 427, 74, 187, 13],
			['海川之国', 319, 42, 96, 13],
			['明朗城', 372, 38, 92, 13],
			['运河城', 381, 112, 203, 13],
			['火山城', 308, 99, 451, 16],
			['密林村', 269, 110, 297, 15],
			['摩托城', 431, 41, 56, 13],
		])
	})
})
