import type { ComboRange } from '@kairopedia/schema'

import type { Footprint } from '@/lib/layout-arrange'
import type { PlannerCombo } from '@/lib/layout-combos'
import type { PlannerPlan } from '@/lib/layout-plan'

import { expect, it } from 'vitest'

import { floors } from '../../../packages/data/src/maps/floors.ts'
import { towns } from '../../../packages/data/src/maps/towns.ts'
import { arrange } from '@/lib/layout-arrange'
import { findCombos, groupGoals } from '@/lib/layout-combos'
import { fits } from '@/lib/layout-plan'

const text = { source: 'test', text: 'test' }
const square: ComboRange = { kind: 'square', side: 3, ...text }
const row: ComboRange = { kind: 'row', ...text }
const zone: ComboRange = { kind: 'zone', ...text }

const combo = (name: string, ...keys: string[]): PlannerCombo => ({ id: name, keys, name, rating: 'good' })
const tile = (key: string, x: number, y: number, w = 1, h = 1) => ({ h, key, w, x, y })
const board = (tiles: PlannerPlan['tiles'], rest: Partial<PlannerPlan> = {}): PlannerPlan => ({ grid: { h: 12, w: 12 }, tiles, zones: [], ...rest })

function solve(plan: PlannerPlan, combos: PlannerCombo[], range: ComboRange, focus = { x: 5, y: 5 }, footprints: (key: string) => Footprint[] = () => [{ h: 1, w: 1 }]) {
	const goals = groupGoals(combos)
	return arrange(plan, goals[0]!, { focus, footprints, goals, presets: [], range })
}

it('avoids newly paved roads and reuses cleared roads', () => {
	const preset = towns['venture-towns']!.find(p => p.id === 'cycle-city')!
	const plan = board([], { grid: preset, preset, terrain: { 72: 0, 276: 100 } })
	const at = (x: number, y: number) => solve(plan, [combo('pair', 'a', 'b')], square, { x, y })!.plan.tiles.some(t => t.x === x && t.y === y)
	expect(at(12, 12)).toBe(false)
	expect(at(6, 3)).toBe(true)
})

it('keeps the Edo plank road even when the recipe itself uses it', () => {
	const preset = towns['oh-edo-towns']![0]!
	const road = tile('facility:facility-123', 10, 10)
	const plan = board([road], { grid: preset, preset })
	const target = combo('alley', 'facility:facility-33', 'facility:facility-136', road.key)
	const result = solve(plan, [target], { ...square, side: 4 }, road)!
	expect(result.plan.tiles[0]).toBe(road)
	expect(result.plan.tiles.every((piece, i) => fits(result.plan, piece, i))).toBe(true)
})

it('looks beyond isolated vacancies near the focus', () => {
	const tiles = Array.from({ length: 88 }, (_, i) => tile('wall', i % 11, 1 + Math.floor(i / 11)))
		.filter(({ x, y }) => y === 1 || x % 2 || y % 2)
	const plan = board(tiles, { grid: { h: 9, w: 11 } })
	const target = combo('chain', 'a', 'b', 'c')
	for (const range of [{ kind: 'touch', ...text }, { hub: true, kind: 'square', side: 2, ...text }] as const) {
		const result = solve(plan, [target], range)!
		expect(result.plan.tiles.slice(tiles.length).map(tile => tile.y)).toEqual([0, 0, 0])
		expect(findCombos(result.plan, [target], range)).toHaveLength(1)
	}
})

it('keeps a stretch centre that supports another trio', () => {
	const range: ComboRange = { kind: 'square', side: 3, stretch: true, ...text }
	const combos = [combo('new', 'd', 'e', 'spa'), combo('old', 'a', 'b', 'c')]
	const plan = board([tile('a', 1, 2), tile('b', 4, 2), tile('c', 2, 1), tile('spa', 2, 2, 2, 2), tile('d', 9, 1), tile('e', 11, 1)], { grid: { h: 6, w: 13 } })
	for (let i = 0; i < 42; i++) {
		const wall = tile('wall', i % 7, Math.floor(i / 7))
		if (fits(plan, wall))
			plan.tiles.push(wall)
	}
	const goals = groupGoals(combos)
	const result = arrange(plan, goals[0]!, { focus: { x: 9, y: 2 }, footprints: key => [key === 'spa' ? { h: 2, w: 2 } : { h: 1, w: 1 }], goals, presets: [], range })!
	expect(findCombos(result.plan, combos, range)).toHaveLength(2)
})

