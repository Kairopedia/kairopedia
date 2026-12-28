import type { GameBundle } from '@kairopedia/data'
import type { ComboRating } from '@kairopedia/schema'
import type { Preset } from '@kairopedia/schema/grid'

import type { ComboTarget, PlannerProps } from '@/lib/layout-game'

import { expect, it } from 'vitest'

import resortData from '../../../packages/data/games/tropical-resort-story/game.json' with { type: 'json' }
import { floors } from '../../../packages/data/src/maps/floors.ts'
import { regions } from '../../../packages/data/src/maps/regions.ts'
import { towns } from '../../../packages/data/src/maps/towns.ts'
import { COMBO_RATING_LABELS } from '@/lib/i18n'
import { getPlannerCombos, getPlannerItems } from '@/lib/layout-catalog'
import { buildFloors, canTurn, clearPlan, completeGoal, conflictsOn, costOf, firstPlan, freshPlan, goalStates, hasDrawing, hasRoom, inHand, landingAt, misfit, plannerGame, readTarget, removalError, spotOf, switchMap, targetMembers, toShelf, turnsOf } from '@/lib/layout-game'
import { decodePlan, encodePlan, fits } from '@/lib/layout-plan'
import { packPreset } from '@/lib/layout-presets'

const land = (id: string, w: number, h: number, layer?: string): Preset => ({ blocked: [], h, id, label: id, ...(layer && { layer }), source: 'test', w })
const combo = (id: string, name: string, keys: string[], rating: ComboRating = 'good') => ({ id, keys, name, rating })

function planner(sizes: Record<string, [w: number, h: number]>, rest: Partial<PlannerProps>) {
	return plannerGame({
		accent: 'amber',
		combos: [],
		copyright: '',
		floorKeys: [],
		id: 'town',
		links: [],
		name: 'town',
		pieces: Object.entries(sizes).map(([key, [w, h]]) => ({ h, key, label: key, size: `${w}×${h}`, w })),
		presets: [],
		range: { kind: 'square', side: 3, source: 'test', text: 'test' },
		ratingLabels: COMBO_RATING_LABELS,
		references: [],
		...rest,
	})
}

it('restores a saved mall stage on return but allows explicit resizing on that floor', () => {
	const game = planner({ shop: [1, 1] }, { presets: floors['mega-mall-story-2']!.map(packPreset) })
	const stage = (id: string) => game.presets.find(p => p.id === id)!
	const large = stage('above-24-20')
	const small = stage('above-12-5')
	const below = stage('below-12-1')
	const empty = freshPlan(game, large, large)
	for (const plan of [empty, { ...empty, terrain: { 457: 1 }, tiles: [{ h: 1, key: 'shop', w: 1, x: 1, y: 19 }] }]) {
		const back = switchMap(game, switchMap(game, plan, below, below), small, small)
		expect(back).toMatchObject(plan)
		expect(switchMap(game, back, small, small).preset).toBe(small)
	}
})

it('keeps construction ticks anchored to Baratie across expansion', () => {
	const game = planner({ table: [1, 1] }, { anchor: 'bottom-right', id: 'one-piece-grand-gourmet' })
	const start = land('baratie-0', 22, 21)
	const wider = land('baratie-1', 22, 25)
	const table = { h: 1, key: 'table', w: 1, x: 0, y: 0 }
	const plan = { ...freshPlan(game, start, start), tiles: [table] }
	const next = switchMap(game, plan, wider, wider)
	expect(spotOf(game, next, next.tiles[0]!)).toBe(spotOf(game, plan, table))
	expect(spotOf(game, next, table)).not.toBe(spotOf(game, plan, table))
})

it('excludes the entire floating stack until every column reaches the ground', () => {
	const preset = floors['the-pyraplex']![0]!
	const game = planner({ stone: [1, 1] }, { presets: [packPreset(preset)] })
	const stone = (y: number) => ({ h: 1, key: 'stone', w: 1, x: 2, y })
	const blank = { ...freshPlan(game, preset), tiles: [8, 9, 10].map(stone) }
	const plan = switchMap(game, blank, preset, preset)
	expect(buildFloors(game, plan)[0]!.tiles).toEqual([])
	expect(fits(plan, stone(7))).toBe(false)
	expect(removalError(game, plan, 2)).toBeUndefined()
	plan.tiles.push({ ...stone(11), w: 2 })
	expect(conflictsOn(game, plan).size).toBe(4)
	plan.tiles[3] = stone(11)
	expect(conflictsOn(game, plan).size).toBe(0)
})

