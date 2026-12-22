import type { ComboRange } from '@kairopedia/schema'

import type { PlannerCombo } from '@/lib/layout-combos'

import { expect, it } from 'vitest'

import { findCombos } from '@/lib/layout-combos'

const text = { source: 'test', text: 'test' }
const square = (side: number): ComboRange => ({ kind: 'square', side, ...text })
const row: ComboRange = { kind: 'row', ...text }
const touch: ComboRange = { kind: 'touch', ...text }
const zone: ComboRange = { kind: 'zone', ...text }

const combo = (...keys: string[]): PlannerCombo => ({ keys, name: keys.join('+'), rating: 'good' })
const tile = (key: string, x: number, y: number, w = 1, h = 1) => ({ h, key, w, x, y })

function members(range: ComboRange, target: PlannerCombo, tiles: ReturnType<typeof tile>[], zones: Parameters<typeof findCombos>[0]['zones'] = []) {
	return findCombos({ tiles, zones }, [target], range).map(found => found.members.toSorted())
}

it('completes a district only when one square reaches all three buildings', () => {
	const abc = combo('a', 'b', 'c')
	expect(members(square(3), abc, [tile('a', 0, 0), tile('b', 2, 1), tile('c', 1, 2)])).toEqual([[0, 1, 2]])
	expect(members(square(3), abc, [tile('a', 0, 0), tile('b', 1, 1), tile('c', 3, 0)])).toEqual([])
	expect(members(square(4), abc, [tile('a', 0, 0), tile('b', 1, 1), tile('c', 3, 0)])).toEqual([[0, 1, 2]])
	// Only the near column of each 2×2 building lies inside the square.
	expect(members(square(3), combo('a', 'b'), [tile('a', 0, 0, 2, 2), tile('b', 3, 0, 2, 2)])).toEqual([[0, 1]])
	expect(members(square(3), combo('a', 'b'), [tile('a', 0, 0, 2, 2), tile('b', 4, 0, 2, 2)])).toEqual([])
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
})

it('lets other pieces stand between members when the row allows gaps', () => {
	const shelf: ComboRange = { gaps: true, kind: 'row', ...text }
	const abd = combo('a', 'b', 'd')
	expect(members(shelf, abd, [tile('a', 0, 0), tile('b', 1, 0), tile('c', 2, 0), tile('d', 3, 0)])).toEqual([[0, 1, 3]])
	expect(members(shelf, abd, [tile('a', 0, 0), tile('b', 1, 0), tile('d', 2, 1)])).toEqual([])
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
