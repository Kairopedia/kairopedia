import type { ComboRange } from '@kairopedia/schema'

import type { PlannerCombo } from '@/lib/layout-combos'
import type { PlannerPlan } from '@/lib/layout-plan'

import { loadAllGames } from '@kairopedia/data'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { floors } from '../../../packages/data/src/maps/floors.ts'
import { Results } from '@/components/layout-goals'
import { COMBO_RATING_LABELS } from '@/lib/i18n'
import { hasPlanner, plannerProps } from '@/lib/layout-catalog'
import { findCombos, groupGoals, previewCombos, rangeBox, trackGoals } from '@/lib/layout-combos'
import { conflictsOn, goalStates, isHarmful, piecesOn, plannerGame, readTarget } from '@/lib/layout-game'

const text = { source: 'test', text: 'test' }
const square = (side: number): ComboRange => ({ kind: 'square', side, ...text })
const row: ComboRange = { kind: 'row', ...text }
const touch: ComboRange = { kind: 'touch', ...text }
const zone: ComboRange = { kind: 'zone', ...text }

const combo = (...keys: string[]): PlannerCombo => ({ id: keys.join('+'), keys, name: keys.join('+'), rating: 'good' })
const tile = (key: string, x: number, y: number, w = 1, h = 1) => ({ h, key, w, x, y })

function members(range: ComboRange, target: PlannerCombo, tiles: ReturnType<typeof tile>[], zones: Parameters<typeof findCombos>[0]['zones'] = []) {
	return findCombos({ tiles, zones }, [target], range).map(found => found.members.toSorted())
}

it('counts both disjoint trios regardless of placement order', () => {
	const line = [...'bcabca'].map((key, x) => tile(key, x, 0))
	for (const range of [touch, square(3)]) {
		for (const tiles of [line, [...line.slice(2), ...line.slice(0, 2)], line.toReversed()]) {
			const groups = members(range, combo('a', 'b', 'c'), tiles)
			expect(groups).toHaveLength(2)
			expect(new Set(groups.flat()).size).toBe(6)
		}
	}
})

it('counts separate chains independently of the number of other chains', () => {
	const tiles = Array.from({ length: 5 }, (_, i) => [...'bcabca'].map((key, x) => tile(key, x, i * 2))).flat()
	const hub: ComboRange = { hub: true, kind: 'square', side: 2, ...text }
	for (const range of [touch, hub]) {
		const groups = members(range, combo('a', 'b', 'c'), tiles)
		expect(groups).toHaveLength(10)
		expect(new Set(groups.flat()).size).toBe(30)
	}
})

it('shares offices across alternatives without stranding both hotels', () => {
	const tiles = [...'thooht'].map((key, x) => tile(key, x, 0))
	const variants = ['ooh', 'oth', 'toh', 'tth'].map(keys => ({ ...combo(...keys), id: 'street-8' }))
	const crowded = [tile('h', 3, 4), tile('h', 2, 1), tile('h', 0, 3), tile('t', 3, 3), tile('o', 2, 3), tile('t', 1, 2), tile('o', 1, 3), tile('o', 2, 4), tile('t', 3, 0)]
	for (const recipes of [variants, variants.toReversed()]) {
		const found = findCombos({ tiles, zones: [] }, recipes, square(3))
		expect(found.map(group => group.members.toSorted()).toSorted()).toEqual([[0, 1, 2], [3, 4, 5]])
		const groups = findCombos({ tiles: crowded, zones: [] }, recipes, square(3))
		expect(groups).toHaveLength(3)
		expect(new Set(groups.flatMap(group => group.members)).size).toBe(9)
	}
})

it('completes a district only when one square reaches all three buildings', () => {
	const abc = combo('a', 'b', 'c')
	expect(members(square(3), abc, [tile('a', 0, 0), tile('b', 2, 1), tile('c', 1, 2)])).toEqual([[0, 1, 2]])
	expect(members(square(3), abc, [tile('a', 0, 0), tile('b', 1, 1), tile('c', 3, 0)])).toEqual([])
	expect(members(square(4), abc, [tile('a', 0, 0), tile('b', 1, 1), tile('c', 3, 0)])).toEqual([[0, 1, 2]])
	// Only the near column of each 2×2 building lies inside the square.
	expect(members(square(3), combo('a', 'b'), [tile('a', 0, 0, 2, 2), tile('b', 3, 0, 2, 2)])).toEqual([[0, 1]])
	expect(members(square(3), combo('a', 'b'), [tile('a', 0, 0, 2, 2), tile('b', 4, 0, 2, 2)])).toEqual([])
})

