import type { ComboRange } from '@kairopedia/schema'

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

function solve(plan: PlannerPlan, combos: PlannerCombo[], range: ComboRange, focus = { x: 5, y: 5 }, footprints = () => [{ h: 1, w: 1 }]) {
	const goals = groupGoals(combos)
	return arrange(plan, goals[0]!, { focus, footprints, goals, presets: [], range })
}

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

it('gives up when nothing fits', () => {
	const full = Array.from({ length: 144 }, (_, i) => tile('d', i % 12, Math.floor(i / 12)))
	expect(solve(board(full), [combo('none', 'a', 'b')], square)).toBeUndefined()
})
