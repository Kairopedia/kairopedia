import type { CaveFloor as Floor, Piece } from '@kairopedia/schema/grid'

import { caveError, caveMap, caveTools } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import { floors } from '../src/maps/floors.ts'

const presets = floors['cavern-adventurers']!

function floor(depth: number, terrain: Record<number, number> = {}, tiles: Piece[] = []): Floor {
	return { preset: presets[depth - 1]!, terrain, tiles }
}

function piece(id: number, x = 12, w = 1): Piece {
	return { h: 1, key: `facility:facility-${id}`, w, x, y: 0 }
}

describe('cave placement', () => {
	it('reads all 100 FindFloor rows without changing the original divisions', () => {
		const maps = presets.map(p => caveMap(p))
		const count = (name: string) => maps.flatMap(p => p.marks!.filter(m => m.label.includes(name))).length
		expect(count('骨牢')).toBe(106)
		expect(count('易碎岩')).toBe(441)
		expect(count('洞口')).toBe(15)
		expect(count('天然梯')).toBe(251)
		expect(presets.flatMap(p => p.marks!)).toHaveLength(446)
		expect(caveError(floor(2), undefined, undefined, piece(230, 20, 2))).toBeUndefined()
		expect(caveError(floor(2), undefined, undefined, piece(230, 21, 2))).toBeDefined()
		expect(caveError(floor(4, { 2: 0 }), undefined, undefined, piece(223, 2))).toBeDefined()
	})

	it('joins separated areas after clearing a bone cage and splits them again for type 101', () => {
		const current = floor(2, { 12: caveTools.可达点!, 14: 0 })
		const mark = () => caveMap(current.preset, current.terrain, current.tiles).marks!.find(m => m.x === 14)!.label
		expect(mark()).toContain('区1')
		expect(caveError(current, undefined, undefined, piece(223, 14))).toContain('不可达')
		current.terrain![13] = caveTools.清障!
		expect(mark()).toBe('区0')
		expect(caveError(current, undefined, undefined, piece(223, 14))).toBeUndefined()
		current.tiles.push(piece(293, 13))
		expect(mark()).toContain('不可达')
	})

	it('checks every cell against explicit water and fire, not just wall defaults', () => {
		const wet = floor(4, { 12: 0, 13: caveTools.水! })
		expect(caveError(wet, undefined, undefined, piece(230, 12, 2))).toContain('水')
		for (const id of [227, 241, 248, 249, 255, 262, 273, 278, 279, 238, 239, 240])
			expect(caveError(wet, undefined, undefined, piece(id, 13))).toBeUndefined()
		expect(caveError(wet, undefined, undefined, piece(239))).toContain('水')
		expect(caveError(floor(3, { 12: 1 }), undefined, undefined, piece(240))).toContain('水墙')
		expect(caveError(floor(14, { 12: caveTools.火! }), undefined, undefined, piece(241))).toContain('火')
		expect(caveError(floor(14, { 12: 0 }), undefined, undefined, piece(223))).toContain('生成器')
		expect(caveError(floor(14, { 12: caveTools.干地! }), undefined, undefined, piece(223))).toBeUndefined()
	})

	it('requires bridges on terrain types 20, 98, 100 only', () => {
		expect(caveError(floor(2, { 23: 0 }), undefined, undefined, piece(220, 23))).toBeUndefined()
		for (const code of [20, 98, 99, 100]) {
			const current = floor(3, { 12: code })
			expect(!caveError(current, undefined, undefined, piece(220))).toBe(code !== 99)
			expect(!caveError(current, undefined, undefined, piece(223))).toBe(code === 99)
		}
	})

	it('checks stair separation, surface entrances and known upper cells', () => {
		const current = floor(2, { 10: 0, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0 })
		expect(caveError(current, undefined, undefined, piece(266, 14))).toContain('5')
		expect(caveError(current, undefined, undefined, piece(221, 15))).toBeUndefined()
		expect(caveError(current, floor(1, { 15: 20 }), undefined, piece(221, 15))).toBeDefined()
		expect(caveError(floor(1, { 12: caveTools.地表入口! }), undefined, undefined, piece(221))).toBeUndefined()
		expect(caveError(floor(2, { 12: 0 }), floor(1), undefined, piece(222))).toBeDefined()
		expect(caveError(floor(2, { 12: 0 }, [piece(222, 20)]), undefined, undefined, piece(222))).toBeDefined()
	})

	it('checks atrium across two cells without rejecting ordinary buildings below', () => {
		const current = floor(2, { 12: 0 })
		const atrium = { ...piece(139), key: 'atrium' }
		expect(caveError(current, undefined, floor(3), atrium)).toBeDefined()
		expect(caveError(current, undefined, floor(3, { 12: 0 }, [piece(266)]), atrium)).toBeDefined()
		expect(caveError(current, undefined, floor(3, { 12: 0 }, [piece(223)]), atrium)).toBeUndefined()
		expect(caveError(floor(100, { 12: 0 }), undefined, undefined, atrium)).toBeDefined()
	})
})
