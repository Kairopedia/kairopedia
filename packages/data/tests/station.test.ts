import type { Piece } from '@kairopedia/schema/grid'

import { stationError, stationFootprints, stationLimits, stationMap, stationSections } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import catalog from '../games/station-manager/facility.json'
import { floors } from '../src/maps/floors.ts'

const maps = floors['station-manager']!
const ground = maps.find(p => p.id === 'healthy-hills-1f-0')!
const above = maps.find(p => p.id === 'healthy-hills-2f-3')!

describe('station sections', () => {
	it('reconstructs every original stage including entrances and underground floors', () => {
		for (const preset of maps)
			expect(stationMap(preset, stationSections(preset))).toEqual(preset)
		expect(stationSections(ground)).toEqual([{ kind: 'D', left: 0, right: 0 }])
		expect(stationLimits(ground)).toEqual({ left: 1, right: 2 })
	})

	it('fills only the shared width of U/D and keeps both platform fixtures', () => {
		const sections = stationSections(above)
		sections[0]!.kind = 'U'
		sections[1]!.kind = 'D'
		const full = stationMap(above, sections)
		expect(full.w * full.h - full.blocked.length).toBe(176 - 2)
		expect(full.blocked.filter(c => c.label === '站台设施')).toEqual([{ label: '站台设施', x: 5, y: 2 }, { label: '站台设施', x: 5, y: 8 }])
		sections[0]!.right = 0
		sections[1]!.left = 0
		const { blocked } = stationMap(above, sections)
		expect(blocked.filter(c => c.y === 5)).toHaveLength(above.w - 4)
		expect(blocked.some(c => c.y === 5 && c.x >= 5 && c.x <= 8)).toBe(false)
		expect(blocked.filter(c => c.y === 10)).toHaveLength(above.w)
	})

	it('moves each ground exit independently and forces tracks away from entrances', () => {
		const { blocked, marks } = stationMap(ground, [
			{ kind: 'U', left: -1, right: 1 },
			{ kind: 'F', left: 1, right: 0 },
			{ kind: 'D', left: 0, right: 5 },
		])
		expect(blocked.filter(c => c.label === '梯口').map(c => c.x)).toEqual([12, 8, 16])
		expect(new Set(blocked.filter(c => c.label === '轨道').map(c => c.y))).toEqual(new Set([4, 11]))
		expect(marks?.map(c => c.y)).toEqual([1, 14])
	})
})

const empty = { preset: above, tiles: [] }
function piece(id: number, direction = 0): Piece {
	const item = catalog.items.find(i => i.id === `facility-c${id}`)!
	return { direction, h: 2, key: `${catalog.type}:${item.id}`, w: 2, x: 6, y: 6 }
}

describe('station connections', () => {
	it.each([
		[0, [6, 5, 2, 3], [6, 8, 2, 3], [6, 8]],
		[1, [6, 6, 3, 2], [3, 6, 3, 2], [4, 6]],
		[2, [6, 6, 2, 3], [6, 3, 2, 3], [6, 4]],
		[3, [5, 6, 3, 2], [8, 6, 3, 2], [8, 6]],
	] as const)('converts catalog top-left to both check areas for direction %i', (direction, lower, upper, escalator) => {
		const rect = ([x, y, w = 2, h = 2]: readonly number[]) => ({ h, w, x, y })
		expect(stationFootprints(piece(13, direction))).toEqual({ lower: rect(lower), upper: rect(upper) })
		expect(stationFootprints(piece(305, direction))).toEqual({ lower: rect(lower), upper: rect(escalator) })
	})

	it('checks both landings and disallows standalone upper ends', () => {
		for (const id of [13, 305, 124]) {
			expect(stationError(empty, empty, piece(id))).toBeUndefined()
			expect(stationError(empty, undefined, piece(id))).toBeTruthy()
			expect(stationError({ preset: ground, tiles: [] }, empty, piece(id))).toContain('本层')
		}
		for (const id of [14, 306]) {
			expect(stationFootprints(piece(id))).toBeUndefined()
			expect(stationError(empty, empty, piece(id))).toBeTruthy()
		}
		const occupied = { ...empty, tiles: [{ ...piece(111), h: 1, w: 1, y: 10 }] }
		expect(stationError(empty, occupied, piece(13))).toContain('上层')
		expect(stationError(empty, occupied, piece(305))).toBeUndefined()
		expect(stationError(empty, empty, { ...piece(13), y: 11 })).toContain('上层')
	})

	it('reserves stair fronts relative to the main cell, including the reverse two-cell check', () => {
		const lower = { ...empty, tiles: [piece(13, 2)] }
		expect(stationError(lower, undefined, { ...piece(111), h: 1, w: 1, x: 7, y: 8 })).toBeTruthy()
		expect(stationError(lower, empty, { ...piece(13), y: 4 })).toContain('梯前')
	})

	it('connects upwards from any cell but downwards only from the main cell', () => {
		const lift = piece(124)
		const existing = { ...empty, tiles: [lift] }
		for (const x of [5, 6]) {
			for (const y of [5, 6]) {
				expect(stationError(existing, empty, { ...lift, x, y })).toBeUndefined()
				expect(Boolean(stationError(empty, existing, { ...lift, x, y }))).toBe(x !== 6 || y !== 6)
			}
		}
		expect(stationError(existing, existing, lift)).toBeTruthy()
		expect(stationError(existing, empty, piece(124, 1))).toBeTruthy()
		expect(stationError(existing, empty, { ...lift, x: 7 })).toBeTruthy()
		expect(stationError(empty, { preset: ground, tiles: [] }, { ...lift, y: 2 })).toContain('站台边缘')
	})
})
