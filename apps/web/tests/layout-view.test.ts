import type { Board } from '@/lib/layout-plan'

import { bridge, extendPark, parade, parkTemplate, reserved, stand, stationMap, stationSections } from '@kairopedia/schema/grid'
import { expect, it } from 'vitest'

import { floors } from '../../../packages/data/src/maps/floors.ts'
import { regions } from '../../../packages/data/src/maps/regions.ts'
import { stages } from '../../../packages/data/src/maps/stages.ts'
import { groundTiles } from '@/lib/layout-game'
import { clearanceOn, constructionTiles, partToShow, tileAt, zoneLabelRow } from '@/lib/layout-view'

const grid = { h: 30, w: 50 }
function floor({ preset, ...rest }: Partial<Board>): Board {
	return { grid: preset ? { h: preset.h, w: preset.w } : grid, preset, tiles: [], zones: [], ...rest }
}

it('pictures one part of the map for all floors, with whatever was built, zoned or dug on any of them', () => {
	const part = partToShow([
		floor({ tiles: [{ h: 1, key: 'inn', w: 2, x: 20, y: 10 }] }),
		floor({ zones: [{ h: 4, label: 'park', w: 3, x: 24, y: 14 }] }),
		// Column 31 of row 5.
		floor({ terrain: { [5 * grid.w + 31]: 1 } }),
		{ ...floor({}), clearance: [{ h: 2, w: 3, x: 10, y: 12 }] },
	])
	expect(part.x).toBeLessThanOrEqual(10)
	expect(part.y).toBeLessThanOrEqual(5)
	expect(part.x + part.w).toBeGreaterThanOrEqual(32)
	expect(part.y + part.h).toBeGreaterThanOrEqual(18)
	expect(part.w * part.h).toBeLessThan(grid.w * grid.h / 2)
})

it('pictures the whole map once most of it is in use', () => {
	const corners = [{ x: 3, y: 2 }, { x: 45, y: 26 }].map(at => ({ ...at, h: 1, key: 'inn', w: 1 }))
	expect(partToShow([floor({ tiles: corners })])).toEqual({ ...grid, x: 0, y: 0 })
})

it('keeps newly opened plots and cleared obstacles in the picture, even far from the only facility', () => {
	const school = floor({ obstacles: true, preset: stages['pocket-academy-3']!.at(-1), tiles: [{ h: 1, key: 'facility:ground', w: 1, x: 34, y: 1 }] })
	expect(partToShow([school]).x).toBeGreaterThan(5)
	expect(partToShow([{ ...school, obstacles: false }])).toEqual({ ...school.grid, x: 0, y: 0 })
	const club = floor({ open: [], preset: regions['basketball-club-story']![0], tiles: [{ h: 1, key: 'facility:facility-f0', w: 1, x: 9, y: 19 }] })
	expect(partToShow([club]).y).toBeGreaterThan(10)
	expect(partToShow([{ ...club, open: ['0'] }])).toEqual({ ...club.grid, x: 0, y: 0 })
})

const stations = floors['station-manager']!
function station(id: string) {
	return floor({ preset: stations.find(p => p.id === id)! })
}

it('shows the extent of a resized platform even when the pieces on both floors are at the other end', () => {
	const lower = station('capital-town-1f-1')
	const upper = station('capital-town-2f-1')
	const sections = stationSections(lower.preset!)
	sections[0]!.right--
	const tiles = [{ direction: 0, h: 1, key: 'facility:facility-c109', w: 1, x: 1, y: 1 }]
	const edited = { ...lower, preset: stationMap(lower.preset!, sections), sections, tiles }
	expect(partToShow([edited, { ...upper, tiles }])).toEqual({ ...lower.grid, x: 0, y: 0 })
})

