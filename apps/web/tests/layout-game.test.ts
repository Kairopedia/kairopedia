import type { ComboRating } from '@kairopedia/schema'
import type { Preset } from '@kairopedia/schema/grid'

import type { ComboTarget, PlannerProps } from '@/lib/layout-game'

import { expect, it } from 'vitest'

import { COMBO_RATING_LABELS } from '@/lib/i18n'
import { completeGoal, firstPlan, freshPlan, plannerGame, readTarget, toShelf } from '@/lib/layout-game'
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
