import type { Preset } from '@kairopedia/schema/grid'

import { bridge, canRotate, extendPark, hasCrossing, localDirections, losesSupport, parkTemplate, plotCells, resolveAreas, stationSections, terrainAllows, turnRide } from '@kairopedia/schema/grid'
import { expect, it } from 'vitest'

import { restaurantDebris, restaurantRules } from '../../../packages/data/src/maps/baratie.ts'
import { floors } from '../../../packages/data/src/maps/floors.ts'
import { regions } from '../../../packages/data/src/maps/regions.ts'
import { stages } from '../../../packages/data/src/maps/stages.ts'
import { towns } from '../../../packages/data/src/maps/towns.ts'
import { resizeRects } from '@/lib/layout-coordinates'
import { putDown } from '@/lib/layout-game'
import { blocksLowerFloor, changeBoard, counts, decodePlan, encodePlan, fits, isProtected, moveRestriction } from '@/lib/layout-plan'
import { packPreset, plannerMaps, sameStage, unpackPreset } from '@/lib/layout-presets'
import { editTerrain, restaurantFloor, terrainChange, visibleTerrain } from '@/lib/layout-terrain'

const tile = { h: 1, key: 'facility:chair', w: 1, x: 2, y: 2 }

function board(preset: Preset) {
	return { grid: { h: preset.h, w: preset.w }, preset, tiles: [tile], zones: [] }
}

it('rejects overlapping zones in shared plans, including saved floors', () => {
	const room = { floorKey: 'mat', h: 4, label: 'A', w: 4, x: 0, y: 0 }
	const plan = { grid: { h: 8, w: 4 }, tiles: [], zones: [room, { ...room, floorKey: 'rug', y: 4 }] }
	const decode = (value: Parameters<typeof encodePlan>[0]) => decodePlan(encodePlan(value, undefined), [], undefined)
	expect(decode(plan)?.zones).toEqual(plan.zones)
	const overlap = { ...plan, zones: [room, { ...room, floorKey: 'rug', y: 3 }] }
	expect(decode(overlap)).toBeNull()
	expect(decode({ ...plan, layers: [overlap] })).toBeNull()
})

it('does not downgrade a mismatched preset to a custom grid', () => {
	const maps = towns['oh-edo-towns']!
	const plan = { ...board(maps[0]!), grid: { h: 24, w: 25 } }
	expect(decodePlan(encodePlan(plan, undefined), maps, undefined)).toBeNull()
	expect(decodePlan(encodePlan({ ...plan, preset: undefined }, undefined), maps, undefined)?.grid).toEqual(plan.grid)
})

it('requires unique floors and one ship length even behind a custom grid', () => {
	const maps = floors['world-cruise-story']!
	const deck = (id: string) => board(maps.find(p => p.id === id)!)
	const first = deck('deck-1-35')
	const read = (layers: typeof first[]) => decodePlan(encodePlan({ ...first, layers, preset: undefined }, undefined), maps, undefined)
	expect(read([first, deck('deck-2-35')])).not.toBeNull()
	expect(read([first, first])).toBeNull()
	expect(read([first, deck('deck-2-38')])).toBeNull()
	const townMaps = towns['oh-edo-towns']!
	const town = board(townMaps[0]!)
	expect(decodePlan(encodePlan({ ...town, layers: [town] }, undefined), townMaps, undefined)).toBeNull()
})

it('only imports reclaimed land in open areas and requires an area list', () => {
	const preset = regions['dream-town-island']![0]!
	const open = preset.areas!.map(area => area.id)
	const read = (o: unknown) => decodePlan(btoa(JSON.stringify({ e: [[0, 1, 0]], g: [preset.w, preset.h], o, p: preset.id, t: [], v: 1, z: [] })), [preset], undefined)
	expect(read(open)?.terrain).toEqual({ 0: 0 })
	expect(read([])).toBeNull()
	expect(read(open.join(','))).toBeNull()
})

it('rejects roads on corner slopes and water on straight slopes', () => {
	for (const [preset, i, code] of [[towns['oh-edo-towns']![0]!, 44, 108], [towns['venture-towns']![0]!, 0, 132]] as const) {
		const read = (value: number) => decodePlan(encodePlan({ ...board(preset), terrain: { [i]: value } }, undefined), [preset], undefined)
		expect(read(code)).toBeNull()
		expect(read(201)).toBeNull()
		expect(read(104)).not.toBeNull()
		expect(read(220)).not.toBeNull()
	}
})

it('rejects isolated development but accepts connected roads in either index order', () => {
	const maps = regions['dream-park-story']!
	const grow = board(maps.find(p => p.id === 'park-grow')!)
	const read = (terrain: Record<number, number>) => decodePlan(encodePlan({ ...grow, terrain, tiles: [] }, undefined), maps, undefined)
	expect(read({ 4784: 329, 4785: 1 })).not.toBeNull()
	expect(read({ 0: 1, 4784: 329, 4785: 1 })).toBeNull()
})

it('requires a real track with an intact gate on park maps only', () => {
	const maps = regions['dream-park-story']!
	const ride = parkTemplate('facility:facility-2')!
	const marker = { ...tile, key: ride.key }
	const plan = { ...board(maps[0]!), tiles: [marker] }
	expect(decodePlan(encodePlan({ ...plan, preset: undefined }, undefined), maps, undefined)).not.toBeNull()
	expect(decodePlan(encodePlan(plan, undefined), maps, undefined)).toBeNull()
	const { body, gate } = ride.plot!
	;[body[1], body[3]] = [body[3]!, body[1]!]
	expect(decodePlan(encodePlan({ ...plan, tiles: [ride] }, undefined), maps, undefined)).toBeNull()
	;[body[1], body[3]] = [body[3]!, body[1]!]
	;[body[0], gate[5]] = [gate[5]!, body[0]!]
	expect(decodePlan(encodePlan({ ...plan, tiles: [ride] }, undefined), maps, undefined)).toBeNull()
})

it('rejects a truncated ride even when the original gate survives', () => {
	const maps = regions['dream-park-story']!
	const ride = parkTemplate('facility:facility-2')!
	const broken = { ...ride, plot: { ...ride.plot!, body: [0] } }
	const link = encodePlan({ ...board(maps[0]!), tiles: [broken] }, undefined)
	expect(decodePlan(link, maps, undefined)).toBeNull()
})