it('keeps conflicts on the source map but out of construction and its bill', () => {
	const well = { h: 1, key: 'facility:facility-33', w: 1, x: 12, y: 0 }
	const hut = { ...well, key: 'facility:facility-38', x: 8, y: 2 }
	const game = planner({ [hut.key]: [1, 1], [well.key]: [1, 1] }, { id: 'oh-edo-towns', presets: towns['oh-edo-towns']!.map(packPreset), price: { label: '造价', unit: '两' } })
	game.catalog.get(well.key)!.price = 120
	const map = game.presets[0]!
	const plan = { ...freshPlan(game, map, map), tiles: [well, hut, { ...well, x: 2, y: 2 }] }
	const boards = buildFloors(game, plan)
	expect(boards[0]!.source.tiles).toHaveLength(3)
	expect(boards[0]!.tiles).toEqual(plan.tiles.slice(1))
	expect(costOf(game, boards).summary).toBe('已知小计 120 两 · 1 件未标价')
	expect(costOf(game, [{ ...plan, tiles: [hut] }]).summary).toBe('1 件未标价')
	expect(buildFloors(game, { ...plan, tiles: [well] }).filter(hasDrawing)).toEqual([])
})

it('discounts one castle per town and protects built castles only on Edo maps', () => {
	const key = 'facility:facility-26'
	const game = planner({ [key]: [2, 2] }, { id: 'oh-edo-towns', presets: towns['oh-edo-towns']!.map(packPreset) })
	game.catalog.get(key)!.price = 3000
	const map = game.presets[0]!
	const plan = { ...freshPlan(game, map, map), tiles: [2, 4].map(x => ({ h: 2, key, w: 2, x, y: 2 })) }
	expect(costOf(game, buildFloors(game, plan)).amounts.get(key)).toBe(3500)
	expect(costOf(game, [plan, { ...plan, preset: game.presets[1] }]).total).toBe(7000)
	expect(removalError(game, plan, 0)).toContain('不能拆')
	expect(removalError(game, plan, 0, true)).toBeUndefined()
	expect(removalError(game, { ...plan, preset: undefined }, 0)).toBeUndefined()
	expect(removalError({ ...game, id: 'other' }, plan, 0)).toBeUndefined()
})

it('exports both ends of a cave opening even when only one floor holds a bridge', () => {
	const key = 'facility:facility-220'
	const game = planner({ [key]: [1, 1] }, { id: 'cavern-adventurers', presets: floors['cavern-adventurers']!.map(packPreset) })
	const [, top, bottom] = game.presets
	const lower = { ...freshPlan(game, bottom!, bottom), terrain: { 12: 99 } }
	const plan = { ...freshPlan(game, top!, top), layers: [lower], terrain: { 12: 98 }, tiles: [{ h: 1, key, w: 1, x: 12, y: 0 }] }
	const boards = buildFloors(game, plan).filter(hasDrawing)
	expect(boards.map(board => board.terrain?.[12])).toEqual([98, 99])
	expect(boards.flatMap(board => board.tiles)).toEqual(plan.tiles)
})

it('keeps stern ticks distinct from the new rows across successive ship expansions', () => {
	const key = 'facility:facility-1'
	const game = planner({ [key]: [1, 1] }, { id: 'world-cruise-story', presets: floors['world-cruise-story']!.map(packPreset) })
	const deck = (height: number) => game.presets.find(p => p.id === `deck-1-${height}`)!
	const tile = { h: 1, key, w: 1, x: 5, y: 15 }
	const plan = { ...freshPlan(game, deck(30), deck(30)), tiles: [tile] }
	const grown = switchMap(game, plan, deck(33), deck(33))
	expect(grown.tiles[0]?.y).toBe(18)
	expect(spotOf(game, grown, grown.tiles[0]!)).toBe(spotOf(game, plan, tile))
	expect(spotOf(game, grown, tile)).not.toBe(spotOf(game, plan, tile))
	expect(spotOf(game, grown, tile)).toBe(spotOf(game, switchMap(game, grown, deck(35), deck(35)), tile))
})

