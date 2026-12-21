import { astroAllows, astroAutomatic, astroMarks, resolveAreas } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import catalog from '../games/epic-astro-story/facilities.json'
import { regions } from '../src/maps/regions.ts'

const planet = regions['epic-astro-story']![0]!
const cells = Array.from({ length: 24 * 24 }, (_, i) => ({ h: 1, w: 1, x: i % 24, y: Math.floor(i / 24) }))

describe('epic Astro Story planet', () => {
	it('matches the five buildGrounds groups for all 23 catalog entries', () => {
		const marks = new Map(astroMarks.map(({ label, x, y }) => [24 * y + x, label]))
		expect(marks.size).toBe(576 - 140)
		expect(catalog.items).toHaveLength(23)
		for (const { id, stats } of catalog.items) {
			const allowed = stats.terrain.split('、')
			const expected = cells.filter((_, i) => allowed.includes(marks.get(i) ?? '荒原'))
			expect(cells.filter(rect => astroAllows(rect, `facility:${id}`)), id).toEqual(expected)
		}
	})

	it('keeps the river crossings, cleared deposits and permanent obstacles distinct', () => {
		const positions = (label: string) => astroMarks.filter(c => c.label === label).map(c => [c.x, c.y])
		expect(positions('宽河')).toHaveLength(99)
		expect(positions('小河')).toEqual([[16, 6], [16, 7], [4, 13]])
		expect(['雪原', '沙漠', '熔岩高原', '沼泽'].map(label => positions(label).length)).toEqual([153, 113, 13, 26])
		expect(astroAllows({ h: 1, w: 1, x: 4, y: 14 }, 'facility:facility-f103')).toBe(true)
		for (const [x, y] of [[7, 4], [13, 4], [3, 16], [0, 19], [24, 0]] as const)
			expect(astroAllows({ h: 1, w: 1, x, y }, 'facility:facility-2')).toBe(false)
		expect(astroAllows({ h: 3, w: 3, x: 0, y: 3 }, 'facility:facility-1')).toBe(false)
	})

	it('opens only the connected component until exploration reaches the southeast', () => {
		const open = (...requested: string[]) => resolveAreas(planet, requested)
		expect(astroAutomatic.size).toBe(14)
		expect(open()).toEqual([])
		expect(open('0-3')).toHaveLength(12)
		expect(open('0-3')).toContain('5-0')
		expect(open('0-3', '4-6')).not.toContain('5-7')
		expect(open('0-3', '4-6', '4-7')).toContain('7-7')
		const manual = planet.areas!.map(a => a.id).filter(id => !astroAutomatic.has(id))
		expect(manual).toHaveLength(46)
		expect(open(...manual)).toHaveLength(60)
	})
})