it('keeps the original track head facing its gate when extending a turned ride', () => {
	const maps = regions['dream-park-story']!
	const preset = maps[0]!
	const ride = parkTemplate('facility:facility-2')!
	const turned = { ...ride, ...turnRide(ride, 1), x: 8, y: 8 }
	const extended = extendPark(preset, undefined, [turned], 0, 229, 267)
	if (typeof extended === 'string')
		throw new TypeError(extended)
	expect(plotCells(extended, 20, extended.plot!.body)).toEqual([229, 249, 269, 268, 267, 247, 227, 228, 208, 188, 168, 169, 189, 209])
	const piece = { ...ride, cycle: '213', label: '轨道', size: '可变' }
	const link = encodePlan({ ...board(preset), tiles: [extended] }, undefined)
	expect(decodePlan(link, maps, undefined, { catalog: new Map([[ride.key, piece]]), shelves: new Map() })?.tiles).toEqual([extended])
})

it('preserves the gate and usable interior when extending and sharing a ride', () => {
	const maps = regions['dream-park-story']!
	const preset = maps[0]!
	const ride = { ...parkTemplate('facility:facility-2')!, x: 6, y: 8 }
	const extended = extendPark(preset, undefined, [ride], 0, 166, 89)
	if (typeof extended === 'string')
		throw new TypeError(extended)
	expect(extended.plot!.body).toHaveLength(16)
	expect(plotCells(extended, 20, extended.plot!.gate)).toEqual([206, 207, 208, 209, 226, 227, 228, 229])
	const turned = { ...extended, ...turnRide(extended, 1) }
	expect(turned.plot.gate.every(i => i % turned.w >= turned.w - 2)).toBe(true)
	expect(turnRide(turned, 2)).toMatchObject({ h: extended.h, plot: extended.plot, w: extended.w })
	const piece = { ...ride, cycle: '213', label: '轨道', size: '可变' }
	const link = encodePlan({ ...board(preset), tiles: [turned] }, undefined)
	expect(decodePlan(link, maps, undefined, { catalog: new Map([[ride.key, piece]]), shelves: new Map() })?.tiles).toEqual([turned])
	const plan = { ...board(preset), tiles: [extended] }
	expect(fits(plan, { ...tile, x: 7, y: 6 })).toBe(true)
	expect(fits(plan, { ...tile, x: 6, y: 10 })).toBe(false)
	expect(fits(plan, { ...extended, x: 7 }, 0)).toBe(false)
	const moved = { ...extended, x: 12 }
	expect(fits(plan, moved, 0)).toBe(true)
	const span = { ...tile, h: 3, key: bridge, x: 7, y: 3 }
	expect(fits(plan, span)).toBe(true)
	plan.tiles.push(span)
	expect(hasCrossing(plan.tiles, 0, 20)).toBe(true)
	expect(fits(plan, moved, 0)).toBe(false)
	expect(decodePlan(encodePlan(plan, undefined), maps, undefined)?.tiles).toEqual(plan.tiles)
	const full = maps.find(p => p.id === 'park-full')!
	const reversed = changeBoard({ ...plan, tiles: [span, extended] }, full, full, undefined)
	expect(reversed.tiles).toHaveLength(2)
	expect(reversed.tiles).toEqual(changeBoard(plan, full, full, undefined).tiles)
	const interior = { ...tile, key: 'facility:facility-14', x: 7, y: 6 }
	const custom = changeBoard({ ...plan, tiles: [...plan.tiles, interior] }, plan.grid, undefined, undefined)
	const saved = decodePlan(encodePlan(custom, undefined), maps, undefined)!
	expect(changeBoard(saved, preset, preset, undefined).tiles).toEqual(expect.arrayContaining([extended, span, interior]))
})

it('allows a themed area to be grabbed on its edge but not by its interior or entrance', () => {
	const plan = board(regions['dream-park-story']![0]!)
	const pool = parkTemplate('facility:facility-21')!
	const grip = (x: number, y: number) => moveRestriction(plan, pool.key, { tile: pool, x, y })
	expect(grip(0.9, 2.1)).toBeUndefined()
	expect(grip(2.5, 5.9)).toBeUndefined()
	expect(grip(1, 2.1)).toContain('边缘')
	expect(grip(2.5, 6)).toContain('出入口')
})

it('expands a custom ride marker into the actual track and entrance on arrival', () => {
	const maps = regions['dream-park-story']!
	const park = maps[0]!
	const marker = { ...tile, direction: 1, key: 'facility:facility-2', x: 6, y: 8 }
	const custom = { grid: { h: park.h, w: park.w }, tiles: [marker, { ...marker, x: park.w - 1 }], zones: [] }
	const next = changeBoard(custom, park, park, undefined)
	expect(next.tiles).toEqual([{ ...marker, ...turnRide(parkTemplate(marker.key)!, 1) }])
	expect(fits(next, { ...tile, x: 7, y: 8 })).toBe(false)
})

it('requires adjoining land and equipment before paving the outer park', () => {
	const maps = regions['dream-park-story']!
	const plan = { ...board(maps.find(p => p.id === 'park-grow')!), tiles: [] }
	const strip = { h: 1, w: 25, x: 9, y: 54 }
	expect(editTerrain(plan, 'develop', { ...strip, w: 1, x: 32 })).toContain('紧贴')
	expect(editTerrain(plan, 'develop', strip)).toContain('装备')
	expect(editTerrain(plan, 'road', strip)).toContain('开拓')
	const opened = terrainChange(plan, 'equipped', strip, maps)
	if (typeof opened === 'string')
		throw new TypeError(opened)
	expect(editTerrain(opened, 'road', strip)).toMatchObject({ 4761: 329, 4785: 329 })
})

it('keeps only park edits connected to the starting area when leaving the full map', () => {
	const maps = regions['dream-park-story']!
	const grow = maps.find(p => p.id === 'park-grow')!
	const full = board(maps.find(p => p.id === 'park-full')!)
	const corner = { ...tile, key: 'facility:facility-14', x: 0, y: 0 }
	const next = changeBoard({ ...full, terrain: { 0: 329, 4784: 329, 4785: 1 }, tiles: [corner] }, grow, grow, undefined)
	expect(next.terrain).toEqual({ 4784: 329, 4785: 1 })
	expect(next.tiles).toEqual([])
	expect(fits(next, corner)).toBe(false)
	expect(editTerrain(next, 'equipped', { ...corner, x: 1 })).toContain('紧贴')
})

