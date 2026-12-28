import type { ComboRange } from '@kairopedia/schema'

import type { PlannerCombo } from '@/lib/layout-combos'

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { expect, it } from 'vitest'

import { findCombos, groupGoals, previewCombos, rangeBox, trackGoals } from '@/lib/layout-combos'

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
	for (const recipes of [variants, variants.toReversed()]) {
		const found = findCombos({ tiles, zones: [] }, recipes, square(3))
		expect(found.map(group => group.members.toSorted()).toSorted()).toEqual([[0, 1, 2], [3, 4, 5]])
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

const root = path.join(import.meta.dirname, '../../../packages/data/games')
const read = (...parts: string[]) => JSON.parse(readFileSync(path.join(root, ...parts), 'utf8'))
const id = (ref: { id: string, type: string }) => `${ref.type}:${ref.id}`

function gameCombo(game: string, comboId: string) {
	const { items, rating } = read(game, 'combos.json').combos.find((item: { id: string }) => item.id === comboId)
	const target: PlannerCombo = { id: comboId, keys: items.map(id), rating }
	return { range: read(game, 'game.json').comboRange as ComboRange, target }
}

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

it('ships examples that complete a combo', () => {
	const games = readdirSync(root).filter(game => existsSync(path.join(root, game, 'layouts/demo.json')) && read(game, 'game.json').comboRange)
	expect(games.length).toBeGreaterThan(0)
	expect(games.filter((game) => {
		const { comboRange } = read(game, 'game.json')
		const { tiles, zones = [] } = read(game, 'layouts/demo.json')
		const combos = read(game, 'combos.json').combos.filter((item: { id: string, rating: string }) => !comboRange.skip?.includes(item.id) && !['bad', 'poor'].includes(item.rating)).map(({ floor, items, rating }: any) => ({ ...(floor && { floorKey: id(floor) }), keys: items.map(id), rating }))
		const board = {
			tiles: tiles.flatMap(({ ref, ...rect }: any) => ref ? [{ ...rect, key: id(ref) }] : []),
			zones: zones.map(({ floor, ...rect }: any) => ({ ...rect, ...(floor && { floorKey: id(floor) }) })),
		}
		return findCombos(board, combos, comboRange).length === 0
	})).toEqual([])
})