it('tries farther cells before accepting a harmful pair', () => {
	const range: ComboRange = { kind: 'square', pairs: true, side: 3, ...text }
	const target = combo('good', 'plant', 'water')
	const bad = { ...combo('bad', 'machine', 'water'), rating: 'bad' as const }
	const result = solve(board([tile('plant', 2, 2), tile('machine', 2, 1)]), [target, bad], range)!
	expect(result.added).toEqual(['water'])
	expect(findCombos(result.plan, [target, bad], range).map(match => match.combo.id)).toEqual(['good'])
	// When both pieces are new, every neighbour of the nearest starting cells is harmful.
	const wider = { ...range, side: 4 }
	const pair = combo('fresh', 'water', 'plant')
	const fresh = solve(board([tile('machine', 5, 5)]), [pair, bad], wider)!
	expect(findCombos(fresh.plan, [pair, bad], wider).map(match => match.combo.id)).toEqual(['fresh'])
})

it('builds a fresh pair when the only spare supports another building', () => {
	const preset = floors['the-pyraplex']![0]!
	const plan = board([tile('tree', 13, 11), tile('stone', 13, 10), tile('stone', 12, 11), tile('stone', 14, 11)], { grid: preset, preset })
	const result = solve(plan, [combo('pair', 'tree', 'tree')], row, { x: 18, y: 11 })
	expect(result).toMatchObject({ added: ['tree', 'tree'], moved: [] })
	expect(result!.plan.tiles.slice(0, 4)).toEqual(plan.tiles)
})

it('slides a support only when its new footprint still holds up the upper floor', () => {
	const preset = floors['the-pyraplex']![0]!
	const combos = [combo('reading', 'tree', 'books'), combo('plants', 'tree', 'papyrus')]
	const tryWith = (x: number) => solve(board([
		tile('tree', 12, 11),
		tile('books', 14, 11, 2),
		tile('papyrus', 11, 11),
		tile('stone', x, 10),
	], { grid: preset, preset }), combos, row, { x: 14, y: 11 }, key => [{ h: 1, w: key === 'books' ? 2 : 1 }])!
	const result = tryWith(14)
	expect(result).toMatchObject({ added: [], moved: ['books'] })
	expect(result.plan.tiles[1]).toEqual(tile('books', 13, 11, 2))
	expect(tryWith(15).plan.tiles[1]).toEqual(tile('books', 14, 11, 2))
})

it('does not refuse a move just to support a conflicting piece', () => {
	const preset = floors['the-pyraplex']![0]!
	const red = tile('legacy', 18, 10)
	const plan = board([tile('tree', 12, 11), tile('books', 18, 11), red, tile('papyrus', 11, 11)], { grid: preset, preset })
	const goals = groupGoals([combo('reading', 'tree', 'books'), combo('plants', 'tree', 'papyrus')])
	const result = arrange(plan, goals[0]!, { conflicts: new Set([red]), focus: red, footprints: () => [{ h: 1, w: 1 }], goals, presets: [preset], range: row })!
	expect(result).toMatchObject({ added: [], moved: ['books'] })
	expect(result.plan.tiles[2]).toBe(red)
})

it('fills the gap in a repeated recipe without moving either endpoint', () => {
	const plan = board([tile('tree', 3, 5), tile('tree', 5, 5)])
	for (const range of [row, { hub: true, kind: 'square', side: 2, ...text }] as const) {
		const result = solve(plan, [combo('grove', 'tree', 'tree', 'tree')], range, { x: 4, y: 5 })!
		expect(result).toMatchObject({ added: ['tree'], moved: [] })
		expect(result.plan.tiles.slice(0, 2)).toEqual(plan.tiles)
	}
})