it('repaves known ground beneath a building without replacing or flooding it', () => {
	const plan = { ...board(regions['final-frontier-story']![0]!), tiles: [] }
	const cell = { ...tile, x: 28, y: 24 }
	const lawn = putDown(plan, { ...cell, key: 'facility:facility-c2' })
	const machine = { ...cell, key: 'facility:facility-c116' }
	const custom = { ...plan, preset: undefined, tiles: [{ ...cell, key: 'facility:facility-c2' }] }
	const migrated = changeBoard(custom, plan.grid, plan.preset, undefined)
	expect(migrated).toMatchObject({ terrain: { 796: 2 }, tiles: [] })
	expect(fits(migrated, machine)).toBe(true)
	const built = putDown(lawn, machine)
	const grass = { ...cell, key: 'facility:facility-c18' }
	expect(fits(built, grass)).toBe(true)
	expect(putDown(built, grass)).toMatchObject({ terrain: { 796: 18 }, tiles: [machine] })
	expect(fits(built, machine)).toBe(false)
	expect(fits(built, { ...cell, key: 'facility:facility-c48' })).toBe(false)
})

it('reads legacy planet ground as paint without overwriting another edit', () => {
	const maps = regions['final-frontier-story']!
	const ground = { ...tile, key: 'facility:facility-c48', x: 23, y: 23 }
	const plan = { ...board(maps[0]!), tiles: [ground] }
	const read = (value: Parameters<typeof encodePlan>[0]) => decodePlan(encodePlan(value, undefined), maps, undefined)
	expect(read(plan)).toMatchObject({ terrain: { 759: 48 }, tiles: [] })
	expect(read({ ...plan, terrain: { 759: 2 } })).toBeNull()
	expect(read({ ...plan, tiles: [ground, { ...ground, key: 'facility:facility-c116' }] })).toBeNull()
	expect(read({ ...plan, preset: undefined })?.tiles).toEqual([ground])
})

it('restores repaved water and land on an explored planet', () => {
	const maps = regions['final-frontier-story']!
	const plan = { ...board(maps.at(-1)!), terrain: { 66: 18, 1023: 192 }, tiles: [] }
	const saved = decodePlan(encodePlan(plan, undefined), maps, undefined)!
	const building = { ...tile, key: 'facility:facility-c21' }
	expect(fits(saved, building)).toBe(true)
	expect(fits(saved, { ...building, x: 31, y: 31 })).toBe(false)
	const crossing = { ...tile, key: 'facility:facility-c87' }
	const water = { ...board(maps.at(-1)!), tiles: [crossing] }
	const grass = { ...tile, key: 'facility:facility-c18' }
	expect(fits(water, crossing, 0)).toBe(true)
	expect(fits(water, grass)).toBe(true)
	expect(putDown(water, grass)).toMatchObject({ terrain: { 66: 18 }, tiles: [crossing] })
})

it('blocks a smaller station stage that leaves the stair in place but removes its approach', () => {
	const maps = floors['station-manager']!
	const floor = (name: string) => maps.find(preset => preset.id === `healthy-hills-${name}`)!
	const stair = { direction: 1, h: 2, key: 'facility:facility-c13', w: 2, x: 6, y: 2 }
	const upper = { ...board(floor('2f-1')), tiles: [] }
	const plan = { ...board(floor('1f-1')), layers: [upper], tiles: [stair] }
	expect(fits(plan, stair, 0, maps)).toBe(true)
	for (const stage of ['1f-0', '1f-2']) {
		const next = changeBoard(plan, floor(stage), floor(stage), undefined, undefined, maps)
		expect(next.tiles).toEqual([stair])
		expect(blocksLowerFloor(next, maps, plan)).toBe(stage === '1f-0')
	}
})

it('keeps an empty upper station floor and a facing across switches and sharing', () => {
	const maps = floors['station-manager']!
	const lower = maps.find(p => p.id === 'healthy-hills-2f-3')!
	const upper = maps.find(p => p.id === 'healthy-hills-3f-3')!
	const sections = stationSections(upper)
	sections[0]!.left = 0
	const plan = changeBoard({ ...board(upper), sections, tiles: [] }, lower, lower, undefined)
	const stair = { direction: 1, h: 2, key: 'facility:facility-c13', w: 2, x: 7, y: 6 }
	expect(fits(plan, stair, undefined, maps)).toBe(true)
	plan.tiles.push(stair)
	const saved = decodePlan(encodePlan(plan, undefined), maps, undefined)!
	expect(saved.tiles).toEqual([stair])
	const back = changeBoard(saved, upper, upper, undefined)
	expect(back.sections).toEqual(sections)
	expect(fits(back, { ...tile, x: 4, y: 6 }, undefined, maps)).toBe(false)
	expect(blocksLowerFloor(back, maps, saved)).toBe(false)
	const custom = changeBoard(back, back.grid, undefined, undefined)
	const reopened = decodePlan(encodePlan(custom, undefined), maps, undefined)!
	const downstairs = changeBoard(reopened, lower, lower, undefined)
	expect(downstairs.layers?.find(layer => layer.preset?.id === upper.id)?.sections).toEqual(sections)
	expect(fits(downstairs, downstairs.tiles[0]!, 0, maps)).toBe(true)
	const small = maps.find(p => p.id === 'healthy-hills-3f-1')!
	expect(blocksLowerFloor(changeBoard(back, small, small, undefined), maps, back)).toBe(true)
})

it('extends a lift from either end but never joins two existing ends', () => {
	const maps = floors['station-manager']!
	const level = (name: string) => board(maps.find(p => p.id === `west-meadows-${name}-3`)!)
	const lift = { direction: 1, h: 2, key: 'facility:facility-c124', w: 2, x: 1, y: 1 }
	const lower = { ...level('b1'), tiles: [lift] }
	const upper = { ...level('2f'), tiles: [lift] }
	const plan = { ...level('1f'), layers: [lower, upper, level('3f')], tiles: [] }
	expect(fits(plan, lift, undefined, maps)).toBe(false)
	expect(fits({ ...plan, layers: [upper] }, lift, undefined, maps)).toBe(true)
	expect(fits({ ...plan, layers: [lower, { ...upper, tiles: [] }] }, lift, undefined, maps)).toBe(true)
	expect(fits({ ...plan, tiles: [lift] }, lift, 0, maps)).toBe(true)
})