it('lets the others stand apart when one building reaches them all', () => {
	const hub: ComboRange = { hub: true, kind: 'square', side: 3, ...text }
	const abc = combo('a', 'b', 'c')
	const line = [tile('a', 0, 0), tile('b', 2, 0), tile('c', 4, 0)]
	expect(members(square(3), abc, line)).toEqual([])
	expect(members(hub, abc, line)).toEqual([[0, 1, 2]])
	expect(members({ ...hub, hub: 'first' }, abc, line)).toEqual([])
	expect(members({ ...hub, hub: 'first' }, combo('b', 'a', 'c'), line)).toEqual([[0, 1, 2]])
	expect(members(hub, abc, [tile('a', 2, 0), tile('b', 0, 0), tile('c', 4, 0)])).toEqual([[0, 1, 2]])
	expect(members(hub, abc, [tile('a', 0, 0), tile('b', 2, 0), tile('c', 5, 0)])).toEqual([])
	// The range starts at the edges of a large building.
	expect(members(hub, abc, [tile('a', 2, 2, 3, 2), tile('b', 0, 0), tile('c', 6, 5)])).toEqual([[0, 1, 2]])
	expect(members(hub, abc, [tile('a', 2, 2, 3, 2), tile('b', 0, 0), tile('c', 7, 5)])).toEqual([])
})

it('stretches the square around a large building, member or not', () => {
	const stretch: ComboRange = { kind: 'square', side: 3, stretch: true, ...text }
	const abc = combo('a', 'b', 'c')
	const hall = tile('hall', 1, 1, 5, 4)
	const ring = [tile('a', 0, 0), tile('b', 6, 3), tile('c', 3, 5)]
	expect(members(stretch, abc, [...ring, hall])).toEqual([[0, 1, 2]])
	expect(members(square(3), abc, [...ring, hall])).toEqual([])
	// Every member has to touch it, and small buildings in its place don't count.
	expect(members(stretch, abc, [...ring.with(1, tile('b', 7, 3)), hall])).toEqual([])
	expect(members(stretch, abc, [...ring, tile('hut', 1, 1), tile('hut', 5, 3)])).toEqual([])
	expect(members(stretch, abc, [tile('b', 0, 0), tile('a', 1, 1, 2, 2), tile('c', 3, 3)])).toEqual([[0, 1, 2]])
	const board = { grid: { h: 9, w: 9 }, tiles: [...ring, hall], zones: [] }
	expect(previewCombos(board, [abc], stretch, 3, new Set()).map(hit => hit.members)).toEqual([[0, 1, 2]])
	const unrelated = { ...board, tiles: [...board.tiles, tile('other', 7, 7, 2, 2)] }
	expect(previewCombos(unrelated, [abc], stretch, 4, new Set())).toEqual([])
	expect(rangeBox(stretch, ring, board)).toEqual({ h: 6, w: 7, x: 0, y: 0 })
	expect(rangeBox(stretch, ring, board, new Set([hall]))).toMatchObject({ h: 3, w: 3 })
})

it('frames a square that touches every member', () => {
	// The large piece sticks out of the only square that fits, so the middle of all three lies too far right and down.
	const tiles = [tile('a', 0, 1), tile('b', 1, 0), tile('c', 2, 2, 2, 2)]
	expect(rangeBox(square(3), tiles, { grid: { h: 9, w: 9 }, tiles, zones: [] })).toEqual({ h: 3, w: 3, x: 0, y: 0 })
})

it('counts a combo once however many pieces could fill the same slot', () => {
	const garden = ['oak', 'pine'].map(tree => ({ ...combo('bath', tree), id: 'garden' }))
	const count = (...tiles: ReturnType<typeof tile>[]) => findCombos({ tiles, zones: [] }, garden, square(3)).length
	expect(count(tile('bath', 0, 0), tile('oak', 1, 0), tile('pine', 0, 1))).toBe(1)
	expect(count(tile('bath', 0, 0), tile('oak', 1, 0), tile('pine', 0, 1), tile('bath', 1, 1))).toBe(2)
})

