import type { Game } from '@kairopedia/schema'

import { gameSchema } from '@kairopedia/schema'
import { describe, expect, it } from 'vitest'

import apartment from '../games/dream-house-days/facility.json'
import { floors } from '../src/maps/floors.ts'

type Preset = NonNullable<Game['layoutPresets']>[number]

function available({ blocked, h, w }: Preset) {
	return w * h - blocked.length
}

describe('floor presets', () => {
	it('keeps every layer addressable with valid local coordinates and distinct IDs', () => {
		for (const presets of Object.values(floors)) {
			gameSchema.shape.layoutPresets.parse(presets)
			expect(presets.every(p => p.layer)).toBe(true)
		}
	})

	it('keeps the four historical DX IDs, rebuilds stairs and shifts the central pillars', () => {
		const ships = floors['high-sea-saga']!
		expect(ships.map(p => p.id)).toEqual(expect.arrayContaining(['upper-dx', 'lower-dx', 'upper-hard', 'lower-hard']))
		expect(ships.map(p => p.w)).toEqual([7, 5, 9, 7, 13, 11, 15, 13, 19, 17])
		for (const { blocked, h, origin, w } of ships) {
			const col = (w - 1) / 2
			expect(origin!.x + h).toBe(16)
			expect(blocked.filter(c => c.label === '柱').map(c => [c.x, c.y])).toEqual((h === 10 ? [2, 7] : [2, 7, 10]).map(y => [col, y]))
			expect(blocked.filter(c => c.label === '梯').map(c => [c.x, c.y])).toEqual([[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]])
		}
	})

	it('adds airship pillars only at expansions II and V on each deck', () => {
		const ships = floors['skyship-quest-story']!
		expect(ships.map(p => p.h)).toEqual([9, 8, 11, 10, 15, 14, 17, 16, 21, 20, 23, 22])
		expect(ships.map(p => p.blocked.length)).toEqual([5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 7, 7])
		expect(ships.slice(-2).flatMap(p => p.blocked.filter(c => c.label === '柱').map(c => [c.x, c.y])))
			.toEqual([[7, 3], [7, 11], [7, 19], [6, 3], [6, 10], [6, 18]])
	})

	it('counts actual cruise floors, not hull spans, and inserts only inside the growing deck', () => {
		const decks = floors['world-cruise-story']!
		const stages = [30, 33, 35, 38, 40, 42].map(h => decks.filter(p => p.h === h))
		expect(stages.map(stage => stage.reduce((sum, p) => sum + available(p), 0))).toEqual([214, 280, 478, 577, 830, 1105])
		expect(stages.map(stage => stage.reduce((sum, p) => sum + available(p) - p.marks!.length, 0))).toEqual([132, 165, 352, 418, 660, 924])
		expect(decks.filter(p => p.layer === 'roof').map(p => p.insert)).toEqual([0, 3, 3, 6, 6, 6].map(count => ({ at: 10, count })))
		expect(stages.at(-1)!.map(p => p.insert?.count)).toEqual([12, 7, 2, 0, 6])
	})

	it('retains both apartment orientations and both doors of template 15', () => {
		const rooms = floors['dream-house-days']!
		expect(rooms).toHaveLength(15)
		expect(rooms[4]).toMatchObject({ h: 16, w: 8 })
		expect(rooms[6]).toMatchObject({ h: 8, w: 16 })
		expect(rooms[11]!.marks!.filter(c => c.label === '左门' || c.label === '右门').map(c => [c.x, c.y])).toEqual([[13, 5], [3, 13]])
		expect(rooms[11]!.marks!.filter(c => c.label === '室内门').map(c => [c.x, c.y])).toEqual([[8, 3], [8, 9]])
		expect(rooms[12]!.marks!.filter(c => c.label === '阳台')).toHaveLength(32)
	})

	it('applies DX ground permissions to every room using the 149 facility keys', () => {
		const rooms = floors['dream-house-days']!
		const rules = rooms[0]!.terrainOnly!
		for (const room of rooms)
			expect(room.terrainOnly).toEqual(rules)
		const keys = apartment.items.map(item => `facility:${item.id}`)
		expect(keys).toHaveLength(149)
		expect(new Set(Object.values(rules).flat())).toEqual(new Set(keys))
		const ids = (label: string) => rules[label]!.map(key => Number(key.slice('facility:chip-'.length))).sort((a, b) => a - b)
		expect(ids('走廊')).toEqual([83, 126, 147, 148, 252])
		expect(ids('阳台底')).toEqual([1, 2, 3, 4, 12, 38, 105, 106, 112, 113, 146, 253, 254, 255, 256, 257])
		expect(ids('阳台')).toEqual([12, 105, 106, 112, 113, 142, 146, 253])
		expect(ids('室内')).toHaveLength(134)
		const outside = new Set(['走廊', '阳台底', '阳台'].flatMap(ids))
		expect(ids('室内').filter(id => outside.has(id))).toEqual([105, 106, 112, 113, 142, 252, 253])
	})

	it('fills station gaps only between compatible floors and reserves rebuilt exits', () => {
		const maps = floors['station-manager']!
		expect(maps.filter(p => p.layer === 'healthy-hills-1f').map(available)).toEqual([10, 46, 109, 188])
		expect(maps.filter(p => p.layer === 'healthy-hills-2f').map(available)).toEqual([64, 144, 224])
		const totals = new Map<string, number>()
		for (const p of maps.filter(p => p.id.endsWith(`-${(p.h - 1) / 5}`))) {
			const station = p.label.split(' · ')[0]!
			totals.set(station, (totals.get(station) ?? 0) + available(p))
		}
		expect([...totals.values()]).toEqual([636, 497, 1292, 1436, 1674, 2172, 2227, 2599])
	})

	it('keeps the mall entrance fixed in source coordinates and supports multi-floor tenants', () => {
		const mall = floors['mega-mall-story-2']!
		expect(mall[0]).toMatchObject({ h: 5, origin: { x: 6, y: 8 }, w: 12 })
		expect(mall).toContainEqual(expect.objectContaining({ h: 20, w: 24 }))
		expect(mall).toContainEqual(expect.objectContaining({ h: 8, origin: { x: 0, y: 0 }, w: 24 }))
		for (const p of mall.filter(p => p.layer === 'above'))
			expect(p.marks!.map(c => [c.x + p.origin!.x, c.y + p.origin!.y])).toEqual([[11, 8], [12, 8]])
		expect(floors['pocket-clothier']!.map(available)).toEqual(Array.from({ length: 8 }).fill(144))
		expect(floors['the-pyraplex']![0]).toMatchObject({ blocked: [], h: 12, w: 31 })
	})

	it('marks all 446 initial cave divisions without blocking diggable cells', () => {
		const caves = floors['cavern-adventurers']!
		expect(caves).toHaveLength(100)
		expect(caves.every(p => available(p) === 27)).toBe(true)
		expect(caves.flatMap(p => p.marks!)).toHaveLength(446)
		expect(caves.filter(p => !p.marks!.length).map(p => p.origin?.y)).toEqual([2, 54, 55, 62, 75])
	})
})