it('rejects opposing stair fronts in either construction order', () => {
	const maps = floors['station-manager']!
	const level = (n: number) => ({ ...board(maps.find(p => p.id === `healthy-hills-${n}f-3`)!), tiles: [] })
	const plan = { ...level(2), layers: [level(3)] }
	const a = { direction: 0, h: 2, key: 'facility:facility-c13', w: 2, x: 7, y: 6 }
	const b = { ...a, direction: 2, x: 6, y: 8 }
	expect(fits({ ...plan, tiles: [b] }, a, undefined, maps)).toBe(false)
	expect(fits({ ...plan, tiles: [a] }, b, undefined, maps)).toBe(false)
	expect(fits({ ...plan, tiles: [a] }, { ...b, x: 3 }, undefined, maps)).toBe(true)
})

it('moves the island port instead of adding another one', () => {
	const preset = regions['tropical-resort-story']!.find(p => p.id === 'south-0')!
	const port = { direction: 3, h: 3, key: 'facility:facility-f19', w: 3, x: 52, y: 38 }
	const plan = { ...board(preset), tiles: [port] }
	expect(fits(plan, { ...port, y: 41 })).toBe(false)
	expect(fits(plan, { ...port, y: 41 }, 0)).toBe(true)
})

it('turns buildings from links without a facing to the side their pictures show', () => {
	const maps = regions['tropical-resort-story']!
	const link = (...t: unknown[][]) => btoa(JSON.stringify({ g: [60, 60], p: 'south-0', t, v: 1, z: [] }))
	const [port, bench, shop] = [19, 21, 42].map(id => `facility:facility-f${id}`)
	const old = decodePlan(link([shop, 43, 47, 2, 1], [shop, 40, 50, 1, 2], [port, 52, 47, 3, 3], [bench, 41, 44, 1, 1]), maps, undefined)!
	expect(old.tiles.map(({ direction }) => direction)).toEqual([2, 1, 3, 2])
	for (const invalid of [['facility:facility-f24', 41, 44, 1, 1, 0, 2], [port, 52, 47, 3, 3, 0, 1], [shop, 43, 47, 2, 1, 0, 3], [shop, 43, 47, 2, 1, 1, 0]]) {
		expect(decodePlan(link(invalid), maps, undefined)).toBeNull()
	}
	const chosen = decodePlan(link([shop, 43, 47, 2, 1, 0, 0]), maps, undefined)!
	expect(chosen.tiles[0]).toMatchObject({ direction: 0, h: 1, w: 2 })
	expect(decodePlan(encodePlan(chosen, undefined), maps, undefined)).toEqual(chosen)
	const blank = changeBoard(chosen, { h: 60, w: 60 }, undefined, undefined)
	expect(changeBoard(blank, maps[0]!, maps[0], undefined).tiles[0]!.direction).toBe(0)
})

it('only faces slopes uphill on the actual first island', () => {
	const preset = regions['dream-town-island']![0]!
	const slope = { ...tile, key: 'facility:facility-29', x: 31, y: 3 }
	expect(localDirections(board(preset), slope)).toEqual([1, 2])
	expect(localDirections(board(preset), { ...slope, x: 30 })).toEqual([])
})

it('maps old four-way lifts onto the same axis without losing the plan', () => {
	const maps = floors['station-manager']!
	const plan = board(maps[0]!)
	const tiles = [0, 1, 2, 3].map(direction => ({ direction, h: 2, key: 'facility:facility-c124', w: 2, x: 2 * direction, y: 0 }))
	const link = encodePlan({ ...plan, tiles }, undefined)
	expect(decodePlan(link, maps, undefined)?.tiles.map(t => t.direction)).toEqual([2, 1, 2, 1])
})

it('locks gates but lets players demolish lifts and cruise stairs', () => {
	const station = board(floors['station-manager']![0]!)
	const ship = board(floors['world-cruise-story']![0]!)
	expect(isProtected(station, 'facility:facility-c109', undefined)).toBe(true)
	expect(moveRestriction(station, 'facility:facility-c109')).toBeTruthy()
	expect(moveRestriction(station, 'facility:facility-c124')).toBeTruthy()
	expect(isProtected(station, 'facility:facility-c124', undefined)).toBe(false)
	expect(moveRestriction(ship, 'facility:ship-116')).toBeTruthy()
	expect(isProtected(ship, 'facility:ship-116', undefined)).toBe(false)
	expect(moveRestriction({ ...ship, preset: undefined }, 'facility:ship-116')).toBeUndefined()
})

it('reserves cruise stair clearance on the next deck and resizes both decks', () => {
	const maps = floors['world-cruise-story']!
	const [bottom, upper, taller] = ['deck-1-35', 'deck-2-35', 'deck-2-38'].map(id => maps.find(p => p.id === id)!)
	const stair = { h: 3, key: 'facility:ship-116', w: 3, x: 5, y: 8 }
	const next = changeBoard({ ...board(bottom!), tiles: [stair] }, upper!, upper, undefined, undefined, maps)
	expect(fits(next, { ...tile, x: 4, y: 8 }, undefined, maps)).toBe(false)
	expect(fits(next, { ...tile, x: 4, y: 7 }, undefined, maps)).toBe(true)
	expect(changeBoard(next, taller!, taller, undefined, undefined, maps).layers?.[0]?.preset?.id).toBe('deck-1-38')
})

it('protects stairs on hidden decks when shrinking the roof', () => {
	const maps = floors['world-cruise-story']!
	const deck = (id: string) => maps.find(p => p.id === id)!
	const stair = { h: 3, key: 'facility:ship-116', w: 3, x: 3, y: 8 }
	const plan = { ...board(deck('roof-33')), layers: [{ ...board(deck('deck-1-33')), tiles: [stair] }], tiles: [] }
	const resize = (p: Preset) => changeBoard(plan, p, p, undefined, undefined, maps)
	expect(blocksLowerFloor(resize(deck('roof-35')), maps, plan)).toBe(false)
	expect(blocksLowerFloor(resize(deck('roof-30')), maps, plan)).toBe(true)
	expect(blocksLowerFloor(resize(deck('deck-1-30')), maps, plan)).toBe(true)
})

it('requires support across the whole width when stacking, moving or deleting', () => {
	const base = { ...tile, y: 11 }
	const top = { ...tile, w: 2, y: 10 }
	const plan = { ...board(floors['the-pyraplex']![0]!), tiles: [base] }
	expect(fits(plan, top)).toBe(false)
	plan.tiles.push({ ...base, x: 3 })
	expect(fits(plan, top)).toBe(true)
	plan.tiles.push(top)
	expect(losesSupport(plan, 1)).toBe(true)
	expect(fits(plan, { ...base, x: 4 }, 1)).toBe(false)
	expect(losesSupport(plan, 2)).toBe(false)
})