it('counts every neighbouring pair once even when both slots accept the same pieces', () => {
	const range: ComboRange = { kind: 'square', pairs: true, side: 3, ...text }
	const tiles = [tile('a', 0, 0), tile('b', 2, 0), tile('a', 3, 0), tile('a', 4, 0)]
	const variants = [['a', 'b'], ['b', 'a'], ['a', 'a']].map(keys => ({ ...combo(...keys), id: 'trees' }))
	const found = findCombos({ tiles, zones: [] }, variants, range)
	expect(found.map(hit => hit.members.toSorted()).sort()).toEqual([[0, 1], [1, 2], [1, 3], [2, 3]])
})

it('ignores drawn zones unless the game counts by zone', () => {
	const whole = [{ h: 30, label: '', w: 40, x: 0, y: 0 }]
	expect(members(square(3), combo('a', 'b'), [tile('a', 0, 0), tile('b', 30, 20)], whole)).toEqual([])
})

it('finds a nearby copy when the first one is out of reach', () => {
	const tiles = [tile('a', 0, 0), tile('b', 20, 0), tile('b', 1, 0), tile('a', 21, 0)]
	expect(members(square(3), combo('a', 'b'), tiles)).toEqual([[0, 2], [1, 3]])
	expect(members(square(3), combo('a', 'a'), [tile('a', 0, 0)])).toEqual([])
})

it('chains a row in any order without gaps', () => {
	const abc = combo('a', 'b', 'c')
	expect(members(row, abc, [tile('a', 0, 0, 2), tile('c', 2, 0), tile('b', 3, 0, 3)])).toEqual([[0, 1, 2]])
	expect(members(row, abc, [tile('a', 0, 0), tile('b', 1, 0), tile('c', 3, 0)])).toEqual([])
	expect(members(row, combo('a', 'b'), [tile('a', 0, 0), tile('b', 0, 1)])).toEqual([])
	expect(members(row, combo('a', 'b'), [tile('a', 0, 0, 1, 2), tile('b', 1, 1)])).toEqual([[0, 1]])
	expect(members(row, combo('a', 'b'), [tile('a', 0, 0, 1, 2), tile('b', 1, 0)])).toEqual([])
	const mall: ComboRange = { align: 'top', kind: 'row', ...text }
	expect(members(mall, abc, [tile('a', 0, 0, 1, 2), tile('b', 1, 0), tile('c', 2, 0)])).toEqual([[0, 1, 2]])
	expect(members(mall, abc, [tile('a', 0, 0, 1, 2), tile('b', 1, 1), tile('c', 2, 1)])).toEqual([])
})

it('lets other pieces stand between members when the row allows gaps', () => {
	const shelf: ComboRange = { gaps: true, kind: 'row', ...text }
	const abd = combo('a', 'b', 'd')
	expect(members(shelf, abd, [tile('a', 0, 0), tile('b', 1, 0), tile('c', 2, 0), tile('d', 3, 0)])).toEqual([[0, 1, 3]])
	expect(members(shelf, abd, [tile('a', 0, 0), tile('b', 1, 0), tile('d', 2, 1)])).toEqual([])
})

it('frames only one connected run, even if every member has a neighbour', () => {
	const tiles = [0, 1, 4, 5].map(x => tile('tree', x, 0))
	const board = { grid: { h: 1, w: 6 }, tiles, zones: [] }
	for (const range of [row, touch]) {
		expect(rangeBox(range, tiles, board)).toBeUndefined()
		expect(rangeBox(range, [...tiles, tile('tree', 3, 0), tile('tree', 2, 0)], board)).toEqual({ h: 1, w: 6, x: 0, y: 0 })
	}
})

it('requires a shared edge for touching pieces', () => {
	expect(members(touch, combo('a', 'b'), [tile('a', 0, 0), tile('b', 0, 1)])).toEqual([[0, 1]])
	expect(members(touch, combo('a', 'b'), [tile('a', 0, 0), tile('b', 1, 1)])).toEqual([])
})

