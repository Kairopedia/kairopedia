import { bridge, extendPark, hasCrossing, parade, parkConflict, parkGround, parkOutline, parkTemplate, plotCells, stand, turnRide, validPlot } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import { regions } from '../src/maps/regions.ts'

// Coordinates in layout-placement.md are in original map order.
const at = (x: number, y: number) => x * 14 + y
const old = [131, 117, 103, 89, 75, 76, 77, 78, 79, 93, 107, 121, 135, 134, 133, 132]
const drag = (start: number, end: number, forbidden: number[] = []) => parkOutline(old, start, end, 14, 13, false, forbidden)

describe('switch park outlines', () => {
	it('starts at the transposed extreme and walks in order even on the canvas edge', () => {
		expect(parkOutline([], 0, 3, 2, 2, false, [])).toEqual([2, 0, 1, 3])
		expect(parkOutline([], 0, 12, 5, 6, false, [])).toEqual([10, 5, 0, 1, 2, 7, 12, 11])
		expect(parkOutline([], 12, 0, 5, 6, true, [])).toEqual([0, 1, 2, 7, 12, 11, 10, 5])
		expect(parkOutline([], at(5, 5), at(9, 9), 14, 13, false, [])).toEqual(old)
	})

	it('requires a valid rectangle, an existing start and three hits beyond the start', () => {
		expect(drag(at(5, 5), -1)).toMatch(/范围/)
		expect(drag(at(5, 5), at(5, 9))).toMatch(/宽高/)
		expect(drag(at(6, 6), at(9, 9))).toMatch(/开始/)
		expect(drag(at(5, 5), at(3, 3))).toMatch(/接触/)
		expect(drag(at(5, 5), at(7, 7))).toEqual(old)
	})

	it('removes the shared edge and retraces from the old head', () => {
		const full = drag(at(5, 9), at(1, 5))
		const partial = drag(at(7, 5), at(3, 3))
		if (typeof full === 'string' || typeof partial === 'string')
			throw new TypeError('Expected two valid outlines')
		expect(full).toHaveLength(24)
		expect(full[0]).toBe(old[0])
		expect(full.filter(i => !old.includes(i))).toHaveLength(11)
		expect(old.filter(i => !full.includes(i))).toEqual([76, 77, 78])
		expect(partial).toHaveLength(24)
		expect(partial.filter(i => !old.includes(i))).toHaveLength(9)
		expect(old.filter(i => !partial.includes(i))).toEqual([at(6, 5)])
	})

	it('floods both sides of the shared edge but not the exterior trace or a concave notch', () => {
		for (const cell of [at(7, 7), at(4, 4), old[0]!])
			expect(drag(at(7, 5), at(3, 3), [cell])).toMatch(/通路/)
		expect(drag(at(7, 5), at(3, 3), [at(4, 6), at(3, 8)])).toHaveLength(24)
	})

	it('checks parade passages and preserves the parade head after extension', () => {
		const parade = [...old.slice(4), ...old.slice(0, 4)]
		const extend = (forbidden: number[]) => parkOutline(parade, at(9, 5), at(11, 9), 14, 13, true, forbidden)
		expect(extend([at(10, 7)])).toMatch(/通路/)
		expect(extend([at(12, 7)])).toEqual(parkOutline([], at(5, 5), at(11, 9), 14, 13, true, []))
	})

	it('rejects a preview that swallows the original walk origin and prevents closure', () => {
		expect(drag(at(9, 5), at(11, 9))).toMatch(/重算/)
	})
})

const maps = regions['dream-park-story']!
const park = maps[0]!
const kart = 'facility:facility-2'
const pool = 'facility:facility-21'
const ride = (key: string, x: number, y: number) => ({ ...parkTemplate(key)!, x, y })

function extend(tiles: ReturnType<typeof ride>[], start: number, end: number) {
	const result = extendPark(park, undefined, tiles, 0, start, end)
	if (typeof result === 'string')
		throw new TypeError(result)
	return result
}

describe('shared park plots', () => {
	it('requires the exact exterior walk, not just a connected cycle starting at the gate', () => {
		const track = extend([ride(kart, 6, 8)], 166, 149)
		const { body, gate } = track.plot!
		for (const direction of [2, 1, 3]) {
			const turned = { ...track, ...turnRide(track, direction) }
			const path = turned.plot.body
			expect(validPlot(turned)).toBe(true)
			expect(validPlot({ ...turned, plot: { ...turned.plot, body: [path[0]!, ...path.slice(1).reverse()] } })).toBe(false)
		}
		expect(validPlot({ ...track, plot: { body: body.toSpliced(4, 0, 5, 6), gate } })).toBe(false)
		expect(validPlot(ride('facility:facility-9', 0, 0))).toBe(true)
	})

	it('rejects a one-cell spur that would walk the same edge twice', () => {
		const track = extend([ride(kart, 6, 8)], 166, 149)
		const body = [8, 4, 0, 4, 5, 6, 7, 11, 10, 9]
		expect(validPlot({ ...track, plot: { ...track.plot!, body } })).toBe(false)
	})

	it('rejects a correctly ordered ring with its own entrance enclosed', () => {
		const body = [1, 2, 3, 4, 5, 11, 17, 23, 22, 21, 20, 19, 18, 12, 6, 0]
		const gate = [7, 8, 9, 10, 13, 14, 15, 16]
		expect(validPlot({ ...ride(kart, 6, 8), plot: { body, gate }, w: 6 })).toBe(false)
	})
})

