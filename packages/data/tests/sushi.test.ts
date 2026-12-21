import { covers, landOpen, sushiWalls } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import { regions } from '../src/maps/regions.ts'

const preset = regions['the-sushi-spinnery']![0]!
const all = preset.areas!.map(area => area.id)
const rows = (length: number, row: string) => Array.from({ length }).fill(row)

function usable(open: string[]) {
	const map = preset
	return Array.from({ length: map.h }, (_, y) => Array.from({ length: map.w }, (_, x) =>
		landOpen(map, open, { h: 1, w: 1, x, y }) ? '.' : '#').join(''))
}

describe('the Sushi Spinnery perimeter', () => {
	it('keeps the initial notch but does not subtract the outer 1×2 entrance from the interior', () => {
		expect(sushiWalls([])).toEqual([])
		expect(usable([])).toEqual([
			...rows(8, '##################'),
			...rows(6, '########..........'),
			...rows(4, '############......'),
		])
		expect(usable(['16']).slice(14)).toEqual(rows(4, '########..........'))
		expect(usable(all)).toEqual(rows(18, '..................'))
	})

	it('moves the right wall of plot 7 when the next plot opens', () => {
		expect(usable(['7']).slice(4, 8)).toEqual(rows(4, '########..########'))
		expect(usable(['7', '8']).slice(4, 8)).toEqual(rows(4, '########......####'))
		expect(usable(['7', '8', '9']).slice(4, 8)).toEqual(rows(4, '########..........'))
	})

	it('wraps a remaining tree plot including its diagonal without duplicating locked cells', () => {
		const open = all.filter(id => id !== '16')
		expect(usable(open).slice(14)).toEqual(rows(4, '......######......'))
		expect(sushiWalls(open)).toHaveLength(8)
		for (const id of all) {
			const others = all.filter(other => other !== id)
			for (const cell of sushiWalls(others)) {
				expect(preset.areas!.find(a => a.id === id)!.rects.some(r => covers(r, cell.x, cell.y)), id).toBe(false)
				expect(landOpen(preset, others, { ...cell, h: 1, w: 1 }), id).toBe(false)
			}
		}
	})
})