it('requires one zone and the matching floor', () => {
	const room = { h: 4, label: '', w: 4, x: 0, y: 0 }
	const next = { ...room, x: 4 }
	const tiles = [tile('a', 0, 0), tile('b', 3, 3)]
	const tatami = { ...combo('a', 'b'), floorKey: 'facility:tatami' }
	expect(members(zone, combo('a', 'b'), tiles)).toEqual([])
	expect(members(zone, combo('a', 'b'), tiles, [room])).toEqual([[0, 1]])
	expect(members(zone, tatami, tiles, [room])).toEqual([])
	expect(members(zone, tatami, tiles, [{ ...room, floorKey: 'facility:tatami' }])).toEqual([[0, 1]])
	expect(members(zone, combo('a', 'b'), [tile('a', 0, 0), tile('b', 4, 0)], [room, next])).toEqual([])
	expect(members(zone, combo('a', 'b'), [tile('a', 0, 0), tile('b', 3, 0, 2)], [room, next])).toEqual([])
})

it('tells how far each goal is from done', () => {
	const goals = groupGoals([combo('a', 'b', 'c')])
	const track = (...tiles: ReturnType<typeof tile>[]) => trackGoals({ tiles, zones: [] }, goals, square(3))[0]!
	expect(track(tile('a', 0, 0), tile('b', 1, 0), tile('c', 2, 0)).kind).toBe('done')
	// The nearer copy of `b` counts, and the lone `c` sets the distance.
	expect(track(tile('a', 0, 0), tile('b', 9, 9), tile('b', 1, 0), tile('c', 6, 0))).toMatchObject({ kind: 'scattered', members: [0, 2, 3], spread: 7 })
	expect(track(tile('a', 0, 0), tile('c', 8, 8))).toMatchObject({ kind: 'missing', members: [0, 1], missing: ['b'] })
	expect(track(tile('a', 0, 0))).toMatchObject({ kind: 'open', members: [0] })
	expect(track()).toMatchObject({ kind: 'open', members: [] })
	// Two copies of one piece need two pieces on the board.
	expect(trackGoals({ tiles: [tile('a', 0, 0)], zones: [] }, groupGoals([combo('a', 'a')]), square(3))[0]).toMatchObject({ kind: 'missing', missing: ['a'] })
})

it('offers the variants of one combo as a single goal', () => {
	const variant = (name: string, ...keys: string[]) => ({ ...combo(...keys), name })
	const health = groupGoals([variant('健康街（澡堂）', 'clinic', 'gym', 'bath'), variant('健康街（旅馆）', 'clinic', 'gym', 'inn')])
	expect(health).toMatchObject([{ name: '健康街', slots: [['clinic'], ['gym'], ['bath', 'inn']] }])
	expect(trackGoals({ tiles: [tile('clinic', 0, 0), tile('gym', 1, 0)], zones: [] }, health, square(3))[0]!.missing).toEqual(['bath', 'inn'])
	const pairs = [['bed', 'lamp'], ['bed', 'rug'], ['cot', 'lamp'], ['cot', 'rug']]
	expect(groupGoals(pairs.map(keys => variant('卧室', ...keys)))[0]!.slots.map(keys => keys.toSorted())).toEqual([['bed', 'cot'], ['lamp', 'rug']])
	// With a pair missing, two free choices would promise a combo that does not exist.
	expect(groupGoals(pairs.slice(1).map(keys => variant('卧室', ...keys)))[0]!.slots).toEqual([])
	expect(groupGoals([variant('卧室', 'bed', 'lamp'), { ...variant('卧室', 'bed', 'rug'), bonus: '+1' }])).toHaveLength(2)
})

const games = (await loadAllGames()).filter(hasPlanner).map(bundle => ({ layouts: bundle.layouts, props: plannerProps(bundle) }))

function gameCombo(game: string, comboId: string) {
	const { props } = games.find(({ props }) => props.id === game)!
	return { range: props.range!, target: props.combos.find(combo => combo.id === comboId)! }
}

function expandedResult(plan: PlannerPlan, combos: PlannerCombo[], range: ComboRange) {
	const game = plannerGame({
		accent: 'amber',
		combos,
		copyright: '',
		floorKeys: [],
		id: 'test',
		links: [],
		name: 'test',
		pieces: combos.flatMap(({ floorKey }) => floorKey ? [{ h: 1, key: floorKey, label: floorKey, size: '1×1', w: 1 }] : []),
		presets: [],
		range,
		ratingLabels: COMBO_RATING_LABELS,
		references: [],
	})
	return renderToStaticMarkup(createElement(Results, {
		cost: '',
		focused: 0,
		game,
		look: 'text',
		onArrange: () => undefined,
		onFocus: () => undefined,
		onHold: () => undefined,
		plan,
		states: trackGoals(plan, game.goals, range),
	}))
}

