import type { PlannerPlan } from '@/lib/layout-plan'

import { loadAllGames } from '@kairopedia/data'
import { expect, it } from 'vitest'

import { arrange } from '@/lib/layout-arrange'
import { getPlannerCombos, plannerKeys } from '@/lib/layout-catalog'
import { findCombos, groupGoals, trackGoals } from '@/lib/layout-combos'
import { fits } from '@/lib/layout-plan'

const bundle = (await loadAllGames()).find(({ game }) => game.id === 'convenience-stories')!
const range = bundle.game.comboRange!
const combos = getPlannerCombos(bundle).map(({ id, items, name, rating }) => ({
	id,
	...plannerKeys(items),
	...(name && { name: name['zh-Hans'] }),
	rating,
}))
const goals = groupGoals(combos)
const tools = { focus: { x: 0, y: 0 }, footprints: () => [{ h: 1, w: 1 }], goals, presets: [], range }
const tile = (key: string, x: number, y = 0) => ({ h: 1, key, w: 1, x, y })
const shelf = (...tiles: PlannerPlan['tiles']): PlannerPlan => ({ grid: { h: 2, w: 4 }, tiles, zones: [] })
const row = (y: number, ...ids: (number | string)[]) => ids.flatMap((id, x) => id ? [tile(`product:product-${id}`, x, y)] : [])

it('uses a spare loaf without breaking the bread recipe that also accepts it', () => {
	const goal = goals.find(goal => goal.variants[0]!.id === 'combo-sp59')!
	const plan = shelf(...row(0, 'p209', 'p216', 'p217', 'p219'), ...row(1, 51, 'p77'))
	const result = arrange(plan, goal, tools)!
	expect(result.moved).toEqual(['product:product-p209'])
	expect(result.added).toEqual([])
	expect(findCombos(result.plan, combos, range).map(({ combo }) => combo.id).toSorted()).toEqual(['combo-sp181', 'combo-sp59'])
})

it('exchanges stock in a full shelf and prefers moving one blocker to moving the whole recipe', () => {
	const goal = goals.find(goal => goal.variants[0]!.id === 'combo-sp2')!
	for (const lower of [row(1, 45, 9, 'p68'), []]) {
		const plan = shelf(...row(0, 39, 41, 3), ...lower)
		plan.grid.w = 3
		const result = arrange(plan, goal, tools)!
		expect(result.moved).toHaveLength(lower.length ? 2 : 1)
		expect(result.added).toEqual(lower.length ? [] : ['product:product-45'])
		expect(result.plan.tiles.map(t => t.key).toSorted()).toEqual([...plan.tiles.map(t => t.key), ...result.added].toSorted())
		expect(result.plan.tiles.every((piece, i) => fits(result.plan, piece, i))).toBe(true)
		expect(findCombos(result.plan, goal.variants, range)).toHaveLength(1)
	}
})

it('moves unrelated stock into the vacancy to make room for a trio', () => {
	const goal = goals.find(goal => goal.variants[0]!.id === 'combo-sp2')!
	const [a, b, c] = goal.variants[0]!.keys
	const plan = shelf(tile(a!, 0), tile(b!, 1), tile('product:product-3', 2), tile(c!, 0, 1), tile('product:product-9', 1, 1))
	plan.grid.w = 3
	const result = arrange(plan, goal, tools)!
	expect(result.added).toEqual([])
	expect(result.moved.toSorted()).toEqual([c, 'product:product-3'].toSorted())
	expect(result.plan.tiles.every((piece, i) => fits(result.plan, piece, i))).toBe(true)
	expect(findCombos(result.plan, goal.variants, range)).toHaveLength(1)
})

