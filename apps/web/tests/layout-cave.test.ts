import type { Board } from '@/lib/layout-plan'

import { caveMap, structureError } from '@kairopedia/schema/grid'
import { expect, it } from 'vitest'

import facilities from '../../../packages/data/games/cavern-adventurers/facilities.json'
import { floors } from '../../../packages/data/src/maps/floors.ts'
import { caveAccessError, fits } from '@/lib/layout-plan'
import { terrainChange } from '@/lib/layout-terrain'

const maps = floors['cavern-adventurers']!

function level(depth: number, terrain: Board['terrain'], tiles: Board['tiles'] = []) {
	const preset = maps[depth - 1]!
	return { grid: { h: preset.h, w: preset.w }, preset, terrain, tiles, zones: [] }
}

function piece(id: number, x: number, w = 1) {
	return { h: 1, key: `facility:facility-${id}`, w, x, y: 0 }
}

it('keeps a stair with a blocked landing from opening its room, including either end of a dig', () => {
	const stair = piece(221, 15)
	const warehouse = piece(223, 16)
	const dig = { ...warehouse, key: 'atrium' }
	const middle = level(3, { 7: 5 }, [stair])
	const bottom = level(4, { 16: 6 })
	for (const open of [false, true]) {
		const top = level(2, open ? { 15: 6, 16: 6 } : { 16: 6 })
		const plan = { ...middle, layers: [top, bottom] }
		const map = caveMap(plan.preset, plan.terrain, plan.tiles, top)
		expect(map.blocked.some(cell => cell.x === warehouse.x)).toBe(!open)
		expect(fits(plan, stair, 0, maps)).toBe(open)
		expect(fits(plan, { ...stair, x: 16 }, 0, maps)).toBe(open)
		expect(fits(plan, warehouse, undefined, maps)).toBe(open)
		expect(!structureError(plan, maps, dig)).toBe(open)
		expect(!structureError({ ...top, layers: [middle] }, maps, dig)).toBe(open)
	}
	// Without a known entrance, a broken stair must not isolate the other room either.
	expect(fits(level(3, { 7: 6 }, [stair]), piece(223, 7), undefined, maps)).toBe(true)
})

it('keeps the natural stair when moving a conflicting stair off its cell', () => {
	const above = level(1, { 14: 5, 15: 6 })
	const floor = level(2, { 10: 0, 11: 6, 12: 6, 13: 6, 14: 6, 15: 6 }, [piece(221, 10)])
	const plan = { ...floor, layers: [above] }
	expect(fits(plan, piece(221, 14), 0, maps)).toBe(false)
	expect(fits(plan, piece(221, 15), 0, maps)).toBe(true)
})

it('resolves access from the top across several saved floors, including an unedited landing', () => {
	const top = level(3, { 7: 5 }, [piece(221, 15)])
	const terrain = { 7: 5, 16: 6, 17: 6 }
	const middle = level(4, terrain, [piece(266, 16)])
	const stair = piece(221, 16)
	const plan = { ...level(5, terrain, [stair]), layers: [middle, top] }
	const fixed = { ...plan, layers: [middle, level(2, { 15: 6 }), top] }
	expect(fits(plan, stair, 0, maps)).toBe(false)
	expect(fits(plan, piece(223, 17), undefined, maps)).toBe(false)
	expect(fits(fixed, stair, 0, maps)).toBe(true)
	expect(fits(fixed, piece(223, 17), undefined, maps)).toBe(true)
})

it('does not count a stair on forbidden ground or without the required surface entrance', () => {
	for (const ground of [1, 4, 10, 20, 98, 99, 100, 204]) {
		const plan = { ...level(3, { 7: 5, 15: ground }, [piece(221, 15)]), layers: [level(2, { 15: 6 })] }
		expect(fits(plan, piece(223, 16), undefined, maps), String(ground)).toBe(false)
	}
	const surface = level(1, {}, [piece(221, 14)])
	expect(fits(surface, piece(223, 15), undefined, maps)).toBe(false)
	expect(fits({ ...surface, terrain: { 14: 8 } }, piece(223, 15), undefined, maps)).toBe(true)
})

it('lets either too-close stair be removed, but protects both rooms at exactly five cells', () => {
	for (const x of [14, 16, 17]) {
		const above = level(2, { 12: 6, [x]: 6 })
		const tiles = [piece(221, 12), piece(266, x), piece(223, 11), piece(223, x + 1)]
		const plan = { ...level(3, { 7: 5, 11: 6, 12: 6, 13: 2, [x]: 6, [x + 1]: 6 }, tiles), layers: [above] }
		for (const [i, tile] of tiles.entries())
			expect(fits(plan, tile, i, maps)).toBe(x === 17)
		for (const i of [0, 1]) {
			const next = { ...plan, tiles: tiles.toSpliced(i, 1) }
			expect(!caveAccessError(next, maps, plan)).toBe(x < 17)
			expect(fits(next, next.tiles[0]!, 0, maps)).toBe(true)
		}
	}
})

it('checks all catalog widths even on ground where a mismatched footprint would fit', () => {
	for (const { id, stats } of facilities.items) {
		const w = Number(stats.size.split('×')[0])
		const tile = { h: 1, key: `facility:${id}`, w, x: 15, y: 0 }
		const ground = id === 'facility-220' ? 20 : [238, 239, 240].some(n => id === `facility-${n}`) ? 10 : 6
		const plan = { ...level(3, { 15: ground, 16: ground, 17: ground, 18: ground }), layers: [level(2, { 15: 6, 16: 6 })] }
		expect(structureError(plan, maps, tile), id).toBeUndefined()
		expect(structureError(plan, maps, { ...tile, w: w === 1 ? 2 : w - 1 }), id).toContain('尺寸')
	}
})

it('never lets a wrong-size warehouse or stair grant access or veto a terrain repair', () => {
	const top = level(2, { 15: 6, 16: 6, 17: 6 })
	for (const w of [1, 2]) {
		const warehouse = level(3, {}, [piece(223, 15, w)])
		const stair = level(3, { 7: 5, 17: 6 }, [piece(221, 15, w)])
		expect(fits({ ...stair, layers: [top] }, piece(223, 17), undefined, maps)).toBe(w === 1)
		expect(fits({ ...stair, layers: [top], terrain: { 17: 6 } }, piece(266, 17), undefined, maps)).toBe(w === 2)
		const marker = terrainChange(warehouse, 'cave:可达点', piece(223, 7), maps)
		const block = terrainChange({ ...top, layers: [stair] }, 'cave:障碍', piece(223, 15), maps)
		if (w === 1) {
			expect(marker).toContain('本层')
			expect(block).toContain('下层')
		}
		else {
			expect(marker).toMatchObject({ terrain: { 7: 5 } })
			expect(block).toMatchObject({ terrain: { 15: 2 } })
		}
	}
})