it('leaves one of two interchangeable stretch centres in place', () => {
	const range: ComboRange = { kind: 'square', side: 3, stretch: true, ...text }
	const combos = [combo('new', 'x', 'y', 'z'), combo('old', 'a', 'b', 'c')]
	const plan = board([
		tile('a', 0, 2),
		tile('b', 1, 2),
		tile('c', 3, 2),
		tile('x', 1, 0, 2, 2),
		tile('y', 1, 3, 2, 2),
		tile('z', 7, 0, 2, 2),
		tile('wall', 4, 1),
		tile('wall', 4, 3),
		tile('wall', 0, 0),
		tile('wall', 0, 4),
	], { grid: { h: 5, w: 9 } })
	const result = solve(plan, combos, range, { x: 7, y: 2 }, () => [{ h: 2, w: 2 }])!
	expect(result.added).toHaveLength(1)
	expect(result.moved).toHaveLength(1)
	expect(findCombos(result.plan, combos, range)).toHaveLength(2)
})

it('moves only the piece that is out of range', () => {
	const target = combo('food', 'a', 'b', 'c')
	const plan = board([tile('a', 1, 4), tile('b', 3, 4), tile('c', 9, 9), tile('d', 2, 4)])
	const result = solve(plan, [target], square)!
	expect(result.added).toEqual([])
	expect(result.moved).toEqual(['c'])
	expect(result.plan.tiles.filter((_, i) => i !== 2)).toEqual(plan.tiles.filter((_, i) => i !== 2))
	expect(findCombos(result.plan, [target], square)).toHaveLength(1)
})

it('puts a hub between two pieces instead of moving either', () => {
	const hub: ComboRange = { hub: true, kind: 'square', side: 3, ...text }
	const target = combo('food', 'a', 'b', 'c')
	const plan = board([tile('b', 3, 5), tile('c', 7, 5)])
	const result = solve(plan, [target], hub)!
	expect(result).toMatchObject({ added: ['a'], moved: [] })
	expect(findCombos(result.plan, [target], hub)).toHaveLength(1)
	expect(solve(board([...plan.tiles, tile('a', 11, 0)]), [target], hub)).toMatchObject({ added: [], moved: ['a'] })
	// So can a large building the square stretches around.
	const stretch: ComboRange = { kind: 'square', side: 3, stretch: true, ...text }
	expect(solve(plan, [target], stretch, undefined, () => [{ h: 2, w: 3 }])).toMatchObject({ added: ['a'], moved: [] })
})

it('reaches the far side of a large building the square stretches around', () => {
	const stretch: ComboRange = { kind: 'square', side: 3, stretch: true, ...text }
	// Everything on the near side is taken.
	const taken = Array.from({ length: 96 }, (_, i) => tile('d', i % 8, Math.floor(i / 8)))
		.filter(({ x, y }) => (x < 3 || y < 4 || y > 6) && !(x === 2 && y === 5))
	const result = solve(board([tile('b', 2, 5), tile('hall', 3, 4, 5, 3), ...taken]), [combo('pair', 'b', 'c')], stretch)!
	expect(result).toMatchObject({ added: ['c'], moved: [] })
	expect(result.plan.tiles.at(-1)).toMatchObject({ key: 'c', x: 8 })
})

it('adds what is missing and leaves another finished combo alone', () => {
	const target = combo('new', 'a', 'x')
	const other = combo('old', 'a', 'b')
	// The only copy of `b` completes the other combo, and `a` may count for both.
	const plan = board([tile('a', 0, 0), tile('b', 1, 0)])
	const result = solve(plan, [target, other], square)!
	expect(result.added).toEqual(['x'])
	expect(result.moved).toEqual([])
	expect(findCombos(result.plan, [target], square)).toHaveLength(1)
	expect(findCombos(result.plan, [other], square)).toHaveLength(1)
})

it('adds a second copy instead of pulling a member out of a finished combo', () => {
	const combos = [combo('new', 'c', 'b'), combo('left', 'a', 'b'), combo('right', 'c', 'd')]
	const plan = board([tile('a', 0, 0), tile('b', 1, 0), tile('c', 11, 11), tile('d', 10, 11)])
	const result = solve(plan, combos, square)!
	expect(result.plan.tiles.slice(0, 4)).toEqual(plan.tiles)
	expect(result.added).toHaveLength(1)
	expect(findCombos(result.plan, combos, square)).toHaveLength(3)
})

