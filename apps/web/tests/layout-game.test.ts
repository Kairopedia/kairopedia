import type { GameBundle } from '@kairopedia/data'
import type { ComboRating } from '@kairopedia/schema'
import type { Preset } from '@kairopedia/schema/grid'

import type { ComboTarget, PlannerProps } from '@/lib/layout-game'

import { expect, it } from 'vitest'

import { COMBO_RATING_LABELS } from '@/lib/i18n'
import { getPlannerCombos, getPlannerItems } from '@/lib/layout-catalog'
import { canTurn, completeGoal, conflictsOn, firstPlan, freshPlan, inHand, misfit, plannerGame, readTarget, toShelf, turnsOf } from '@/lib/layout-game'
import { encodePlan } from '@/lib/layout-plan'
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
		presets: [floor, narrow, wide].map(packPreset),
		range: { gaps: true, kind: 'row', source: 'test', text: 'test' },
	})
	const target = readTarget(shop, '#combo=drinks')!
	const plan = { ...freshPlan(shop, floor, floor), tiles: [{ h: 1, key: 'shelf:wide', w: 1, x: 2, y: 3 }] }
	const opened = toShelf(shop, plan, target)
	expect(opened).toMatchObject({ preset: { id: 'wide' }, tiles: [] })
	expect(opened.layers).toMatchObject([{ preset: { id: 'floor' }, tiles: plan.tiles }])
	// The shelf the player already stocked comes first.
	const stocked = { grid: { h: 1, w: 1 }, preset: narrow, tiles: [{ h: 1, key: 'tea', w: 1, x: 0, y: 0 }], zones: [] }
	expect(toShelf(shop, { ...plan, layers: [stocked] }, target)).toMatchObject({ preset: { id: 'narrow' }, tiles: stocked.tiles })
})

it('turns a building with doors through all its sides, in hand and on the map', () => {
	const [port, bench, shop] = ['facility:facility-f19', 'facility:facility-f21', 'facility:facility-f42'] as const
	const island = land('south-0', 9, 9, 'south')
	const resort = planner({ [bench]: [1, 1], [port]: [3, 3], [shop]: [2, 1] }, { id: 'tropical-resort-story', presets: [packPreset(island)] })
	const board = { preset: island }
	const held = (key: string, turns: number) => {
		const { direction, h, w } = inHand(resort, board, { key, turns })
		return [direction, w, h]
	}
	expect([0, 1, 2, 3, 4].map(turns => held(shop, turns))).toEqual([[2, 2, 1], [3, 1, 2], [0, 2, 1], [1, 1, 2], [2, 2, 1]])
	expect([0, 1, 2].map(turns => held(port, turns)[0])).toEqual([3, 0, 3])
	for (const turns of [0, 1, 2, 3]) {
		expect(turnsOf(board, { ...inHand(resort, board, { key: shop, turns }), x: 4, y: 4 })[0]).toMatchObject(inHand(resort, board, { key: shop, turns: turns + 1 }))
	}
	expect(canTurn(resort, board, bench)).toBe(false)
	// On a blank grid the same shop only swaps its sides.
	expect(inHand(resort, {}, { key: shop, turns: 1 })).toMatchObject({ h: 2, w: 1 })
	expect(inHand(resort, {}, { key: shop, turns: 1 }).direction).toBeUndefined()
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
