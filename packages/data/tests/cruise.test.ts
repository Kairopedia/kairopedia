import { cruiseClearance, cruiseError } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import catalog from '../games/world-cruise-story/facility.json'
import { floors } from '../src/maps/floors.ts'

const decks = floors['world-cruise-story']!
const stairs = { h: 3, key: 'facility:ship-116', w: 3, x: 5, y: 8 }
const painting = { h: 1, key: 'facility:ship-142', w: 1, x: 2, y: 3 }

function floor(id: string, tiles: typeof stairs[] = []) {
	return { preset: decks.find(p => p.id === id)!, tiles }
}

describe('placement in World Cruise Story', () => {
	it('uses the catalog keys and sizes, not the internal combined stair model', () => {
		for (const tile of [stairs, painting]) {
			const item = catalog.items.find(i => `${catalog.type}:${i.id}` === tile.key)
			expect(item?.stats.size).toBe(`${tile.w}×${tile.h}`)
		}
		expect(cruiseClearance(painting)).toEqual([])
		expect(cruiseError(floor('roof-30'), undefined, { ...painting, key: 'facility:ship-140' })).toBeUndefined()
	})

	it('accepts only indoor cells next to the two paintable wall runs on every hull', () => {
		for (const preset of decks) {
			const allowed = []
			for (let y = 0; y < preset.h; y++) {
				for (let x = 0; x < preset.w; x++) {
					if (!cruiseError({ preset, tiles: [] }, undefined, { ...painting, x, y }))
						allowed.push([x, y])
				}
			}
			const end = preset.insert!.at + preset.insert!.count - 1
			expect(allowed).toEqual(preset.layer === 'roof'
				? []
				: [
						...Array.from({ length: 11 }, (_, i) => [2 + i, 2]),
						...Array.from({ length: end - 2 }, (_, i) => [2, 3 + i]),
					])
		}
	})

	it('reserves the asymmetric 19-cell mask relative to the top left', () => {
		expect(cruiseClearance(stairs)).toEqual([
			[5, 6, 7],
			[4, 5, 6, 7, 8],
			[4, 5, 6, 7, 8],
			[5, 6, 7],
			[5, 6, 7],
		].flatMap((xs, i) => xs.map(x => ({ h: 1, w: 1, x, y: 7 + i }))))
	})

	it('checks the actual upper floor including roof holes and expansion rows', () => {
		expect(cruiseError(floor('deck-1-30'), floor('roof-30'), stairs)).toMatch(/上一层/)
		expect(cruiseError(floor('deck-1-33'), floor('roof-33'), stairs)).toBeUndefined()
		expect(cruiseError(floor('deck-1-33'), floor('roof-33'), { ...stairs, y: 7 })).toMatch(/上一层/)
		expect(cruiseError(floor('roof-33'), undefined, stairs)).toMatch(/顶层/)
		expect(cruiseError(floor('deck-1-33'), floor('roof-33'), { ...stairs, y: 18 })).toMatch(/室内/)
	})

	it('allows aligned stairs but rejects offset stairs and partial upper overlaps', () => {
		const lower = floor('deck-1-42')
		const check = (tile: typeof stairs) => cruiseError(lower, floor('deck-2-42', [tile]), stairs)
		expect(check({ ...stairs })).toBeUndefined()
		expect(check({ ...stairs, x: 6 })).toMatch(/占用/)
		expect(check({ ...painting, w: 3, x: 2, y: 8 })).toMatch(/占用/)
		expect(check({ ...painting, w: 3, x: 2, y: 10 })).toBeUndefined()
	})
})
