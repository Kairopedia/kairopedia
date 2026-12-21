import { expect, it } from 'vitest'

import game from '../../../packages/data/games/one-piece-grand-gourmet/game.json'
import { linkRect, resizeRects } from '@/lib/layout-coordinates'

it('keeps Baratie’s corner fixed through every expansion and contraction', () => {
	expect(game.layoutAnchor).toBe('bottom-right')
	const start = game.layoutPresets[0]!
	const table = { h: 2, w: 3, x: 17, y: 16 }
	for (const grid of game.layoutPresets) {
		expect(grid.blocked).toContainEqual({ label: '角', x: grid.w - 1, y: grid.h - 1 })
		const expanded = resizeRects([table], start, grid, 'bottom-right')
		expect(expanded).toEqual([{ ...table, x: grid.w - 5, y: grid.h - 5 }])
		expect(resizeRects(expanded, grid, start, 'bottom-right')).toEqual([table])
	}
})

it('clips only the shrinking edges and leaves top-left layouts unchanged', () => {
	const large = { h: 25, w: 27 }
	const small = { h: 21, w: 22 }
	const zone = { h: 4, label: '客席', w: 6, x: 5, y: 4 }
	const zones = [zone, { ...zone, x: 4 }, { ...zone, y: 3 }]
	expect(resizeRects(zones, large, small, 'bottom-right')).toEqual([{ ...zone, x: 0, y: 0 }])
	expect(resizeRects(zones, large, small, undefined)).toEqual(zones)
})

it('round-trips an asymmetric footprint from an original Baratie link', () => {
	const grid = { h: 21, w: 22 }
	const original = { h: 2, w: 3, x: 1, y: 4 }
	const rect = linkRect(grid, original, 'bottom-right')
	expect(rect).toEqual({ h: 2, w: 3, x: 18, y: 15 })
	expect(linkRect(grid, rect, 'bottom-right')).toEqual(original)
})
