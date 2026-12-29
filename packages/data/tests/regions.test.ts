import type { Game } from '@kairopedia/schema'

import { gameSchema } from '@kairopedia/schema'
import { covers, findStranded, losesShore, stepOf, structureError, terrainAllows } from '@kairopedia/schema/grid'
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

describe('roads and shores of the tropical resort', () => {
	const islands = regions['tropical-resort-story']!
	const map = (id: string) => islands.find(island => island.id === id)!
	const facility = (id: number, x: number, y: number, [w, h] = [1, 1], direction?: number) =>
		({ h: h!, key: `facility:facility-f${id}`, w: w!, x, y, ...(direction !== undefined && { direction }) })
	/** Which of the facilities have no road, by position in the list. */
	const stranded = (id: string, ...tiles: ReturnType<typeof facility>[]) =>
		[...findStranded(map(id), tiles).keys()].map(tile => tiles.indexOf(tile))
	/** Why the game would not build a facility there, with nothing but the others on the island. */
	const refusal = (id: string, tile: ReturnType<typeof facility>, ...others: ReturnType<typeof facility>[]) =>
		structureError({ preset: map(id), tiles: others }, islands, tile)
	const bench = facility(21, 44, 43)

	it('finds a road to everything a new game starts with, except on the islet in the west', () => {
		// Where a00, a02 and a01.map put their signs, benches, bins and stalls. The last bench on each island is added in the grass.
		expect(stranded('south-6', facility(97, 13, 27), facility(21, 13, 28), facility(21, 45, 47), facility(110, 46, 47), facility(120, 44, 49), bench)).toEqual([0, 1, 5])
		expect(stranded('rolling', facility(120, 40, 46), facility(21, 43, 46), facility(110, 44, 46), facility(21, 24, 43))).toEqual([3])
		expect(stranded('central', facility(110, 29, 32), facility(120, 29, 39), facility(21, 29, 40), facility(21, 28, 26))).toEqual([3])
	})

	it('leads visitors over paths, sand and piers, but not over grass or sea', () => {
		expect(stranded('south-0', bench)).toEqual([0])
		expect(stranded('south-0', bench, facility(1, 44, 44))).toEqual([])
		expect(stranded('south-0', bench, facility(2, 44, 44))).toEqual([0])
		// A path that ends in the grass leads nowhere.
		expect(stranded('south-0', bench, facility(1, 44, 42))).toEqual([0])
		const cottage = facility(56, 57, 49, [1, 2], 3)
		expect(stranded('south-0', cottage, facility(17, 56, 50))).toEqual([0])
		expect(stranded('south-0', cottage, facility(17, 56, 50), facility(17, 55, 50))).toEqual([])
		// Nobody visits a flower. Fruit is picked.
		expect(stranded('south-0', facility(29, 44, 43), facility(49, 45, 43))).toEqual([1])
	})

	it('lets visitors through a flower arch on land but not across open water', () => {
		const cottage = facility(56, 56, 49, [1, 2], 3)
		expect(stranded('south-0', bench, facility(103, 44, 44))).toEqual([])
		expect(stranded('south-0', cottage, facility(17, 55, 50))).toEqual([])
		expect(stranded('south-0', cottage, facility(103, 55, 50))).toEqual([0])
	})

	it('looks for the road in front of the doors', () => {
		// The road at (45, 50) ends in the grass. Swimwear opens on the left, the store on the right, the cottage on both.
		const opens = (id: number, x: number) => stranded('south-0', facility(id, x, 51, [2, 1], 0)).length === 0
		expect([42, 38, 52].map(id => [opens(id, 44), opens(id, 45)])).toEqual([[false, true], [true, false], [true, true]])
		// Only the east side of this hotel faces the main road.
		expect([0, 1, 2, 3].filter(direction => stranded('south-0', facility(40, 48, 42, [2, 2], direction)).length === 0)).toEqual([1])
	})

	it('lets visitors through a port or an airport, but no door may open onto one', () => {
		const airport = facility(37, 45, 42, [3, 3], 2)
		// The bench and the shop both stand in the grass, with nothing but the airport beside them.
		expect(stranded('south-0', airport, bench)).toEqual([])
		expect(stranded('south-0', airport, facility(42, 44, 42, [1, 2], 1))).toEqual([1])
		// South of the port, a shop can open onto it or onto the road.
		expect(stranded('south-0', facility(42, 52, 46, [2, 1], 0))).toEqual([0])
		expect(stranded('south-0', facility(42, 52, 46, [1, 2], 3))).toEqual([])
	})

	it('starts from the port, also after the player moves it', () => {
		const port = facility(19, 15, 48, [3, 3], 3)
		const onOldSite = facility(21, 53, 44)
		expect(stranded('south-6', port, facility(21, 13, 50), facility(21, 45, 47))).toEqual([2])
		expect(refusal('south-6', onOldSite)).toContain('港口')
		expect(refusal('south-6', onOldSite, port)).toBeUndefined()
		const shop = facility(42, 52, 46, [2, 1], 0)
		expect(stranded('south-0', shop)).toEqual([0])
		expect(stranded('south-0', facility(19, 52, 38, [3, 3], 3), shop)).toEqual([])
	})

	it('keeps roads and bridges on every other cell', () => {
		for (const id of [16, 20]) {
			expect([[44, 52], [45, 52], [44, 51], [45, 51]].map(([x, y]) => refusal('south-0', facility(id, x!, y!, [2, 2])) === undefined), `${id}`).toEqual([true, false, false, false])
			expect(stepOf(map('south-0'), `facility:facility-f${id}`)).toBe(2)
		}
		// Walkways and piers need no such grid, and other games have a facility 20 of their own.
		expect([1, 17].map(id => refusal('south-0', facility(id, 45, 53)))).toEqual([undefined, undefined])
		expect(stepOf(undefined, 'facility:facility-f20')).toBe(1)
	})

	it('puts a port half on land and half in the shallows', () => {
		const sites = (spots: [number, number][], direction: number) => spots.map(([x, y]) => refusal('south-0', facility(19, x, y, [3, 3], direction)) === undefined)
		// East of the port the land ends at column 54, and in the south at row 54. One cell further out the water is deep.
		expect(sites([[52, 48], [53, 48], [54, 48], [44, 53]], 3)).toEqual([false, true, false, false])
		expect(sites([[44, 52], [44, 53], [44, 54], [53, 48]], 0)).toEqual([false, true, false, false])
		// These channels are as wide as a port, which leaves no land for its door.
		expect([refusal('south-6', facility(19, 35, 48, [3, 3], 3)), refusal('south-6', facility(19, 44, 35, [3, 3], 0))]).not.toContain(undefined)
	})

	it('does not count a conflicting walkway when moving or removing sand that keeps a port in the shallows', () => {
		const island = map('south-0')
		const walkway = facility(1, 56, 45)
		const sand = facility(22, 56, 44)
		const port = facility(19, 53, 44, [3, 3], 3)
		const tiles = [walkway, sand, port]
		const conflicts = new Set([walkway])
		expect(refusal('south-0', walkway, sand, port)).toContain('海面')
		expect(refusal('south-0', port, sand)).toBeUndefined()
		expect(losesShore(island, tiles, 1, undefined, conflicts)).toBe(true)
		expect(losesShore(island, tiles, 1, facility(22, 58, 58), conflicts)).toBe(true)
		expect(losesShore(island, tiles, 0, undefined, conflicts)).toBe(false)
		expect(losesShore(island, [sand, port], 0, undefined, new Set([port]))).toBe(false)
	})

	it('keeps inland buildings off the sea even when sand surrounds their footprint', () => {
		const sand = [facility(22, 38, 16), facility(22, 39, 16), facility(22, 39, 17)]
		// Only the walkway reclaims the last sea cell at (38, 17) under the top right corner.
		expect(refusal('rolling', facility(1, 38, 17), ...sand)).toBeUndefined()
		for (const [id, w, h] of [[28, 3, 2], [37, 3, 3], [39, 2, 1], [40, 2, 2], [52, 2, 1], [78, 2, 1]] as const)
			expect(refusal('rolling', facility(id, 39 - w, 17, [w, h], 2), ...sand), `${id}`).toContain('海面')
	})

	it('keeps bridges off the grass, and walkways and hotels off the shore', () => {
		expect([16, 17, 22].map(id => refusal('south-0', facility(id, 44, 50, id === 16 ? [2, 2] : [1, 1])))).toEqual(Array.from({ length: 3 }, () => expect.stringContaining('草丛')))
		expect([refusal('south-0', facility(1, 44, 50)), refusal('south-0', facility(20, 44, 50, [2, 2]))]).toEqual([undefined, undefined])

		const walkway = facility(1, 54, 48)
		expect(refusal('south-0', walkway)).toContain('海面')
		expect(refusal('south-0', facility(1, 53, 48))).toBeUndefined()
		expect([53, 52].map(x => refusal('south-0', facility(40, x, 48, [2, 2], 2)) === undefined)).toEqual([false, true])
		// A stall may stand by the water.
		expect(refusal('south-0', facility(120, 54, 48))).toBeUndefined()
		// The sea touches it at the corners as well.
		expect(refusal('south-0', walkway, facility(22, 55, 48))).toContain('海面')
		expect(refusal('south-0', walkway, ...[47, 48, 49].map(y => facility(22, 55, y)))).toBeUndefined()
		// Out at sea it needs sand on every side.
		const sand = [47, 48, 49].flatMap(y => [55, 56].map(x => facility(22, x, y))).filter(({ x, y }) => x !== 55 || y !== 48)
		expect(refusal('south-0', facility(1, 55, 48), ...sand)).toBeUndefined()
		expect(refusal('south-0', facility(1, 55, 48), ...sand.slice(1))).toContain('海面')
		// A pier from the start of the game has the sea under it.
		expect(refusal('central', facility(1, 30, 37))).toContain('海面')
	})
})