it('includes the 19 reserved cells on an unvisited upper deck without adding construction items', () => {
	const key = 'facility:ship-116'
	const game = planner({ [key]: [3, 3] }, { id: 'world-cruise-story', presets: floors['world-cruise-story']!.map(packPreset) })
	const deck = game.presets.find(p => p.id === 'deck-1-35')!
	const plan = { ...freshPlan(game, deck, deck), tiles: [{ h: 3, key, w: 3, x: 5, y: 8 }] }
	const boards = buildFloors(game, plan).filter(hasDrawing)
	expect(boards.map(board => board.preset?.id)).toEqual(['deck-1-35', 'deck-2-35'])
	expect(boards[1]!.clearance).toHaveLength(19)
	expect(boards.flatMap(board => board.tiles)).toEqual(plan.tiles)
})

it('uses the crop required by each Heian capital for both hints and placement', () => {
	const crops = ['facility:facility-b26', 'facility:facility-b7']
	const game = planner({ [crops[0]!]: [1, 1], [crops[1]!]: [1, 1], forge: [1, 1], granary: [1, 1] }, {
		combos: crops.map(key => combo('combo-s35', '耕种小巷', [key, 'forge', 'granary'])),
		id: 'heian-city-story',
		presets: regions['heian-city-story']!.map(packPreset),
	})
	for (const preset of game.presets) {
		const crop = crops[Number(preset.id === 'city-1')]!
		const plan = freshPlan(game, preset, preset)
		const result = completeGoal(game, plan, game.goals[0]!, { x: 4, y: 4 })!
		expect(result.added).toContain(crop)
		expect(goalStates(game, result.plan)[0]?.kind).toBe('done')
		const wrong = result.plan.tiles.map(tile => tile.key === crop ? { ...tile, key: crops.find(key => key !== crop)! } : tile)
		expect(goalStates(game, { ...result.plan, tiles: wrong })[0]?.missing).toEqual([crop])
		expect(goalStates(game, { ...result.plan, preset: undefined, tiles: wrong })[0]?.kind).toBe('done')
	}
})

it('checks shelf temperature across rows, automatic placement and restored links', () => {
	const keys = ['product:a', 'product:b', 'product:c', 'product:d', 'product:e']
	const shop = planner({}, {
		combos: [combo('cold', '冷饮', keys.slice(0, 2))],
		id: 'convenience-stories',
		markerType: 'product',
		pieces: keys.map((key, i) => ({ h: 1, key, label: key, size: '1×1', temperature: ['冷藏', '冷藏', '常温', '冷冻'][i], w: 1 })),
		presets: ['freezer-s', 'shelf-l', 'shelf-s'].map(id => packPreset(land(id, 3, 2))),
	})
	const [freezer, large, small] = shop.presets.map(p => freshPlan(shop, p, p))
	const goal = shop.goals[0]!
	expect(completeGoal(shop, freezer!, goal, { x: 0, y: 0 })).toBeUndefined()
	expect(completeGoal(shop, large!, goal, { x: 0, y: 0 })?.added).toHaveLength(2)
	expect([freezer, large, small].map(plan => hasRoom(shop, plan!, { key: 'product:d' }))).toEqual([true, false, true])
	expect(hasRoom(shop, freezer!, { key: 'product:e' })).toBe(false)
	const tile = (key: string, y: number) => ({ h: 1, key, w: 1, x: 0, y })
	const plan = { ...large!, tiles: [tile('product:a', 0)] }
	const warm = tile('product:c', 1)
	expect(fits(plan, warm)).toBe(false)
	expect(misfit(shop, plan, warm)).toContain('温度')
	const link = encodePlan({ ...plan, tiles: [...plan.tiles, warm] }, undefined)
	expect(conflictsOn(shop, decodePlan(link, shop.presets, undefined, shop)!).size).toBe(2)
})

