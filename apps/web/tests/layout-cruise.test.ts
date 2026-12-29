import { reserved, structureError } from '@kairopedia/schema/grid'
import { expect, it } from 'vitest'

import { floors } from '../../../packages/data/src/maps/floors.ts'
import { fits } from '@/lib/layout-plan'

const maps = floors['world-cruise-story']!
const stair = { h: 3, key: 'facility:ship-116', w: 3, x: 5, y: 8 }
const wood = { h: 1, key: 'facility:facility-1', w: 1, x: 4, y: 8 }

function deck(level: 'roof' | number, tiles: typeof stair[], height = 40) {
	const layer = level === 'roof' ? level : `deck-${level}`
	const preset = maps.find(p => p.id === `${layer}-${height}`)!
	return { grid: { h: preset.h, w: preset.w }, preset, tiles, zones: [] }
}

it('keeps existing flooring valid when connecting from below', () => {
	const upper = deck(2, [stair, wood])
	expect(fits(upper, wood, 1, maps)).toBe(true)
	const lower = { ...deck(1, []), layers: [upper] }
	expect(fits(lower, stair, undefined, maps)).toBe(true)
	const broken = deck(2, [{ ...stair, w: 1 }, wood])
	expect(fits({ ...lower, layers: [broken] }, stair, undefined, maps)).toBe(false)
	expect(reserved({ ...broken, layers: [deck(1, [stair])] }, maps)).toHaveLength(19)
	const connected = { ...upper, layers: [deck(1, [stair])] }
	expect(reserved(connected, maps)).toEqual([])
	connected.tiles.forEach((tile, i) => expect(fits(connected, tile, i, maps)).toBe(true))
})

it('releases only the aligned landing when connecting from above', () => {
	const upper = { ...deck(2, []), layers: [deck(1, [stair])] }
	expect(reserved(upper, maps)).toHaveLength(19)
	expect(fits(upper, wood, undefined, maps)).toBe(false)
	expect(fits(upper, { ...stair, x: 6 }, undefined, maps)).toBe(false)
	expect(fits(upper, stair, undefined, maps)).toBe(true)
	const connected = { ...upper, tiles: [stair] }
	expect(fits(connected, wood, undefined, maps)).toBe(true)
	expect(fits(connected, { ...wood, x: 5 }, undefined, maps)).toBe(false)
	expect(reserved(connected, maps, 0)).toHaveLength(19)
})

it('keeps the landing when the aligned stair misses the last row of the unvisited roof', () => {
	for (const y of [9, 10]) {
		const tile = { ...stair, y }
		const lower = deck(1, [tile], 35)
		const upper = deck(2, [tile], 35)
		const connected = { ...upper, layers: [lower] }
		expect(fits(lower, tile, 0, maps)).toBe(true)
		expect(fits(upper, tile, 0, maps)).toBe(y === 9)
		expect(reserved(connected, maps)).toHaveLength(y === 9 ? 0 : 19)
		expect(fits(connected, { ...wood, y }, undefined, maps)).toBe(y === 9)
		expect(!structureError({ ...lower, layers: [upper] }, maps, tile, 0)).toBe(y === 9)
	}
})

it('does not allow a chain of aligned stairs to hide an invalid landing at the bow', () => {
	const tile = { ...stair, x: 2, y: 2 }
	const decks = [1, 2, 3].map(level => deck(level, [tile]))
	for (const [i, board] of decks.entries()) {
		const plan = { ...board, layers: decks.toSpliced(i, 1) }
		expect(structureError(plan, maps, tile, 0)).toContain('19')
		expect(reserved(plan, maps)).toHaveLength(i === 0 ? 0 : 19)
	}
})

it('checks the actual roof occupancy before releasing each connected landing', () => {
	const decks = [1, 2, 3].map(level => deck(level, [stair]))
	for (const blocked of [false, true]) {
		const roof = deck('roof', blocked ? [wood] : [])
		for (const [i, board] of decks.entries()) {
			const plan = { ...board, layers: [roof, ...decks.toSpliced(i, 1)] }
			expect(!!structureError(plan, maps, stair, 0)).toBe(blocked)
			expect(reserved(plan, maps)).toHaveLength(i > 0 && blocked ? 19 : 0)
		}
	}
})

it('never treats a stair saved on the roof itself as a connection', () => {
	const tile = { ...stair, y: 7 }
	const lower = deck(1, [tile], 30)
	const roof = deck('roof', [tile], 30)
	expect(reserved({ ...roof, layers: [lower] }, maps)).toHaveLength(19)
	expect(structureError({ ...lower, layers: [roof] }, maps, tile, 0)).toContain('19')
})

it('restores masks across adjacent connections until the missing stair is replaced', () => {
	const tiles = [3, 6, 9].map(x => ({ ...stair, x }))
	const lower = deck(1, tiles)
	const upper = { ...deck(2, tiles.slice(0, 2)), layers: [lower] }
	expect(structureError(upper, maps, tiles[0]!, 0)).toContain('下层梯位')
	expect(reserved(upper, maps)).toHaveLength(3 * 19)
	expect(structureError({ ...lower, layers: [upper] }, maps, tiles[0]!, 0)).toContain('占用')
	expect(fits(upper, tiles[2]!, undefined, maps)).toBe(true)
	const repaired = { ...upper, tiles }
	expect(reserved(repaired, maps)).toHaveLength(0)
	for (const [i, tile] of repaired.tiles.entries()) {
		expect(fits(repaired, tile, i, maps)).toBe(true)
		expect(fits({ ...lower, layers: [repaired] }, tile, i, maps)).toBe(true)
	}
})