it('never loses a bamboo trio by mirroring the court or adding a bamboo in Basketball Club Story', () => {
	const { range, target } = gameCombo('basketball-club-story', 'great-c62')
	for (const [rows, count] of [['####/##../#.#./#...', 3], ['####/#.../#.##/####', 4], ['####/#.../####/####', 4]] as const) {
		const court = rows.split('/').flatMap((row, y) => [...row].flatMap((cell, x) => cell === '#' ? [tile(target.keys[0]!, x + 8, y + 11)] : []))
		for (const tiles of [court, court.toReversed(), court.map(piece => ({ ...piece, x: 19 - piece.x }))]) {
			const groups = members(range, target, tiles)
			expect(groups).toHaveLength(count)
			expect(new Set(groups.flat()).size).toBe(3 * count)
		}
	}
})

it('does not strand the fifth pair of doughnut stands in Shiny Ski Resort', () => {
	const { range, target } = gameCombo('shiny-ski-resort', 'good-facility-m229-facility-m229')
	const sites = [[5, 9], [6, 10], [4, 9], [5, 10], [2, 10], [2, 11], [5, 8], [6, 9], [2, 12], [3, 9]] as const
	const groups = members(range, target, sites.map(([x, y]) => tile(target.keys[0]!, x, y)))
	expect(groups).toHaveLength(5)
	expect(new Set(groups.flat()).size).toBe(10)
})

it('counts shared Health Street pieces once but keeps both recipe IDs locatable', () => {
	const { range, target } = gameCombo('venture-towns', 'street-1')
	const inn = gameCombo('venture-towns', 'street-1-alt').target
	const [clinic, gym, bath] = target.keys
	const board = { tiles: [tile(clinic!, 0, 0), tile(gym!, 1, 0), tile(bath!, 0, 1), tile(inn.keys[2]!, 1, 1)], zones: [] }
	for (const variants of [[target, inn], [inn, target]]) {
		const goals = groupGoals(variants)
		expect(goals[0]!.note).toBe(target.note)
		const state = trackGoals(board, goals, range)[0]!
		expect(findCombos(board, variants, range)).toHaveLength(1)
		expect(state.found).toHaveLength(1)
		const matches = [...state.found, ...state.alternatives ?? []]
		expect(matches.find(hit => hit.combo.id === target.id)?.members).toEqual([0, 1, 2])
		expect(matches.find(hit => hit.combo.id === inn.id)?.members).toEqual([0, 1, 3])
	}
	board.tiles.push(tile(clinic!, 2, 0), tile(gym!, 2, 1))
	expect(findCombos(board, [target, inn], range)).toHaveLength(2)
})

it('keeps explicitly numbered park attractions separate', () => {
	const { range, target } = gameCombo('wild-park-manager', 'spot-p60')
	const other = gameCombo('wild-park-manager', 'spot-p61').target
	const tiles = [...target.keys, other.keys[0]!].map((key, x) => tile(key, x, 0))
	const zones = [{ h: 1, label: 'park', w: 3, x: 0, y: 0 }]
	expect(groupGoals([target, other])).toHaveLength(2)
	expect(findCombos({ tiles, zones }, [target, other], range)).toHaveLength(2)
})

it('shows only notes from completed 8-Bit Farm recipes, once per note', () => {
	const { range, target } = gameCombo('8-bit-farm', 'spot-f21-f49')
	const plain = gameCombo('8-bit-farm', 'spot-f39-f92').target
	const variants = [target, plain]
	expect(groupGoals(variants)[0]!.note).toBeUndefined()
	const plan = (keys: string[]) => ({ grid: { h: 4, w: 6 }, tiles: keys.map((key, i) => tile(key, i * 2, 0)), zones: [] })
	expect(expandedResult(plan(plain.keys), variants, range)).not.toContain(target.note)
	const twice = plan([...target.keys, target.keys[0]!])
	expect(findCombos(twice, variants, range)).toHaveLength(2)
	expect(expandedResult(twice, variants.toReversed(), range).split(target.note!)).toHaveLength(2)
})