it('moves mall paving with the original columns during widening', () => {
	const maps = floors['mega-mall-story-2']!
	const plan = { ...board(maps[0]!), tiles: [] }
	const shop = { ...tile, h: 2 }
	expect(fits(plan, shop)).toBe(false)
	const paved = terrainChange(plan, 'pave', shop, maps)
	if (typeof paved === 'string')
		throw new TypeError(paved)
	expect(fits(paved, shop)).toBe(true)
	const wider = maps.find(p => p.id === 'above-14-5')!
	const next = changeBoard(paved, wider, wider, undefined)
	expect(fits(next, shop)).toBe(false)
	expect(fits(next, { ...shop, x: 3 })).toBe(true)
})

it('limits cave stair moves to the original space but allows new stairs elsewhere', () => {
	const maps = floors['cavern-adventurers']!
	const terrain = { 7: 5, 8: 6, 9: 2, 17: 5, 18: 6 }
	const above = { ...board(maps[1]!), terrain, tiles: [] }
	const stair = { ...tile, key: 'facility:facility-221', x: 8, y: 0 }
	const plan = { ...board(maps[2]!), layers: [above], terrain, tiles: [stair] }
	const other = { ...stair, x: 18 }
	expect(fits(plan, { ...stair, x: 7 }, 0, maps)).toBe(true)
	expect(fits(plan, other, undefined, maps)).toBe(true)
	expect(fits(plan, other, 0, maps)).toBe(false)
})

it('counts an existing cave stair as access without granting access to a new one', () => {
	const maps = floors['cavern-adventurers']!
	const terrain = { 7: 5, 8: 2, 9: 6 }
	const stair = { ...tile, key: 'facility:facility-221', x: 9, y: 0 }
	const plan = { ...board(maps[2]!), layers: [{ ...board(maps[1]!), terrain: { 9: 6 }, tiles: [] }], terrain, tiles: [stair] }
	expect(fits({ ...plan, tiles: [] }, stair, undefined, maps)).toBe(false)
	expect(fits(plan, stair, 0, maps)).toBe(true)
})

it('does not let a new cave stair cut off a lower landing', () => {
	const maps = floors['cavern-adventurers']!
	const terrain = { 7: 6, 8: 6, 9: 2, 17: 6, 18: 6 }
	const stair = { ...tile, key: 'facility:facility-221', x: 8, y: 0 }
	const lower = { ...board(maps[2]!), terrain, tiles: [{ ...stair, x: 18 }] }
	const above = { ...board(maps[0]!), terrain: { 6: 6, 7: 6, 8: 6 }, tiles: [] }
	const plan = { ...board(maps[1]!), layers: [lower, above], terrain, tiles: [] }
	expect(fits({ ...plan, layers: [above] }, stair, undefined, maps)).toBe(true)
	expect(fits(plan, stair, undefined, maps)).toBe(false)
})

it('keeps occupied cave rooms reachable when adding stairs or marking an entrance', () => {
	const maps = floors['cavern-adventurers']!
	const stair = { ...tile, key: 'facility:facility-221', x: 8, y: 0 }
	const warehouse = { ...stair, key: 'facility:facility-223', x: 18 }
	const above = { ...board(maps[0]!), terrain: { 8: 6 }, tiles: [] }
	const plan = { ...board(maps[1]!), layers: [above], terrain: { 8: 6, 18: 6 }, tiles: [warehouse] }
	expect(fits(plan, warehouse, 0, maps)).toBe(true)
	expect(fits(plan, stair, undefined, maps)).toBe(false)
	expect(terrainChange(plan, 'cave:可达点', stair, maps)).toContain('本层')
	expect(fits({ ...plan, tiles: [] }, stair, undefined, maps)).toBe(true)
})

it('does not paint across permanent cave boundaries', () => {
	const maps = floors['cavern-adventurers']!
	const plan = { ...board(maps[3]!), tiles: [] }
	const cell = { ...tile, y: 0 }
	expect(typeof terrainChange(plan, 'cave:干地', { ...cell, w: 2 }, maps)).toBe('string')
	expect(terrainChange(plan, 'cave:干地', { ...cell, x: 3 }, maps)).toMatchObject({ terrain: { 3: 6 } })
})

it('keeps a stair out of an existing opening on the floor below', () => {
	const maps = floors['cavern-adventurers']!
	const upper = { ...board(maps[1]!), terrain: { 12: 98 }, tiles: [] }
	const plan = { ...board(maps[2]!), layers: [upper], terrain: { 12: 99 }, tiles: [] }
	const stair = { ...tile, key: 'facility:facility-221', x: 12, y: 0 }
	expect(fits(plan, stair, undefined, maps)).toBe(false)
	expect(fits(plan, { ...stair, key: 'facility:facility-223' }, undefined, maps)).toBe(true)
})

it('requires both neighbors of a shared middle opening at the same column', () => {
	const maps = floors['cavern-adventurers']!
	const level = (i: number, code: number) => ({ ...board(maps[i]!), terrain: { 12: code }, tiles: [] })
	const middle = level(2, 100)
	const top = level(1, 98)
	const bottom = level(3, 99)
	const read = (layers: typeof middle[]) => decodePlan(encodePlan({ ...middle, layers }, undefined), maps, undefined)
	expect(read([top, bottom])).not.toBeNull()
	expect(read([top])).toBeNull()
	expect(read([bottom])).toBeNull()
	expect(decodePlan(encodePlan(bottom, undefined), maps, undefined)).toBeNull()
})

it('shares both halves of a cave opening and restores them together', () => {
	const maps = floors['cavern-adventurers']!
	const level = (n: number) => ({ ...board(maps[n]!), terrain: { 12: 6 }, tiles: [] })
	const cell = { ...tile, x: 12, y: 0 }
	const dam = { ...level(2), terrain: { 12: 1 }, tiles: [{ ...cell, key: 'facility:facility-238' }] }
	expect(terrainChange({ ...level(1), layers: [dam] }, 'cave:挑空', cell, maps)).toContain('下层设施')
	const opened = terrainChange({ ...level(1), layers: [level(2)] }, 'cave:挑空', cell, maps)
	if (typeof opened === 'string')
		throw new TypeError(opened)
	const saved = decodePlan(encodePlan(opened, undefined), maps, undefined)!
	expect(saved.terrain?.[12]).toBe(98)
	expect(saved.layers?.[0]?.terrain?.[12]).toBe(99)
	expect(fits(saved, { ...cell, key: 'facility:facility-220' }, undefined, maps)).toBe(true)
	const restored = terrainChange(saved, 'cave:复原', cell, maps)
	if (typeof restored === 'string')
		throw new TypeError(restored)
	expect(restored.terrain).toBeUndefined()
	expect(restored.layers?.[0]?.terrain?.[12]).toBe(6)
})

