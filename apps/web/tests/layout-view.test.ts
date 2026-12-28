import type { Board } from '@/lib/layout-plan'

import { expect, it } from 'vitest'

import { partToShow } from '@/lib/layout-view'

const grid = { h: 30, w: 50 }
const floor = (rest: Partial<Board>): Board => ({ grid, tiles: [], zones: [], ...rest })

it('pictures one part of the map for all floors, with whatever was built, zoned or dug on any of them', () => {
	const part = partToShow([
		floor({ tiles: [{ h: 1, key: 'inn', w: 2, x: 20, y: 10 }] }),
		floor({ zones: [{ h: 4, label: 'park', w: 3, x: 24, y: 14 }] }),
		// Column 31 of row 5.
		floor({ terrain: { [5 * grid.w + 31]: 1 } }),
		{ ...floor({}), clearance: [{ h: 2, w: 3, x: 10, y: 12 }] },
	])
	expect(part.x).toBeLessThanOrEqual(10)
	expect(part.y).toBeLessThanOrEqual(5)
	expect(part.x + part.w).toBeGreaterThanOrEqual(32)
	expect(part.y + part.h).toBeGreaterThanOrEqual(18)
	expect(part.w * part.h).toBeLessThan(grid.w * grid.h / 2)
})

it('pictures the whole map once most of it is in use', () => {
	const corners = [{ x: 3, y: 2 }, { x: 45, y: 26 }].map(at => ({ ...at, h: 1, key: 'inn', w: 1 }))
	expect(partToShow([floor({ tiles: corners })])).toEqual({ ...grid, x: 0, y: 0 })
})