it('excludes unsupported copies from goals and keeps the original member indices', () => {
	const preset = land('pyramid', 31, 12, 'pyramid')
	const game = planner({ tree: [1, 1] }, { combos: [combo('pair', '李树', ['tree', 'tree'])], presets: [packPreset(preset)] })
	const tree = (x: number, y: number) => ({ h: 1, key: 'tree', w: 1, x, y })
	const plan = { ...freshPlan(game, preset, preset), tiles: [tree(13, 10), tree(14, 10)] }
	expect(goalStates(game, plan)[0]?.kind).toBe('open')
	expect(completeGoal(game, plan, game.goals[0]!, { x: 19, y: 11 })?.added).toHaveLength(2)
	plan.tiles.push(tree(18, 11))
	expect(goalStates(game, plan)[0]).toMatchObject({ kind: 'missing', members: [2] })
	plan.tiles.push(tree(19, 11))
	expect(goalStates(game, plan)[0]?.found[0]?.members).toEqual([2, 3])
})

it('puts down the recipe a link names, even where the planner merges several', () => {
	const town = planner({ bath: [1, 1], clinic: [1, 1], inn: [1, 1] }, {
		combos: [
			combo('health-bath', '健康街（澡堂）', ['clinic', 'bath']),
			combo('health-inn', '健康街（旅馆）', ['clinic', 'inn']),
			combo('feud', '冤家', ['bath', 'inn'], 'bad'),
		],
	})
	const { goal, index } = readTarget(town, '#combo=health-inn') as ComboTarget
	expect(town.goals[index]!.name).toBe('健康街')
	const plan = freshPlan(town, { h: 8, w: 8 })
	plan.tiles = ['clinic', 'bath'].map((key, x) => ({ h: 1, key, w: 1, x, y: 0 }))
	expect(targetMembers({ goal, index }, goalStates(town, plan))).toBeUndefined()
	plan.tiles.push({ h: 1, key: 'inn', w: 1, x: 0, y: 2 })
	expect(targetMembers({ goal, index }, goalStates(town, plan))).toEqual([0, 2])
	expect(completeGoal(town, freshPlan(town, { h: 8, w: 8 }), goal, { x: 4, y: 4 })!.added.toSorted()).toEqual(['clinic', 'inn'])
	expect(readTarget(town, '#piece=inn')).toEqual({ key: 'inn' })
	for (const hash of ['', '#plan=1', '#combo=', '#combo=gone', '#combo=feud', '#piece=gone']) {
		expect(readTarget(town, hash), hash).toBeUndefined()
	}
})

it('opens the example map unless only another one has room for the target', () => {
	const presets = [land('large', 9, 9), land('small', 6, 2)]
	const example = encodePlan({ grid: { h: 2, w: 6 }, preset: presets[1], tiles: [], zones: [] }, undefined)
	const town = planner({ hall: [4, 4], hut: [1, 1], pier: [2, 6], tower: [10, 10] }, {
		combos: [combo('huts', '小屋', ['hut', 'pier']), combo('hall', '会馆', ['hut', 'hall'])],
		presets: presets.map(packPreset),
		references: [{ author: '', demo: true, plan: example, title: '' }],
	})
	const opened = (hash: string) => firstPlan(town, readTarget(town, hash)).preset?.id
	expect(opened('')).toBe('small')
	expect(opened('#piece=hut')).toBe('small')
	// It fits once turned.
	expect(opened('#piece=pier')).toBe('small')
	expect(opened('#piece=hall')).toBe('large')
	expect(opened('#combo=hall')).toBe('large')
	// The pier alone fills the small map.
	expect(opened('#combo=huts')).toBe('large')
	expect(opened('#piece=tower')).toBe('small')
})