it('clears a row for a new recipe and can reuse a vacancy created by a move', () => {
	const goal = goals.find(goal => goal.variants[0]!.id === 'combo-sp2')!
	for (const stock of [[3, 0, 0, 9, 0, 0], [39, 3, 0, 41, 9, 40, 45, 16, 24]]) {
		const plan = shelf(...stock.flatMap((id, i) => id ? [tile(`product:product-${id}`, i % 3, Math.floor(i / 3))] : []))
		plan.grid = { h: stock.length / 3, w: 3 }
		const result = arrange(plan, goal, tools)!
		expect(result.added).toHaveLength(stock.length === 6 ? 3 : 0)
		expect(result.moved).toHaveLength(stock.length === 6 ? 1 : 3)
		expect(result.plan.tiles.every((piece, i) => fits(result.plan, piece, i))).toBe(true)
		expect(findCombos(result.plan, goal.variants, range)).toHaveLength(1)
	}
})

it('arranges each shelf category without enumerating trios or duplicating a product', () => {
	const categories = goals.filter(goal => goal.variants[0]!.productSlots)
	expect(categories).toHaveLength(35)
	expect(goals).toHaveLength(201)
	for (const goal of categories) {
		expect(goal.variants.length).toBeLessThanOrEqual(2)
		const result = arrange(shelf(), goal, tools)!
		expect(new Set(result.added).size).toBe(3)
		expect(findCombos(result.plan, goal.variants, range)).toHaveLength(1)
	}
})

it('counts bread once per row and keeps room-temperature and chilled alternatives separate', () => {
	const goal = goals.find(goal => goal.variants[0]!.id === 'combo-sp181')!
	const [a, b] = goal.variants.map(variant => variant.keys).toSorted((x, y) => y.length - x.length)
	const mixed = shelf(tile(a![0]!, 0), tile(a![1]!, 1), tile(b![0]!, 2))
	expect(findCombos(mixed, goal.variants, range)).toEqual([])
	const full = shelf(...a!.slice(0, 8).map((key, i) => tile(key, i % 4, Math.floor(i / 4))))
	expect(findCombos(full, goal.variants, range)).toHaveLength(2)
	const wide = shelf(...row(0, 'p210', 'p211', 'p212', 'p208', 'p209', 'p215'))
	wide.grid.w = 6
	expect(findCombos(wide, goal.variants, range)).toHaveLength(1)
})

it('highlights the closest eligible products rather than the first ones placed', () => {
	const lunch = goals.find(goal => goal.variants[0]!.id === 'combo-sp214')!
	const pair = [...row(0, 1), ...row(1, 0, 4, 2)]
	for (const tiles of [pair, pair.toReversed()]) {
		const state = trackGoals(shelf(...tiles), [lunch], range)[0]!
		expect(state.kind).toBe('missing')
		expect(state.members.map(index => tiles[index]!.y)).toEqual([1, 1])
	}
	const goal = goals.find(goal => goal.variants[0]!.id === 'combo-sp198')!
	const plan = shelf(...row(0, 1), ...row(1, 0, 0, 4), ...row(2, 0, 0, 5, 11))
	plan.grid.h = 3
	expect(trackGoals(plan, [goal], range)[0]).toMatchObject({ kind: 'scattered', spread: 2 })
})

it('requires two different lunch boxes with a rice ball, and reuses stock across rows', () => {
	const goal = goals.find(goal => goal.variants[0]!.id === 'combo-sp214')!
	const rice = goal.slots[0]!.at(-1)!
	const box = goal.slots[1]!.at(-1)!
	const other = goal.slots[1]!.at(-2)!
	const plan = shelf(tile(box, 0), tile(rice, 3))
	expect(fits(plan, tile(box, 1, 1))).toBe(false)
	expect(fits(plan, tile(box, 1, 1), 0)).toBe(true)
	expect(findCombos(shelf(...plan.tiles, tile(box, 1)), goal.variants, range)).toEqual([])
	const [state] = trackGoals(plan, [goal], range)
	expect(state!.kind).toBe('missing')
	expect(state!.missing).not.toContain(box)
	expect(state!.missing).toContain(other)
	const split = shelf(...plan.tiles, tile(other, 1, 1))
	expect(trackGoals(split, [goal], range)[0]!.kind).toBe('scattered')
	const result = arrange(split, goal, tools)!
	expect(result).toMatchObject({ added: [], moved: [other] })
	expect(findCombos(result.plan, goal.variants, range)).toHaveLength(1)
})