it('keeps zone names above the arrows, using separate bottom edges for rooms against the ruler or each other', () => {
	const first = { h: 3, w: 4, x: 0, y: 0 }
	const second = { ...first, y: 3 }
	const side = { ...first, x: 4, y: 1 }
	const zones = [first, second, side]
	expect(zoneLabelRow(side, zones)).toEqual({ h: 1, w: 4, x: 4, y: 0 })
	expect(zoneLabelRow(first, zones).y).toBe(2)
	expect(zoneLabelRow(second, zones).y).toBe(5)
	expect(zoneLabelRow(second, [second], 3).y).toBe(5)
})

it('draws the free strip in front of a stair, not the entire collision check or a connected lift', () => {
	const lower = station('healthy-hills-1f-2')
	const upper = station('healthy-hills-2f-2')
	const top = station('healthy-hills-3f-2')
	for (const key of ['facility:facility-c13', 'facility:facility-c305']) {
		const stair = { direction: 0, h: 2, key, w: 2, x: 1, y: 2 }
		const plan = { ...lower, layers: [upper], tiles: [stair] }
		expect(clearanceOn(plan, stations)).toMatchObject([{ h: 1, source: stair, w: 2, x: 1, y: 1 }])
		expect(reserved(plan, stations)).toMatchObject([{ h: 3, w: 2, x: 1, y: 1 }])
	}
	const lift = { direction: 1, h: 2, key: 'facility:facility-c124', w: 2, x: 1, y: 1 }
	const plan = { ...upper, layers: [{ ...lower, tiles: [lift] }, top] }
	expect(clearanceOn(plan, stations)).toMatchObject([{ h: 2, source: lift, w: 2, x: 1, y: 1 }])
	expect(clearanceOn({ ...plan, tiles: [{ ...lift }] }, stations)).toEqual([])
	for (const broken of [{ ...lift, direction: 2 }, { ...lift, w: 1 }]) {
		expect(clearanceOn({ ...plan, tiles: [broken] }, stations).find(rect => rect.source === lift)).toMatchObject({ h: 2, w: 2, x: 1, y: 1 })
	}
})

it('draws and hits crossings above newer tracks while leaving gaps in the plot empty', () => {
	const preset = regions['dream-park-story']![0]!
	for (const { end, gap, gate, key, model, start, y } of [
		{ end: 149, gap: 8, gate: 10, key: bridge, model: 'facility:facility-2', start: 166, y: 6 },
		{ end: 249, gap: 11, gate: 8, key: stand, model: parade, start: 226, y: 11 },
	]) {
		const span = { h: 3, key, w: 1, x: 7, y }
		const track = extendPark(preset, undefined, [{ ...parkTemplate(model)!, x: 6, y: 8 }], 0, start, end)
		if (typeof track === 'string')
			throw new TypeError(track)
		for (const tiles of [[span, track], [track, span]]) {
			const board = floor({ preset, tiles })
			expect(constructionTiles(board, []).visible).toEqual([track, span])
			expect(tileAt(board, { x: 7, y: y + 1 })).toBe(tiles.indexOf(span))
			expect(tileAt(board, { x: 7, y: gate })).toBe(tiles.indexOf(track))
		}
		expect(tileAt(floor({ preset, tiles: [track] }), { x: 7, y: gap })).toBe(-1)
	}
})

it('lists paid ground underneath a building without drawing over it or shifting the other ticks', () => {
	const shop = { h: 1, key: 'facility:facility-c116', w: 1, x: 23, y: 23 }
	const grass = { ...shop, key: 'facility:facility-c2' }
	const sand = { ...grass, key: 'facility:facility-c49', x: 24 }
	const board = floor({ preset: regions['final-frontier-story']![0], terrain: { [23 * 32 + 23]: 2, [23 * 32 + 24]: 49 }, tiles: [shop] })
	const { all, covered, visible } = constructionTiles(board, groundTiles(board))
	expect(covered).toEqual([grass])
	expect(all).toEqual([...visible, grass])
	expect(visible).toEqual([shop, sand])
	expect(all[tileAt({ ...board, tiles: visible }, grass)]).toBe(shop)
	expect(board.tiles).toEqual([shop])
})