it('turns a store floor to its shelf and keeps the floor', () => {
	const [floor, narrow, wide] = [land('floor', 6, 6, 'store-1'), land('narrow', 1, 1), land('wide', 4, 2)] as const
	const shop = planner({ milk: [1, 1], tea: [1, 1] }, {
		combos: [combo('drinks', '饮料', ['milk', 'tea'])],
		id: 'convenience-stories',
		markerType: 'product',
		presets: [floor, narrow, wide].map(packPreset),
		range: { gaps: true, kind: 'row', source: 'test', text: 'test' },
	})
	const target = readTarget(shop, '#combo=drinks')!
	const plan = { ...freshPlan(shop, floor, floor), tiles: [{ direction: 3, h: 1, key: 'shelf:wide', w: 1, x: 2, y: 3 }] }
	const custom = switchMap(shop, plan, plan.grid)
	const saved = decodePlan(encodePlan(custom, undefined), shop.presets, undefined, shop)!
	expect(saved.tiles).toEqual([])
	expect(switchMap(shop, saved, floor, floor).tiles).toEqual(plan.tiles)
	const legacy = encodePlan({ ...plan, preset: undefined }, undefined)
	expect(decodePlan(legacy, shop.presets, undefined, shop)?.tiles).toEqual(plan.tiles)
	const opened = toShelf(shop, plan, target)
	expect(inHand(shop, plan, { key: 'shelf:wide', turns: 3 }).direction).toBe(3)
	expect(canTurn(shop, opened, 'milk')).toBe(false)
	expect(opened).toMatchObject({ preset: { id: 'wide' }, tiles: [] })
	expect(opened.layers).toMatchObject([{ preset: { id: 'floor' }, tiles: plan.tiles }])
	// The shelf the player already stocked comes first.
	const stocked = { grid: { h: 1, w: 1 }, preset: narrow, tiles: [{ h: 1, key: 'tea', w: 1, x: 0, y: 0 }], zones: [] }
	expect(toShelf(shop, { ...plan, layers: [stocked] }, target)).toMatchObject({ preset: { id: 'narrow' }, tiles: stocked.tiles })
})

it('changes the catalog model when turning a farm cafe, including after reopening it', () => {
	const keys = [114, 118, 119, 117].map(id => `facility:facility-f${id}`)
	const game = planner(Object.fromEntries(keys.map((key, i) => [key, i % 2 ? [3, 2] : [2, 3]])), { id: '8-bit-farm' })
	const tile = { ...inHand(game, {}, { key: keys[0]!, turns: 1 }), x: 1, y: 1 }
	expect(tile).toMatchObject({ direction: 1, h: 2, key: keys[1], w: 3 })
	const link = encodePlan({ grid: { h: 6, w: 6 }, tiles: [tile], zones: [] }, undefined)
	const saved = decodePlan(link, [], undefined, game)!
	expect(turnsOf(game, saved, saved.tiles[0]!)[0]).toMatchObject({ direction: 2, h: 3, key: keys[2], w: 2 })
})

it('faces arcade machines toward flooring and only turns with a second open side', () => {
	const key = 'equipment:equipment-26'
	const floor = 'equipment:equipment-9'
	const game = planner({ [floor]: [1, 1], [key]: [1, 1] }, { id: 'pocket-arcade-story' })
	const preset = land('arcade-0', 6, 6, 'arcade')
	const plan = freshPlan(game, preset, preset)
	const corner = { ...inHand(game, plan, { key, turns: 0 }), x: 0, y: 0 }
	expect(landingAt(game, plan, corner).direction).toBe(1)
	plan.tiles.push({ ...corner, x: 1 }, { ...corner, key: floor, y: 1 })
	const placed = landingAt(game, plan, corner)
	expect(placed.direction).toBe(2)
	expect(canTurn(game, plan, key, placed)).toBe(false)
	expect(fits(plan, placed)).toBe(true)
	expect(fits(plan, { ...placed, direction: 1 })).toBe(false)
	const occupied = { ...plan, tiles: [placed] }
	const front = { ...placed, y: 1 }
	expect(fits(occupied, front)).toBe(false)
	expect(fits(occupied, { ...front, key: floor })).toBe(true)
	expect(fits(occupied, front, 0)).toBe(true)
})