it('moves the piece already built instead of buying the alternative', () => {
	const either = [combo('health（bath）', 'a', 'b', 'bath'), combo('health（inn）', 'a', 'b', 'inn')]
	const result = solve(board([tile('a', 1, 1), tile('b', 2, 1), tile('bath', 11, 11)]), either, square)!
	expect(result).toMatchObject({ added: [], moved: ['bath'] })
	expect(findCombos(result.plan, either, square)).toHaveLength(1)
	expect(solve(board([tile('a', 1, 1), tile('b', 2, 1)]), either, square)).toMatchObject({ added: ['bath'], moved: [] })
})

it('starts an unplaced combo where the player is looking', () => {
	const target = combo('all', 'a', 'b', 'c')
	const { added, members, plan } = solve(board([tile('d', 9, 2)]), [target], square, { x: 9, y: 2 })!
	expect(added.toSorted()).toEqual(['a', 'b', 'c'])
	for (const index of members) {
		expect(Math.abs(plan.tiles[index]!.x - 9)).toBeLessThanOrEqual(2)
		expect(Math.abs(plan.tiles[index]!.y - 2)).toBeLessThanOrEqual(2)
	}
})

it('starts over on open ground when the placed member is built in', () => {
	const target = combo('new', 'a', 'x')
	// Everything within reach of `a` in the corner is taken.
	const around = Array.from({ length: 9 }, (_, i) => tile(i ? 'd' : 'a', i % 3, Math.floor(i / 3)))
	const result = solve(board(around), [target], square)!
	expect(result).toMatchObject({ added: ['x'], moved: ['a'] })
	expect(result.plan.tiles.slice(1, 9)).toEqual(around.slice(1))
	expect(findCombos(result.plan, [target], square)).toHaveLength(1)
	// A member that already serves another combo stays, and a second copy goes up instead.
	const other = combo('old', 'a', 'd')
	const second = solve(board(around), [target, other], square)!
	expect(second.added.toSorted()).toEqual(['a', 'x'])
	expect(second.plan.tiles.slice(0, 9)).toEqual(around)
})

it('lines a chain up edge to edge, whichever piece comes first', () => {
	const target = combo('row', 'a', 'b', 'c')
	const plan = board([tile('a', 5, 11, 2), tile('c', 0, 11)])
	const wide = (key: string) => [{ h: 1, w: key === 'a' ? 2 : 1 }]
	const goals = groupGoals([target])
	const result = arrange(plan, goals[0]!, { focus: { x: 0, y: 0 }, footprints: wide, goals, presets: [], range: row })!
	expect(findCombos(result.plan, [target], row)).toHaveLength(1)
	expect(result.plan.tiles.every((piece, i) => fits(result.plan, piece, i))).toBe(true)
})

it('can move an already adjacent plant to clear the only space for a missing shop', () => {
	const preset = floors['mega-mall-story-2']!.find(p => p.id === 'below-12-1')!
	const target = combo('snacks', 'bakery', 'plant', 'cafe')
	for (const placed of ['bakery', 'cafe']) {
		const plan = board([tile('plant', 1, 0), tile(placed, 2, 0, 2)], {
			grid: preset,
			preset,
			terrain: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1 },
		})
		const result = solve(plan, [target], row, { x: 2, y: 0 }, key => [{ h: 1, w: key === 'plant' ? 1 : 2 }])!
		expect(result.moved).toEqual(['plant'])
		expect(result.plan.tiles[0]).toEqual(tile('plant', 4, 0))
		expect(findCombos(result.plan, [target], row)).toHaveLength(1)
	}
})

it('puts the theatre near existing cast members and can clear its footprint first', () => {
	const range: ComboRange = { hub: 'first', kind: 'square', side: 3, ...text }
	const target = combo('show', 'theatre', 'gym', 'grass')
	const sizes = (key: string) => [{ h: key === 'grass' ? 1 : 2, w: key === 'theatre' ? 3 : 1 }]
	const preset = floors['world-cruise-story']![0]!
	const deck = board([tile('gym', 2, 2, 1, 2), tile('grass', 3, 2)], { grid: preset, preset })
	expect(solve(deck, [target], range, { x: 7, y: 15 }, sizes)).toMatchObject({ added: ['theatre'], moved: [] })
	deck.tiles.push(tile('theatre', 10, 10, 3, 2))
	expect(solve(deck, [target], range, { x: 7, y: 15 }, sizes)).toMatchObject({ added: [], moved: ['theatre'] })
	const tight = board([tile('gym', 2, 0, 1, 2), tile('grass', 3, 0)], { grid: { h: 2, w: 5 } })
	const result = solve(tight, [target], range, { x: 2, y: 1 }, sizes)!
	expect(result).toMatchObject({ added: ['theatre'], moved: ['gym'] })
	expect(findCombos(result.plan, [target], range)).toHaveLength(1)
	const crowded = board([tile('gym', 0, 0, 1, 2), tile('grass', 1, 0), tile('wall', 3, 0)], { grid: tight.grid })
	const cleared = solve(crowded, [target], range, { x: 2, y: 1 }, sizes)!
	expect(cleared.moved.toSorted()).toEqual(['grass', 'gym'])
	expect(cleared.plan.tiles[2]).toBe(crowded.tiles[2])
	expect(findCombos(cleared.plan, [target], range)).toHaveLength(1)
})