it('keeps a linked cave floor separate from a custom grid', () => {
	const maps = floors['cavern-adventurers']!
	const lower = { ...board(maps[2]!), terrain: { 12: 99 }, tiles: [] }
	const plan = { ...board(maps[1]!), layers: [lower], terrain: { 12: 98 }, tiles: [] }
	const custom = changeBoard(plan, plan.grid, undefined, undefined, undefined, maps)
	const saved = decodePlan(encodePlan(custom, undefined), maps, undefined)!
	const back = changeBoard(saved, plan.grid, plan.preset, undefined, undefined, maps)
	expect(back.terrain).toEqual(plan.terrain)
	expect(back.layers?.find(b => b.preset === lower.preset)?.terrain).toEqual(lower.terrain)
})

it('keeps the upper link when restoring the only edited cell in a middle floor', () => {
	const maps = floors['cavern-adventurers']!
	const level = (n: number, code: number) => ({ ...board(maps[n]!), terrain: { 12: code }, tiles: [] })
	const plan = { ...level(2, 100), layers: [level(1, 98), level(3, 99)] }
	const cell = { ...tile, x: 12, y: 0 }
	const restored = terrainChange(plan, 'cave:复原', cell, maps)
	if (typeof restored === 'string')
		throw new TypeError(restored)
	expect(restored.terrain?.[12]).toBe(99)
	expect(terrainChange(restored, 'cave:水', cell, maps)).toContain('上一层')
})

it('restores the actual lower ground after sharing an opening', () => {
	const maps = floors['cavern-adventurers']!
	const terrain = { 11: 1, 12: 5, 13: 101 }
	const lower = { ...board(maps[2]!), terrain, tiles: [] }
	const plan = { ...board(maps[1]!), layers: [lower], terrain: { 11: 6, 12: 6, 13: 6 }, tiles: [] }
	const rect = { ...tile, w: 3, x: 11, y: 0 }
	const opened = terrainChange(plan, 'cave:挑空', rect, maps)
	if (typeof opened === 'string')
		throw new TypeError(opened)
	const saved = decodePlan(encodePlan(opened, undefined), maps, undefined)!
	const restored = terrainChange(saved, 'cave:复原', rect, maps)
	if (typeof restored === 'string')
		throw new TypeError(restored)
	expect(restored.layers?.[0]?.terrain).toEqual(terrain)
})

it('starts the second clothier floor on its own layout and keeps its double slots together', () => {
	const [first, second] = plannerMaps(floors['pocket-clothier']!)
	const preset = sameStage(second!, first!.stages[0]!.label)
	expect(preset.id).toBe('shop-2f')
	const { x, y } = preset.marks!.find(m => m.label === '双格位')!
	const plan = { ...board(preset), tiles: [] }
	expect(fits(plan, { ...tile, x, y })).toBe(false)
	expect(fits(plan, { ...tile, x: x - 1, y })).toBe(false)
	expect(fits(plan, { ...tile, w: 2, x: x - 1, y })).toBe(true)
})

it('keeps square facing and uncleared wreckage through expansion and old links', () => {
	const maps = [21, 25].map(h => ({ blocked: [{ label: '角', x: 21, y: h - 1 }], h, id: `ship-${h}`, label: '船', source: 'test', w: 22, ...restaurantDebris({ h, w: 22 }) }))
	const door = { ...tile, key: 'facility:chip-1009', turned: true, x: 15, y: 19 }
	const start = { ...board(maps[0]!), obstacles: true, tiles: [door] }
	expect(fits(start, { ...tile, w: 2, x: 8, y: 9 })).toBe(false)
	const next = changeBoard(start, maps[1]!, maps[1], 'bottom-right')
	const saved = decodePlan(encodePlan(next, 'bottom-right'), maps, 'bottom-right')!
	expect(saved.tiles).toEqual([{ ...door, y: 23 }])
	expect(fits(saved, { ...tile, x: 12, y: 16 })).toBe(false)
	expect(fits({ ...saved, obstacles: false }, { ...tile, x: 12, y: 16 })).toBe(true)
	expect(fits({ ...saved, obstacles: false }, { ...tile, x: 21, y: 24 })).toBe(false)
	const legacy = btoa(JSON.stringify({ g: [22, 21], p: 'ship-21', t: [[door.key, 12, 11, 1, 1]], v: 1, z: [] }))
	const old = decodePlan(legacy, maps, 'bottom-right')!
	expect(fits(old, old.tiles[0]!, 0)).toBe(true)
	expect(old.tiles[0]?.turned).toBeUndefined()
})

it('distinguishes rotation and last-copy protection for restaurant pieces', () => {
	const game = 'one-piece-grand-gourmet'
	const kitchen = { ...tile, key: 'facility:chip-1023' }
	const plan = { ...board(stages['8-bit-farm']![0]!), tiles: [kitchen] }
	expect(canRotate(game, kitchen.key, restaurantRules)).toBe(false)
	expect(canRotate(game, 'facility:chip-1009', restaurantRules)).toBe(true)
	expect(isProtected(plan, kitchen.key, restaurantRules)).toBe(true)
	expect(isProtected({ ...plan, tiles: [kitchen, { ...kitchen, x: 6 }] }, kitchen.key, restaurantRules)).toBe(false)
})

it('checks river permissions across every cell and respects the bulldozer prerequisite', () => {
	const farm = regions['pocket-harvest']![0]!
	const plan = { ...board(farm), open: resolveAreas(farm, farm.areas!.map(area => area.id)) }
	expect(fits(plan, { ...tile, w: 2, x: 6, y: 20 })).toBe(false)
	expect(fits(plan, { ...tile, key: 'facility:facility-f16', x: 7, y: 20 })).toBe(true)
	expect(fits(plan, { ...tile, w: 2, x: 9, y: 0 })).toBe(false)
	expect(fits(plan, { ...tile, key: 'facility:facility-f136', x: 10, y: 0 })).toBe(true)
	const camp = stages['forest-camp-story']!
	const river = { ...tile, x: 10, y: 8 }
	expect(fits({ ...board(camp[1]!), obstacles: false }, river)).toBe(false)
	expect(fits({ ...board(camp[2]!), obstacles: true }, river)).toBe(false)
	expect(fits({ ...board(camp[2]!), obstacles: false }, river)).toBe(true)
})

