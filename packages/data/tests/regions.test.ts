import type { Game } from '@kairopedia/schema'

import { gameSchema } from '@kairopedia/schema'
import { covers, terrainAllows } from '@kairopedia/schema/grid'
import { describe, expect, it } from 'vitest'

import { regions } from '../src/maps/regions.ts'

type Preset = NonNullable<Game['layoutPresets']>[number]

function initial({ areas = [], blocked, h, w }: Preset) {
	return w * h - blocked.length - areas.flatMap(area => area.rects).reduce((n, box) => n + box.w * box.h, 0)
}

describe('regional maps', () => {
	it('keeps locked plots disjoint from each other and fixed obstacles', () => {
		expect(Object.keys(regions)).toHaveLength(12)
		for (const presets of Object.values(regions)) {
			gameSchema.shape.layoutPresets.parse(presets)
			for (const map of presets) {
				const occupied = new Set(map.blocked.map(({ x, y }) => y * map.w + x))
				for (const { h, w, x, y } of map.areas?.flatMap(area => area.rects) ?? []) {
					for (let row = y; row < y + h; row++) {
						for (let col = x; col < x + w; col++)
							occupied.add(row * map.w + col)
					}
				}
				expect(map.w * map.h - occupied.size, map.id).toBe(initial(map))
			}
		}
	})

	it('keeps the starting plots open and the four entrance cells fixed', () => {
		const cities = regions['heian-city-story']!
		expect(cities.map(initial)).toEqual([144, 144, 144])
		expect(cities[0]!.areas!.filter(a => !a.requires)).toHaveLength(6)
		const inn = regions['hot-springs-story-2']![0]!
		expect(initial(inn)).toBe(24 * 24 - 4)
		expect(inn.blocked.map(c => [c.x + inn.origin!.x, c.y + inn.origin!.y])).toEqual([[62, 63], [63, 63], [64, 63], [65, 63]])
		const sushi = regions['the-sushi-spinnery']![0]!
		expect(initial(sushi)).toBe(10 * 10 - 16)
		expect(sushi.areas).toHaveLength(17)
	})

	it('opens the zero-durability cell immediately and preserves the southern island gap', () => {
		const planet = regions['final-frontier-story']!
		expect([0, 4, 9, 14, 19, 24, 29, 30].map(i => initial(planet[i]!))).toEqual([78, 135, 256, 432, 622, 754, 974, 1024])
		expect(planet[0]!.blocked).not.toContainEqual(expect.objectContaining({ x: 27, y: 23 }))
		const islands = regions['tropical-resort-story']!
		expect(islands.map(initial)).toEqual([576, 960, 1344, 1600, 2400, 2960, 3600, 3600, 3600])
		expect(islands[2]!.blocked).toContainEqual(expect.objectContaining({ x: 35, y: 35 }))
		expect(new Set(islands.map(map => map.layer)).size).toBe(3)
	})

	it('retains disconnected lots and the reclaimable row on the third town island', () => {
		const islands = regions['dream-town-island']!
		expect(islands.map(initial)).toEqual([408, 529, 702 + 51])
		expect(islands[1]!.areas![3]!.rects).toHaveLength(2)
		expect(islands[2]!.areas![4]!.rects).toContainEqual({ h: 1, w: 2, x: 51, y: 79 })
		expect(islands[2]!.marks!.filter(c => c.y === 79)).toHaveLength(80)
	})

	it('marks ocean separately from plot ownership on all three islands', () => {
		const islands = regions['dream-town-island']!
		expect(islands.map(({ areas, marks, w }) => {
			const locked = areas!.flatMap(a => a.rects)
			expect(marks!.every(c => c.label === '海面（可填海）')).toBe(true)
			expect(new Set(marks!.map(c => c.y * w + c.x)).size).toBe(marks!.length)
			return [marks!.length, marks!.filter(c => !locked.some(box => covers(box, c.x, c.y))).length]
		})).toEqual([[1534, 59], [1446, 89], [1682, 178]])
	})

	it('allows each game’s bridge over its rivers only after opening the plot', () => {
		const cities = regions['heian-city-story']!
		const farm = regions['pocket-harvest']![0]!
		expect(cities.map(c => c.marks!.length)).toEqual([96, 115, 168])
		// map02.mab 在这两格的河流 29 上已有桥 95。
		for (const y of [27, 28]) {
			const rect = { h: 1, w: 1, x: 26, y }
			expect(terrainAllows(cities[2], [], rect, 'facility:facility-b95')).toBe(true)
			expect(terrainAllows(cities[2], [], rect, 'facility:facility-b6')).toBe(false)
		}
		expect(farm.marks!.filter(c => c.label === '河道')).toHaveLength(49)
		for (const map of [...cities, farm]) {
			const key = map === farm ? 'facility:facility-f16' : 'facility:facility-b95'
			const river = { ...map.marks![0]!, h: 1, w: 1 }
			const open = map.areas!.map(a => a.id)
			expect(terrainAllows(map, [], river, key)).toBe(false)
			expect(terrainAllows(map, open, river, key)).toBe(true)
			expect(terrainAllows(map, open, river)).toBe(false)
		}
	})

	it('allows either route across rows and separates the clubhouse', () => {
		const club = regions['basketball-club-story']![0]!
		expect(initial(club)).toBe(150)
		expect(club.areas!.slice(2, 4).map(a => a.requires)).toEqual([['1', '4'], ['2', '5']])
		const golf = regions['forest-golf-planner']!
		expect(golf.map(initial)).toEqual([1056, 96])
		expect(golf[0]!.layer).not.toBe(golf[1]!.layer)
		expect(golf[0]!.areas!.slice(2, 5).map(a => a.requires)).toEqual([['0', '3'], ['1', '2'], ['2', '3']])
	})

	it('does not block entire lots for rivers or entrances', () => {
		const farm = regions['pocket-harvest']![0]!
		expect(initial(farm)).toBe(70)
		expect(farm.areas!.map(({ rects }) => rects.reduce((count, { h, w, x, y }) => count + w * h
			- farm.marks!.filter(c => c.x >= x && c.x < x + w && c.y >= y && c.y < y + h).length, 0)))
			.toEqual([70, 35, 35, 42, 66, 42, 49, 49, 35, 42, 37, 71, 40, 33, 16])
		const astro = regions['epic-astro-story']![0]!
		expect(initial(astro)).toBe(36)
		expect(astro.marks!.filter(c => c.label === '宽河')).toHaveLength(99)
	})

	it('transposes the Switch park and carries paths to the full map without per-cell areas', () => {
		const parks = regions['dream-park-story']!
		expect(parks.map(p => [p.w, p.h, p.areas])).toEqual([[20, 20, undefined], [88, 74, undefined], [88, 74, undefined]])
		const start = parks[0]!
		const park = parks[1]!
		expect(start.layer).toBe(park.layer)
		expect(start.origin).toEqual({ x: 45, y: 65 })
		expect(park.origin).toEqual({ x: 11, y: 11 })
		expect(start.marks).toHaveLength(46)
		expect(park.marks!.filter(c => c.label === '通道')).toEqual(start.marks!.map(({ label, x, y }) => ({ label, x: x + 34, y: y + 54 })))
		expect(park.marks!.filter(c => c.label === '开拓需装备')).toHaveLength(3376)
	})

	it('preserves hotel wing holes and the irregular edges of both slopes', () => {
		const ski = regions['shiny-ski-resort']!
		expect(ski.map(initial)).toEqual([117, 195, 299, 391, 483, 579, 711, 130, 180, 230, 310, 410, 486, 618, 225, 342])
		expect(ski.slice(14).map(p => [p.areas!.length, p.w * p.h - p.blocked.length])).toEqual([[178, 1827], [413, 4059]])
	})
})