it('tries theatres near a hanging wall before spending the budget on statue permutations', () => {
	const range: ComboRange = { hub: 'first', kind: 'square', side: 3, ...text }
	const preset = floors['world-cruise-story']![0]!
	const target = combo('show', 'theatre', 'statue', 'statue', 'facility:ship-142', 'library')
	for (const key of ['network', 'statue']) {
		const plan = board([tile(key, 10, 10)], { grid: preset, preset })
		const result = solve(plan, [target], range, { x: 10, y: 10 }, key =>
			[key === 'theatre' ? { h: 2, w: 3 } : key === 'library' ? { h: 2, w: 2 } : { h: 1, w: 1 }])!
		expect(findCombos(result.plan, [target], range)).toHaveLength(1)
		expect(result.plan.tiles.every((piece, i) => fits(result.plan, piece, i))).toBe(true)
	}
})

it('keeps to open ground on a real map', () => {
	const preset = towns['venture-towns']![0]!
	const plan = board([], { grid: { h: preset.h, w: preset.w }, preset })
	const target = combo('town', 'a', 'b', 'c')
	const goals = groupGoals([target])
	for (const focus of [{ x: 0, y: 0 }, { x: 13, y: 11 }, { x: 25, y: 21 }]) {
		const result = arrange(plan, goals[0]!, { focus, footprints: key => [key === 'a' ? { h: 2, w: 2 } : { h: 1, w: 1 }], goals, presets: [preset], range: square })!
		expect(findCombos(result.plan, [target], square)).toHaveLength(1)
		expect(result.plan.tiles.every((piece, i) => fits(result.plan, piece, i, [preset]))).toBe(true)
		const roads = preset.marks!.filter(cell => cell.label.startsWith('道路'))
		expect(roads.some(cell => result.plan.tiles.some(piece => cell.x >= piece.x && cell.x < piece.x + piece.w && cell.y >= piece.y && cell.y < piece.y + piece.h))).toBe(false)
	}
})

it('gathers members in one zone and lays the floor it needs', () => {
	const target = { ...combo('bath', 'a', 'b'), floorKey: 'floor:tile' }
	const rooms = [{ h: 3, label: 'A', w: 3, x: 0, y: 0 }, { h: 3, label: 'B', w: 3, x: 6, y: 0 }]
	const plan = board([tile('a', 0, 0), tile('b', 7, 1)], { zones: rooms })
	const result = solve(plan, [target], zone)!
	expect(result.moved).toHaveLength(1)
	expect(result.added).toEqual([])
	expect(findCombos(result.plan, [target], zone)).toHaveLength(1)
	expect(result.plan.zones.filter(room => room.floorKey)).toHaveLength(1)
	expect(solve(board([tile('a', 0, 0)]), [target], zone)).toBeUndefined()
})

it('repositions a lamp in the same room rather than ruining a finished kitchen', () => {
	const combos = [{ ...combo('nursery', 'bed', 'lamp'), floorKey: 'mat' }, { ...combo('kitchen', 'cupboard', 'fridge'), floorKey: 'tile' }]
	const rooms = [{ floorKey: 'tile', h: 3, label: 'A', w: 3, x: 2, y: 2 }, { h: 2, label: 'B', w: 3, x: 5, y: 2 }]
	const plan = board([tile('cupboard', 2, 2), tile('fridge', 2, 3), tile('lamp', 6, 2)], { zones: rooms })
	const result = solve(plan, combos, zone, { x: 5, y: 4 }, key => [key === 'bed' ? { h: 2, w: 2 } : { h: 1, w: 1 }])!
	expect(result).toMatchObject({ added: ['bed'], moved: ['lamp'] })
	expect(result.plan.zones.map(z => z.floorKey)).toEqual(['tile', 'mat'])
	expect(findCombos(result.plan, combos, zone)).toHaveLength(2)
})