it('rejects an out-of-range last prop without permuting the rugs and cacti for each preview', () => {
	const { range, target } = gameCombo('world-cruise-story', 'theater-45')
	const [theatre, rug, , , , cactus, , juice] = target.keys
	const tiles = [tile(theatre!, 6, 6, 3, 2)]
	for (let y = 4; y <= 8; y++) {
		for (let x = 4; x <= 10; x++) {
			if (x < 6 || x > 8 || y < 6 || y > 7)
				tiles.push(tile(y === 8 ? cactus! : rug!, x, y))
		}
	}
	const preview = (x: number, y: number) => previewCombos({ grid: { h: 14, w: 15 }, tiles: [...tiles, tile(juice!, x, y, 2, 2)], zones: [] }, [target], range, tiles.length, new Set())
	expect(preview(11, 7)).toEqual([])
	expect(preview(10, 9)[0]!.members).toHaveLength(8)
})

it('keeps the theatre at the centre when another theatre is a prop', () => {
	const { range, target } = gameCombo('world-cruise-story', 'theater-48')
	const [theatre, statue, , salon] = target.keys
	const centre = tile(theatre!, 6, 6, 3, 2)
	const second = tile(theatre!, 3, 6, 3, 2)
	const props = [tile(statue!, 9, 6), tile(statue!, 9, 7)]
	const shop = tile(salon!, 9, 5, 2)
	const track = (...tiles: typeof props) => trackGoals({ tiles, zones: [] }, groupGoals([target]), range)[0]!
	expect(track(centre, ...props, shop)).toMatchObject({ kind: 'missing', members: [0, 1, 2, 3], missing: [theatre] })
	expect(track(second, centre, ...props)).toMatchObject({ kind: 'missing', members: [1, 2, 3, 0], missing: [salon] })
	expect(track(second, centre, ...props, { ...shop, x: 11 })).toMatchObject({ kind: 'scattered', members: [1, 2, 3, 4, 0] })
	expect(track(second, centre, ...props, shop).found[0]!.members).toEqual([1, 2, 3, 4, 0])
})

it('chooses the nearer plant across recipes that lack the same tub shop', () => {
	const { range, target } = gameCombo('oh-edo-towns', 'alley-7')
	const [bath, tub, forest] = target.keys
	const flower = 'facility:facility-140'
	const alternative = { ...target, keys: [bath!, tub!, flower] }
	const tiles = [tile(bath!, 1, 0), tile(forest!, 7, 0), tile(flower, 2, 0)]
	for (const variants of [[target, alternative], [alternative, target]]) {
		expect(trackGoals({ tiles, zones: [] }, groupGoals(variants), range)[0]).toMatchObject({ kind: 'missing', members: [0, 2], missing: [tub] })
	}
})

it('prefers furniture on one changeable floor over a closer copy across the room boundary', () => {
	const { range, target } = gameCombo('dream-house-days', 'room-b3-chip-221-chip-109')
	const [a, b] = target.keys
	const preset = floors['dream-house-days']!.find(room => room.id === 'room-4')!
	const tiles = [tile(a!, 4, 2), tile(b!, 2, 6), tile(b!, 6, 2)]
	const zones = [{ h: 6, label: 'L', w: 4, x: 2, y: 2 }, { h: 6, label: 'R', w: 2, x: 6, y: 2 }]
	const plan = { grid: preset, preset, tiles, zones }
	expect(trackGoals(plan, groupGoals([target]), range)[0]).toMatchObject({ kind: 'scattered', members: [0, 1] })
	expect(expandedResult(plan, [target], range)).toContain(`「L」的地面要换成${target.floorKey}`)
})