it('moves partial river edits with the camp and drops them before the bulldozer unlock', () => {
	const maps = stages['forest-camp-story']!
	const plan = { ...board(maps[2]!), obstacles: true }
	const river = { ...tile, x: 10, y: 8 }
	expect(fits(plan, { ...river, key: 'facility:facility-c327' })).toBe(true)
	const terrain = editTerrain(plan, 'drain', river)
	if (typeof terrain === 'string')
		throw new TypeError(terrain)
	const next = changeBoard({ ...plan, terrain }, maps[3]!, maps[3], undefined)
	expect(next.terrain).toEqual({ 254: 0 })
	expect(fits(next, { ...river, x: 14 })).toBe(true)
	expect(fits(next, { ...river, x: 14, y: 9 })).toBe(false)
	expect(changeBoard(next, maps[1]!, maps[1], undefined).terrain).toBeUndefined()
})

it('keeps reclaimed land per island across links and refuses to flood occupied cells', () => {
	const maps = regions['dream-town-island']!
	const preset = maps[2]!
	const sea = { ...tile, w: 2, x: 49, y: 79 }
	const plan = { ...board(preset), tiles: [] }
	expect(fits(plan, sea)).toBe(false)
	expect(typeof editTerrain(plan, 'reclaim', { ...sea, x: 50 })).toBe('string')
	const terrain = editTerrain(plan, 'reclaim', sea)
	if (typeof terrain === 'string')
		throw new TypeError(terrain)
	const next = changeBoard({ ...plan, terrain }, maps[0]!, maps[0], undefined)
	const saved = decodePlan(encodePlan(next, undefined), maps, undefined)!
	expect(saved.terrain).toBeUndefined()
	const back = changeBoard(saved, preset, preset, undefined)
	expect(fits(back, sea)).toBe(true)
	expect(typeof editTerrain({ ...back, tiles: [sea] }, 'restore', sea)).toBe('string')
	expect(editTerrain(back, 'restore', sea)).toEqual({})
	expect(decodePlan(encodePlan({ ...back, terrain: { 6369: 20 } }, undefined), maps, undefined)).toBeNull()
})

it('checks both sides of the apartment corridor boundary', () => {
	const plan = { ...board(floors['dream-house-days']![0]!), tiles: [] }
	const corridor = { ...tile, key: 'facility:chip-83', x: 1 }
	expect(fits(plan, corridor)).toBe(true)
	expect(fits(plan, { ...corridor, w: 2 })).toBe(false)
	expect(fits(plan, { ...corridor, key: 'facility:chip-252', w: 2 })).toBe(true)
})

it('applies balcony permissions to the actual outdoor cells after laying a DX floor', () => {
	const preset = floors['dream-house-days']!.find(room => room.id === 'room-8')!
	const plan = { ...board(preset), tiles: [] }
	const room = { ...plan, zones: [{ floorKey: 'facility:chip-38', h: 14, label: '公寓', w: 6, x: 2, y: 2 }] }
	const rack = { ...tile, h: 2, key: 'facility:chip-142', w: 2 }
	expect(fits(plan, rack)).toBe(false)
	expect(fits(room, rack)).toBe(true)
	// A vase still belongs indoors, even inside the same drawn rectangle.
	expect(fits(room, { ...tile, key: 'facility:chip-71', y: 8 })).toBe(true)
	for (const id of [105, 106, 71])
		expect(fits(room, { ...tile, key: `facility:chip-${id}` })).toBe(id !== 71)
	expect(visibleTerrain(room)?.marks).toContainEqual({ label: '阳台', x: 2, y: 2 })
})

it('allows catalog roads on straight Edo slopes and replaces them when building or clearing', () => {
	const maps = towns['oh-edo-towns']!
	const plan = { ...board(maps.find(town => town.id === 'heibon')!), tiles: [] }
	const well = { ...tile, key: 'facility:facility-33', x: 7, y: 0 }
	for (const id of [120, 121, 123, 124, 125]) {
		const road = { ...well, key: `facility:facility-${id}` }
		expect(fits(plan, { ...road, x: 6 })).toBe(true)
		expect(fits(plan, { ...road, x: 6, y: 7 })).toBe(false)
		expect(fits(plan, { ...road, x: 12 })).toBe(false)
		expect(fits(plan, road)).toBe(true)
		const paved = putDown(plan, road)
		expect(paved.tiles).toEqual([road])
		expect(fits(paved, well)).toBe(true)
		expect(putDown(paved, well).tiles).toEqual([well])
		expect(terrainChange(paved, 'clear', road, maps)).toMatchObject({ tiles: [] })
	}
	expect(fits(plan, { ...well, x: 6 })).toBe(false)
})

it('uses edited town ground for roads, water, slopes and multi-cell buildings', () => {
	const preset = { ...towns['venture-towns']![0]!, h: 5, heights: Array.from<number>({ length: 25 }).fill(0), marks: [], w: 5, water: [] }
	const plan = { ...board(preset), tiles: [] }
	expect(editTerrain(plan, 'road', { ...tile, w: 2 })).toEqual({ 12: 100, 13: 100 })
	expect(editTerrain(plan, 'water', tile)).toEqual({ 12: 200 })
	expect(fits({ ...plan, terrain: { 12: 200 } }, { ...tile, w: 2, x: 1 })).toBe(false)
	expect(typeof editTerrain({ ...plan, terrain: { 11: 100 } }, 'raise', tile)).toBe('string')
	const terrain = editTerrain(plan, 'raise', tile)
	if (typeof terrain === 'string')
		throw new TypeError(terrain)
	expect(terrain[12]).toBe(20)
	expect(fits({ ...plan, terrain }, tile)).toBe(true)
	expect(fits({ ...plan, terrain }, { ...tile, w: 2 })).toBe(false)
})