describe('independent park groups', () => {
	it('counts nearby bodies of the same model without adding them to the edited zone', () => {
		const zone = ride(pool, 0, 8)
		const neighbor = ride(pool, 6, 9)
		const grown = extend([zone, neighbor], 165, 146)
		expect(grown.plot!.body).toHaveLength(39)
		expect(plotCells(grown, park.w)).not.toContain(186)
		expect(extendPark(park, undefined, [zone, neighbor], 0, 165, 186)).toMatch(/设施/)
		const gateOnly = { ...neighbor, ...turnRide(neighbor, 3) }
		for (const other of [ride('facility:facility-22', 6, 9), ride(pool, 7, 9), gateOnly])
			expect(extendPark(park, undefined, [zone, other], 0, 165, 146)).toMatch(/接触/)
	})

	it('keeps the repeated corner of a valid walk but not duplicate occupied cells', () => {
		const track = ride(kart, 0, 8)
		const neighbor = ride(kart, 4, 9)
		const grown = extend([track, neighbor], 163, 144)
		expect(plotCells(grown, park.w, grown.plot!.body)).toEqual([180, 160, 161, 162, 163, 143, 144, 164, 163, 183, 182, 181])
		expect(plotCells(grown, park.w)).toHaveLength(19)
		expect(validPlot(grown)).toBe(true)
		expect(extendPark(park, undefined, [track, ride('facility:facility-3', 4, 9)], 0, 163, 144)).toMatch(/接触/)
	})

	it.each([
		{ end: 65, key: kart, start: 160, y: 8 },
		{ end: 165, key: parade, start: 60, y: 0 },
	])('checks all same-model passages when extending $key', ({ end, key, start, y }) => {
		const track = ride(key, 0, y)
		expect(extendPark(park, undefined, [track, ride(key, 1, 4)], 0, start, end)).toMatch(/通路/)
		for (const other of [ride(key, 6, 4), ride('facility:facility-3', 1, 4)])
			expect(validPlot(extend([track, other], start, end))).toBe(true)
	})
})

describe('park crossings and ground', () => {
	const cell = { h: 1, w: 1, x: 7, y: 6 }

	it.each([
		{ end: 149, key: bridge, model: kart, start: 166, y: 6 },
		{ end: 249, key: stand, model: parade, start: 226, y: 11 },
	])('locks only an actual $key and permits paving both ends, not the middle', ({ end, key, model, start, y }) => {
		const track = extend([ride(model, 6, 8)], start, end)
		const span = { ...cell, h: 3, key, y }
		const tiles = [track, span]
		expect(hasCrossing(tiles, 0, park.w)).toBe(true)
		expect(parkConflict(park, undefined, [track], span)).toBeUndefined()
		expect(parkConflict(park, undefined, tiles, { ...track, x: 12 }, 0)).toMatch(/桥或看台/)
		for (const malformed of [{ ...span, h: 1, w: 3 }, { ...span, h: 2 }, { ...span, key: key === bridge ? stand : bridge }, { ...span, x: 6 }]) {
			expect(hasCrossing([track, malformed], 0, park.w)).toBe(false)
			expect(parkConflict(park, undefined, [track], malformed)).toBeTypeOf('string')
			expect(parkConflict(park, undefined, [track, malformed], { ...track, x: 12 }, 0)).toBeUndefined()
			expect(parkGround(park, undefined, { ...cell, x: malformed.x, y }, 'road', [track, malformed])).toMatch(/设施/)
		}
		for (const row of [y, y + 2]) {
			const index = row * park.w + cell.x
			expect(parkGround(park, undefined, { ...cell, y: row }, 'road', tiles)).toEqual({ [index]: 329 })
			expect(parkGround(park, { [index]: 329 }, { ...cell, y: row }, 'grass', tiles)).toEqual({})
		}
		expect(parkGround(park, undefined, span, 'road', tiles)).toMatch(/设施/)
		expect(parkGround(park, undefined, { ...cell, y }, 'road', [...tiles, { ...cell, key: 'facility:facility-14', y }])).toMatch(/设施/)
	})

	it('removes redundant overrides for both default paths and plain ground', () => {
		const road = { ...cell, y: 14 }
		expect(parkGround(park, undefined, road, 'road', [])).toEqual({})
		expect(parkGround(park, { 287: 1 }, road, 'road', [])).toEqual({})
		expect(parkGround(park, { 287: 1 }, cell, 'grass', [])).toEqual({ 287: 1 })
		expect(parkGround(park, { 127: 329 }, cell, 'grass', [])).toEqual({})
	})

	it('does not invent development on a full map or erase it on the round trip', () => {
		const full = maps[1]!
		const grow = maps[2]!
		const outside = { ...cell, x: 33, y: 54 }
		expect(parkGround(full, undefined, outside, 'grass', [])).toEqual({})
		expect(parkGround(grow, undefined, outside, 'develop', [])).toEqual({ 4785: 1 })
		for (const map of [grow, full]) {
			expect(parkGround(map, { 4785: 1 }, outside, 'grass', [])).toEqual({ 4785: 1 })
			expect(parkGround(map, { 4785: 329 }, outside, 'grass', [])).toEqual({ 4785: 1 })
		}
	})
})