it('does not create a balcony or connect it to the interior by drawing one DX zone', () => {
	const { range, target } = gameCombo('dream-house-days', 'room-b16-chip-142-chip-105')
	const [rack, plant] = target.keys
	const rooms = floors['dream-house-days']!
	const small = rooms.find(room => room.id === 'room-4')!
	const large = rooms.find(room => room.id === 'room-16')!
	const tiles = [tile(rack!, 2, 2, 2, 2), tile(plant!, 4, 2)]
	const zones = [{ floorKey: target.floorKey!, h: 6, label: 'DX', w: 6, x: 2, y: 2 }]
	const indoor = { grid: small, preset: small, tiles, zones }
	expect(findCombos(indoor, [target], range)).toEqual([])
	expect(previewCombos(indoor, [target], range, 1, new Set())).toEqual([])
	expect(rangeBox(range, tiles, indoor)).toBeUndefined()
	const beforePaving = { ...indoor, zones: [{ ...zones[0]!, floorKey: 'facility:chip-31' }] }
	expect(expandedResult(beforePaving, [target], range)).toContain('室内和阳台分开计算')
	expect(findCombos({ preset: large, tiles, zones }, [target], range)).toHaveLength(1)
	const royal = gameCombo('dream-house-days', 'room-b56-chip-228-chip-112').target
	const mixed = {
		grid: large,
		preset: large,
		tiles: [tile(royal.keys[0]!, 2, 8), tile(royal.keys[1]!, 2, 2)],
		zones: [{ floorKey: royal.floorKey!, h: 12, label: 'DX', w: 12, x: 2, y: 2 }],
	}
	expect(trackGoals(mixed, groupGoals([royal]), range)[0]!.kind).toBe('scattered')
	expect(expandedResult(mixed, [royal], range)).not.toContain('地面要换成')
	mixed.tiles[1]!.y = 7
	expect(findCombos(mixed, [royal], range)).toHaveLength(1)
})

it('counts both benches next to one vending machine in Final Frontier Story', () => {
	const { range, target } = gameCombo('final-frontier-story', 'spot-s4')
	const [machine, bench] = target.keys
	expect(members(range, target, [tile(bench!, 0, 0), tile(machine!, 1, 0), tile(bench!, 2, 0)])).toEqual([[0, 1], [1, 2]])
})

it('pairs adjacent plum trees without reuse regardless of placement order in The Pyraplex', () => {
	const { range, target } = gameCombo('the-pyraplex', 'spot-1')
	const pairs = (...xs: number[]) => members(range, target, xs.map(x => tile(target.keys[0]!, x, 0)))
	expect(pairs(12, 13, 14, 15)).toEqual([[0, 1], [2, 3]])
	expect(pairs(13, 14, 12, 15)).toEqual([[0, 2], [1, 3]])
})

it('highlights the arcade minimizing the whole district span in Venture Towns', () => {
	const { range, target } = gameCombo('venture-towns', 'street-0')
	const [pool, arcade, bowling] = target.keys
	const tiles = [tile(pool!, 2, 0), tile(arcade!, 1, 0), tile(arcade!, 4, 0), tile(bowling!, 6, 0)]
	expect(trackGoals({ tiles, zones: [] }, groupGoals([target]), range)[0]).toMatchObject({ kind: 'scattered', members: [0, 2, 3], spread: 5 })
})

it('frames the most members even when two buildings determine the two edges independently', () => {
	const { range, target } = gameCombo('venture-towns', 'street-0')
	const [pool, arcade, bowling] = target.keys
	const tiles = [tile(pool!, 4, 2), tile(arcade!, 6, 0), tile(bowling!, 9, 5)]
	expect(rangeBox(range, tiles, { grid: { h: 8, w: 12 }, tiles, zones: [] })).toEqual({ h: 3, w: 3, x: 4, y: 0 })
})

it('opens the shipped examples through the planner with all pieces intact and a working combo where supported', () => {
	expect(games.some(({ layouts, props }) => layouts.some(layout => layout.demo) && props.combos.length)).toBe(true)
	for (const { layouts, props } of games) {
		const game = plannerGame(props)
		expect(game.references, game.id).toHaveLength(layouts.length)
		for (const [i, { demo, plan }] of game.references.entries()) {
			const source = layouts[i]!
			expect(plan.tiles, game.id).toHaveLength(source.tiles.length)
			expect(conflictsOn(game, plan).size, game.id).toBe(0)
			for (const [j, tile] of source.tiles.entries()) {
				if (!tile.ref && tile.label) {
					const { key } = plan.tiles[j]!
					expect(piecesOn(game, plan).get(key)?.label, game.id).toBe(tile.label)
					expect(readTarget(game, `#piece=${key}`)).toBeUndefined()
				}
			}
			if (demo && game.range)
				expect(goalStates(game, plan).some((state, n) => state.kind === 'done' && !isHarmful(game.goals[n]!)), game.id).toBe(true)
		}
	}
})