it('keeps fixed farm footprints from old links as conflicts while allowing the square bridge to turn', () => {
	const key = 'facility:facility-f70'
	const bridge = 'facility:facility-f16'
	const game = planner({ [bridge]: [1, 1], [key]: [1, 2] }, { id: 'pocket-harvest' })
	const plan = decodePlan(btoa(JSON.stringify({ g: [4, 4], t: [[key, 0, 0, 2, 1]], v: 1, z: [] })), [], undefined, game)!
	expect(plan.tiles[0]).toMatchObject({ h: 1, w: 2 })
	expect(conflictsOn(game, plan).size).toBe(1)
	expect(misfit(game, plan, plan.tiles[0]!, 0)).toContain('朝向')
	expect(canTurn(game, plan, key)).toBe(false)
	expect(canTurn(game, plan, bridge)).toBe(true)
})

it('keeps the reclaimed shore beneath an existing path when moving or removing sand', () => {
	const island = regions['tropical-resort-story']!.find(p => p.id === 'south-0')!
	const game = planner({}, { id: resortData.id, presets: [packPreset(island)] })
	const sand = { direction: 2, h: 1, key: 'facility:facility-f22', w: 1, x: 38, y: 40 }
	const path = { h: 1, key: 'facility:facility-f1', w: 1, x: 39, y: 41 }
	const plan = { ...freshPlan(game, island, island), tiles: [sand, path] }
	expect(fits(plan, path, 1)).toBe(true)
	expect(removalError(game, plan, 0)).toContain('海面')
	expect(fits(plan, { ...sand, x: 37 }, 0)).toBe(false)
	expect(fits(plan, { ...sand, direction: 1 }, 0)).toBe(true)
	expect(removalError(game, { ...plan, tiles: [sand] }, 0)).toBeUndefined()
})

it('protects the landing below when removing one of two cave stairs', () => {
	const maps = floors['cavern-adventurers']!
	const game = planner({}, { id: 'cavern-adventurers', presets: maps.map(packPreset) })
	const level = (i: number) => freshPlan(game, maps[i]!, maps[i])
	const stair = (x: number) => ({ h: 1, key: 'facility:facility-221', w: 1, x, y: 0 })
	const above = { ...level(0), terrain: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [8 + i, 6])) }
	const below = { ...level(2), terrain: { 18: 6 }, tiles: [stair(18)] }
	const plan = { ...level(1), layers: [above, below], terrain: { 7: 5, 8: 6, 18: 6 }, tiles: [stair(8), stair(18)] }
	expect(removalError(game, plan, 1)).toContain('下层')
	expect(removalError(game, plan, 0)).toBeUndefined()
	expect(removalError(game, { ...plan, layers: [above] }, 1)).toBeUndefined()
	expect(clearPlan(game, plan)).toContain('下层')
	expect(clearPlan(game, { ...plan, layers: [above] })).toMatchObject({ tiles: [] })
})

it('returns to the saved station stage and widths until explicitly changing stage', () => {
	const game = planner({}, { id: 'station-manager', presets: floors['station-manager']!.map(packPreset) })
	const [initial, full] = game.presets
	const upper = game.presets.find(p => p.id === 'healthy-hills-2f-1')!
	const sections = [{ kind: 'D' as const, left: 0, right: 1 }]
	const plan = { ...freshPlan(game, initial!, initial), sections }
	const upstairs = switchMap(game, plan, upper, upper)
	const back = switchMap(game, upstairs, full!, full)
	expect(back.preset?.id).toBe(initial!.id)
	expect(back.sections).toEqual(sections)
	expect(switchMap(game, back, full!, full).preset?.id).toBe(full!.id)
})