it('shows locked floors and restores the original floor after moving facilities', () => {
	const preset = { blocked: [], h: 21, id: 'ship', label: '船', source: 'test', w: 22, ...restaurantDebris({ h: 21, w: 22 }) }
	const plan = { ...board(preset), obstacles: true }
	const marks = visibleTerrain(plan)!.marks!
	expect(marks.filter(cell => cell.label === '残骸')).toHaveLength(49)
	expect(marks.filter(cell => cell.label === '室内地板')).toHaveLength(217)
	const locked = restaurantFloor(preset, [{ ...tile, key: 'facility:chip-1120' }], restaurantRules!)
	expect(locked.get(46)).toBe('蛋糕岛地板（锁定）')
	expect(restaurantFloor(preset, [], restaurantRules!).has(46)).toBe(false)
})

it('restores generated maps by id, including equal-sized expansion stages', () => {
	for (const presets of Object.values({ ...floors, ...regions, ...stages, ...towns })) {
		for (const preset of presets) {
			expect(unpackPreset(packPreset(preset))).toEqual(preset)
			const plan = { ...board(preset), tiles: [{ ...tile, x: preset.w - 1, y: preset.h - 1 }] }
			const restored = decodePlan(encodePlan(plan, undefined), presets, undefined)
			expect(restored?.preset).toBe(preset)
			expect(restored?.tiles).toEqual(plan.tiles)
		}
	}
})

it('rejects water, slopes and height differences but allows a level plateau', () => {
	const preset = { ...towns['venture-towns']![0]!, heights: [0, 20, 20, 21, 20], w: 5, water: [{ x: 4, y: 0 }] }
	const allowed = (x: number, w: number) => terrainAllows(preset, [], { h: 1, w, x, y: 0 })
	expect(allowed(0, 2)).toBe(false)
	expect(allowed(1, 2)).toBe(true)
	expect(allowed(3, 1)).toBe(false)
	expect(allowed(4, 1)).toBe(false)
})

it('retains legacy footprints on rebuilt stairs and after catalog corrections', () => {
	const presets = floors['high-sea-saga']!
	const old = btoa(JSON.stringify({ g: [7, 10], p: 'upper-dx', t: [['facility:chair', 0, 0, 1, 1]], v: 1, z: [] }))
	const restored = decodePlan(old, presets, undefined)!
	expect(restored.tiles).toEqual([{ ...tile, x: 0, y: 0 }])
	expect(fits(restored, restored.tiles[0]!, 0)).toBe(false)
	const rocket = btoa(JSON.stringify({ g: [16, 12], t: [['facility:facility-116', 14, 10, 2, 2]], v: 1, z: [] }))
	expect(decodePlan(rocket, [], undefined)?.tiles).toEqual([{ h: 2, key: 'facility:facility-116', w: 2, x: 14, y: 10 }])
	expect(canRotate('venture-towns')).toBe(false)
	expect(canRotate('oh-edo-towns')).toBe(false)
})

it('keeps each deck independent when expanding and sharing', () => {
	const presets = floors['high-sea-saga']!
	const upper = presets.find(p => p.id === 'upper-dx')!
	const lower = presets.find(p => p.id === 'lower-dx')!
	const larger = presets.find(p => p.id === 'upper-dx-1')!
	const plan = changeBoard(board(upper), lower, lower, undefined)
	expect(plan.tiles).toEqual([])
	plan.tiles.push({ ...tile, x: 1 })
	const linked = decodePlan(encodePlan(plan, undefined), presets, undefined)!
	const next = changeBoard(linked, larger, larger, undefined)
	expect(next.tiles).toEqual([{ ...tile, x: 3 }])
	expect(counts(next).tiles).toBe(2)
	expect(changeBoard(next, lower, lower, undefined).tiles).toEqual(plan.tiles)
})

it('inserts ship rows at the cabin seam and clips only the removed strip', () => {
	const [start, next] = floors['world-cruise-story']!.filter(p => p.layer === 'deck-1')
	const items = [13, 14, 29].map(y => ({ ...tile, y }))
	const moved = resizeRects(items, start!, next!, undefined)
	expect(moved.map(item => item.y)).toEqual([13, 17, 32])
	expect(resizeRects([...moved, { ...tile, y: 15 }], next!, start!, undefined)).toEqual(items)
})

it('uses actual origins rather than the link anchor for asymmetric growth', () => {
	for (const [maps, x, y] of [
		[stages['pool-slide-story']!, 7, 2],
		[stages['pocket-academy-3']!, 2, 7],
		[regions['dream-park-story']!, 36, 56],
	] as const) {
		expect(resizeRects([tile], maps[0]!, maps[1]!, undefined)).toEqual([{ ...tile, x, y }])
	}
})

it('checks the entire footprint and preserves non-linear area choices in links', () => {
	const presets = regions['basketball-club-story']!
	const preset = presets[0]!
	const closed = { ...board(preset), tiles: [] }
	const across = { ...tile, w: 2, x: 7, y: 11 }
	expect(fits(closed, across)).toBe(false)
	const opened = changeBoard(closed, preset, preset, undefined, ['2', '4'])
	expect(fits(opened, across)).toBe(true)
	expect(decodePlan(encodePlan(opened, undefined), presets, undefined)?.open).toEqual(['4', '2'])
	const golf = regions['forest-golf-planner']![0]!
	expect(resolveAreas(golf, ['2', '3'])).toEqual([])
	expect(resolveAreas(golf, ['1', '2', '3'])).toEqual(['1', '3', '2'])
})

it('names every map and stage so that each can be picked', () => {
	for (const [game, presets] of [floors, regions, stages, towns].flatMap(maps => Object.entries(maps))) {
		const maps = plannerMaps(presets)
		expect(maps.flatMap(map => map.stages.map(({ preset }) => preset.id)).toSorted(), game).toEqual(presets.map(({ id }) => id).toSorted())
		expect(new Set(maps.map(({ id }) => id)).size, game).toBe(maps.length)
		expect(new Set(maps.map(({ label }) => label)).size, game).toBe(maps.length)
		for (const { label, stages } of maps) {
			expect(new Set(stages.map(stage => stage.label)).size, `${game} ${label}`).toBe(stages.length)
		}
	}
})

it('keeps a ship the same length when another deck is shown', () => {
	const maps = plannerMaps(floors['world-cruise-story']!)
	const [lower, top] = ['deck-1', 'deck-4'].map(id => maps.find(map => map.id === id)!)
	for (const { label, preset } of maps.flatMap(({ stages }) => stages)) {
		expect(sameStage(lower!, label).h).toBe(preset.h)
	}
	// The fourth deck exists at one length only.
	expect(sameStage(top!, lower!.stages[0]!.label)).toBe(top!.stages[0]!.preset)
})