it('moves the farther spare when it blocks the only usable corner', () => {
	const plan = board([tile('fountain', 2, 2), tile('falls', 0, 2, 2, 2), tile('falls', 4, 3, 2, 2)], {
		zones: [{ h: 2, label: 'A', w: 3, x: 2, y: 2 }],
	})
	const result = solve(plan, [combo('mist', 'falls', 'fountain')], zone, { x: 3, y: 3 }, key => [key === 'falls' ? { h: 2, w: 2 } : { h: 1, w: 1 }])!
	expect(result).toMatchObject({ added: [], moved: ['falls'] })
	expect(result.plan.tiles).toEqual(plan.tiles.with(2, tile('falls', 3, 2, 2, 2)))
})

it('does not straddle an apartment balcony or invalidate a tree when laying its floor', () => {
	const preset = floors['dream-house-days']!.find(p => p.id === 'room-8')!
	const plan = board([], { grid: preset, preset, zones: [{ h: 2, label: 'A', w: 1, x: 2, y: 3 }] })
	const plant = 'facility:chip-105'
	expect(solve(plan, [combo('mixed', plant, 'facility:chip-74')], zone)).toBeUndefined()
	plan.zones = [{ h: 2, label: 'A', w: 6, x: 2, y: 2 }]
	const target = { ...combo('laundry', 'facility:chip-142', plant), floorKey: 'facility:chip-38' }
	const sizes = (key: string) => [key === plant ? { h: 1, w: 1 } : { h: 2, w: 2 }]
	expect(solve(plan, [target], zone, undefined, sizes)?.added).toHaveLength(2)
	plan.tiles.push(tile('facility:chip-254', 2, 2, 2, 2))
	expect(fits(plan, plan.tiles[0]!, 0)).toBe(true)
	expect(solve(plan, [target], zone, undefined, sizes)).toBeUndefined()
})

it('will not sacrifice one of two completed shelf groups to finish a recipe', () => {
	const bread = Array.from({ length: 6 }, (_, i) => `product:bread-${i}`)
	const old = { ...combo('bread', ...bread), productSlots: [bread, bread, bread] }
	const target = combo('breakfast', bread[0]!, 'product:egg', 'product:milk')
	const plan = board([...bread, ...target.keys.slice(1)].map((key, i) => tile(key, i % 3, Math.floor(i / 3))), { grid: { h: 3, w: 3 } })
	const shelf = { ...row, gaps: true }
	expect(findCombos(plan, [old], shelf)).toHaveLength(2)
	expect(solve(plan, [target, old], shelf)).toBeUndefined()
})

it('can keep a shelf goal through a different recipe for the same group', () => {
	const bread = ['product:a', 'product:b', 'product:c', 'product:d']
	const target = combo('breakfast', bread[0]!, 'product:egg', 'product:milk')
	const recipes = [target, combo('bread（a）', ...bread.slice(0, 3)), combo('bread（d）', ...bread.slice(1))]
	const plan = board([...bread, ...target.keys.slice(1)].map((key, i) => tile(key, i % 4, Math.floor(i / 4))), { grid: { h: 2, w: 4 } })
	const result = solve(plan, recipes, { ...row, gaps: true })
	expect(result).toMatchObject({ added: [], moved: ['product:a'] })
	// Both rows have room but the spare loaf is now on the breakfast row. It has to go back in exchange.
	plan.tiles[3] = tile('product:d', 2, 1)
	const swap = solve(plan, recipes, { ...row, gaps: true })!
	expect(swap.moved.toSorted()).toEqual(['product:a', 'product:d'])
	expect(findCombos(swap.plan, recipes, { ...row, gaps: true })).toHaveLength(2)
})

it('gives up when nothing fits', () => {
	const full = Array.from({ length: 144 }, (_, i) => tile('d', i % 12, Math.floor(i / 12)))
	expect(solve(board(full), [combo('none', 'a', 'b')], square)).toBeUndefined()
})