it('turns a building with doors through all its sides, in hand and on the map', () => {
	const [port, bench, shop] = ['facility:facility-f19', 'facility:facility-f21', 'facility:facility-f42'] as const
	const island = land('south-0', 9, 9, 'south')
	const resort = planner({ [bench]: [1, 1], [port]: [3, 3], [shop]: [2, 1] }, { id: resortData.id, presets: [packPreset(island)], rules: resortData.layoutRules })
	const board = { preset: island }
	const harbor = { ...inHand(resort, board, { key: port, turns: 0 }), x: 2, y: 2 }
	const plan = { ...freshPlan(resort, island, island), tiles: [harbor] }
	expect(removalError(resort, plan, 0)).toContain('不能拆')
	expect(removalError(resort, { ...plan, tiles: [harbor, { ...harbor, x: 5 }] }, 1)).toBeUndefined()
	const held = (key: string, turns: number) => {
		const { direction, h, w } = inHand(resort, board, { key, turns })
		return [direction, w, h]
	}
	expect([0, 1, 2, 3, 4].map(turns => held(shop, turns))).toEqual([[2, 2, 1], [3, 1, 2], [0, 2, 1], [1, 1, 2], [2, 2, 1]])
	expect([0, 1, 2].map(turns => held(port, turns)[0])).toEqual([3, 0, 3])
	const narrow = { grid: island, preset: { ...island, marks: [{ label: '港口', x: 5, y: 5 }] }, tiles: [{ h: 1, key: shop, w: 2, x: 0, y: 1 }], zones: [] }
	const placed = { ...inHand(resort, narrow, { key: shop, turns: 0 }), x: 0, y: 0 }
	expect(turnsOf(resort, narrow, placed).find(tile => fits(narrow, tile))).toEqual({ ...placed, direction: 0 })
	for (const turns of [0, 1, 2, 3]) {
		expect(turnsOf(resort, board, { ...inHand(resort, board, { key: shop, turns }), x: 4, y: 4 })[0]).toMatchObject(inHand(resort, board, { key: shop, turns: turns + 1 }))
	}
	expect(canTurn(resort, board, bench)).toBe(true)
	expect(inHand(resort, {}, { key: shop, turns: 1 })).toMatchObject({ direction: 3, h: 2, w: 1 })
})

it('keeps the ski door footprint and saves all seven appearance frames', () => {
	const key = 'facility:facility-m250'
	const door = 'facility:facility-m200'
	const game = planner({ [door]: [3, 2], [key]: [1, 1] }, { id: 'shiny-ski-resort' })
	expect(inHand(game, {}, { key: door, turns: 1 })).toMatchObject({ direction: 3, h: 2, w: 3 })
	const tile = { ...inHand(game, {}, { key, turns: 6 }), x: 0, y: 0 }
	expect(tile.variant).toBe(6)
	expect(turnsOf(game, {}, tile)[0]?.variant).toBe(0)
	const plan = { grid: { h: 1, w: 1 }, tiles: [tile], zones: [] }
	expect(decodePlan(encodePlan(plan, undefined), [], undefined, game)?.tiles).toEqual([tile])
})

it('finds room for stairs when only the downward facing connects both floors', () => {
	const key = 'facility:facility-c13'
	const game = planner({ [key]: [2, 2] }, { id: 'station-manager' })
	const lower = land('lower', 2, 6, 'healthy-hills-2f')
	const upper = land('upper', 2, 6, 'healthy-hills-3f')
	const layers = [{ grid: upper, preset: upper, tiles: [], zones: [] }]
	const plan = { grid: lower, layers, preset: lower, tiles: [{ h: 3, key: 'wall', w: 2, x: 0, y: 0 }], zones: [] }
	expect(hasRoom(game, plan, { key })).toBe(true)
	expect(hasRoom(game, { ...plan, layers: [] }, { key })).toBe(false)
	const placed = { ...plan, tiles: [{ direction: 2, h: 2, key, w: 2, x: 0, y: 3 }] }
	const boards = buildFloors(game, placed).filter(hasDrawing)
	expect(boards.map(board => board.clearance[0]?.y)).toEqual([3, 0])
	expect(buildFloors(game, { ...placed, layers: [] }).filter(hasDrawing)).toEqual([])
})

it('respects per-piece rotation permissions even on square footprints', () => {
	const key = 'facility:facility-c70'
	const fixed = 'facility:facility-c220'
	const spring = 'facility:facility-c133'
	const game = planner({ [fixed]: [1, 1], [key]: [1, 1], [spring]: [2, 1] }, { id: 'final-frontier-story' })
	expect(inHand(game, {}, { key: spring, turns: 0 })).toMatchObject({ direction: 1, h: 2, w: 1 })
	expect(inHand(game, {}, { key: spring, turns: 1 })).toMatchObject({ direction: 2, h: 1, w: 2 })
	expect(canTurn(game, {}, key)).toBe(true)
	expect(canTurn(game, {}, fixed)).toBe(false)
	expect(inHand(game, {}, { key: fixed, turns: 1 })).toEqual({ h: 1, key: fixed, w: 1 })
	const tile = { ...inHand(game, {}, { key, turns: 1 }), x: 0, y: 0 }
	expect(tile.direction).toBe(1)
	expect(conflictsOn(game, { grid: { h: 1, w: 1 }, tiles: [tile], zones: [] }).size).toBe(0)
})

it('offers neither what players cannot build nor the combos that need it', () => {
	const part = (id: string) => ({ id, type: 'facility' })
	const bundle = {
		catalogs: { facility: { items: ['bench', 'lamp', 'swing'].map(id => ({ id, stats: { size: '1×1' } })) } },
		combos: { combos: [{ id: 'rest', items: [part('bench'), part('lamp')] }, { id: 'play', items: [part('bench'), part('swing')] }] },
		game: { appStore: [], catalogTypes: ['facility'], layoutSkip: ['facility:swing'], releases: [] },
		layouts: [{}],
	} as unknown as GameBundle
	expect([...getPlannerItems(bundle).keys()]).toEqual(['facility:bench', 'facility:lamp'])
	expect(getPlannerCombos(bundle).map(({ id }) => id)).toEqual(['rest'])
	// The planner's page still needs its name.
	expect(getPlannerItems(bundle, true).has('facility:swing')).toBe(true)
})

it('spells out a combo for every piece that fits a slot', () => {
	const part = (id: string, ...or: string[]) => ({ id, type: 'facility', ...(or.length > 0 && { or }) })
	const bundle = {
		catalogs: { facility: { items: ['bath', 'fir', 'oak', 'pine'].map(id => ({ id, stats: { size: '1×1' } })) } },
		combos: { combos: [{ id: 'garden', items: [part('bath'), part('oak', 'pine', 'fir')] }] },
		game: { appStore: [], catalogTypes: ['facility'], layoutSkip: ['facility:fir'], releases: [] },
		layouts: [{}],
	} as unknown as GameBundle
	const recipes = getPlannerCombos(bundle)
	expect(recipes.map(({ id, items }) => [id, ...items.map(item => item.id)])).toEqual([['garden', 'bath', 'oak'], ['garden', 'bath', 'pine']])
	const town = planner({ 'facility:bath': [1, 1], 'facility:oak': [1, 1], 'facility:pine': [1, 1] }, {
		combos: recipes.map(({ id, items }) => combo(id, '庭院', items.map(item => `${item.type}:${item.id}`))),
	})
	expect(town.goals.map(({ slots }) => slots)).toEqual([[['facility:bath'], ['facility:oak', 'facility:pine']]])
	// A link to the combo leaves the choice open.
	expect((readTarget(town, '#combo=garden') as ComboTarget).goal.variants).toHaveLength(2)
})

it('keeps a piece it no longer offers on an older plan, marked and by name', () => {
	const park = planner({}, { pieces: [
		{ h: 1, key: 'bench', label: '长椅', size: '1×1', w: 1 },
		{ h: 3, key: 'swing', label: '秋千', size: '2×3', skipped: true, w: 2 },
	] })
	const bench = { h: 1, key: 'bench', w: 1, x: 0, y: 0 }
	const swing = { h: 3, key: 'swing', w: 2, x: 2, y: 0 }
	const plan = { ...freshPlan(park, { h: 4, w: 4 }), tiles: [bench, swing] }
	expect(readTarget(park, '#piece=bench')).toEqual({ key: 'bench' })
	expect(readTarget(park, '#piece=swing')).toBeUndefined()
	expect([...conflictsOn(park, plan)]).toEqual([swing])
	expect(misfit(park, plan, swing, 1)).toContain('没找到在游戏里建它的办法')
	expect(misfit(park, plan, { ...bench, x: 2 }, 0)).toContain('秋千')
})
