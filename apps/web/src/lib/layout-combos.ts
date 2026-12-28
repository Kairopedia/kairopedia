import type { ComboRange, ComboRating } from '@kairopedia/schema'
import type { Rect } from '@kairopedia/schema/grid'

import type { Board, Tile } from '@/lib/layout-plan'

import { overlaps } from '@kairopedia/schema/grid'

/** A combo whose members can all be placed. */
export interface PlannerCombo {
	bonus?: string
	/** The floor its zone must have, such as tatami. */
	floorKey?: string
	id: string
	keys: string[]
	name?: string
	/** A condition or a tip beyond the range, such as the floor of the mall it does best on. */
	note?: string
	/** A shelf recipe accepts any distinct product per slot. `keys` lists all eligible products for filtering. */
	productSlots?: string[][]
	rating: ComboRating
}

export interface FoundCombo {
	combo: PlannerCombo
	/** Indexes into the board's tiles. */
	members: number[]
}

/** Combos the game treats as one, such as 健康街 with either 澡堂 or 旅馆. */
export interface Goal {
	bonus?: string
	floorKey?: string
	name?: string
	note?: string
	rating: ComboRating
	/** What fits each slot. A slot with several keys takes any one of them. Empty when the variants share no pattern. */
	slots: string[][]
	variants: PlannerCombo[]
}

export interface GoalState {
	found: FoundCombo[]
	/** `scattered` has every member but out of range. `missing` lacks one. `open` lacks more. */
	kind: 'done' | 'missing' | 'open' | 'scattered'
	/** The placed members of the closest attempt, when nothing is complete. */
	members: number[]
	/** For `missing`: facilities any one of which fills the last slot. */
	missing: string[]
	/** For `scattered`: the side of the smallest square that reaches every member. */
	spread?: number
}

type Geometry = Exclude<ComboRange, { kind: 'zone' }>

export function contains(zone: Rect, tile: Rect) {
	return tile.x >= zone.x && tile.y >= zone.y && tile.x + tile.w <= zone.x + zone.w && tile.y + tile.h <= zone.y + zone.h
}

/** Some floor plans number storeys upwards from row zero. */
function inRow(a: Rect, b: Rect, { align, gaps }: Extract<Geometry, { kind: 'row' }>) {
	const level = align === 'top' ? a.y === b.y : a.y + a.h === b.y + b.h
	return level && (gaps || a.x + a.w === b.x || b.x + b.w === a.x)
}

function shareEdge(a: Rect, b: Rect) {
	const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
	const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
	return (x === 0 && y > 0) || (y === 0 && x > 0)
}

/** The side of the smallest square that reaches every piece. Touching part of a large piece is enough. */
function reach(rects: Rect[]) {
	const span = (start: (rect: Rect) => number, size: (rect: Rect) => number) =>
		Math.max(...rects.map(start)) - Math.min(...rects.map(rect => start(rect) + size(rect) - 1)) + 1
	return Math.max(1, span(rect => rect.x, rect => rect.w), span(rect => rect.y, rect => rect.h))
}

/** Whether a square of `side` cells reaches both pieces. */
function near(a: Rect, b: Rect, side: number) {
	return Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h) <= side - 2
}

/** How far a square reaches from a large building that stands in for its middle cell. */
const stretched = (side: number) => (side + 1) / 2

/** Whether a piece belongs with the ones already counted. Any building on the board may be the one a square stretches around. */
export function joins(range: Geometry, rects: Rect[], next: Rect, tiles: Rect[]) {
	switch (range.kind) {
		case 'row': return rects.some(rect => inRow(rect, next, range))
		case 'square': {
			const all = [...rects, next]
			const around = (middle: Rect, side: number) => all.every(rect => near(middle, rect, side))
			if (range.hub) {
				return range.hub === 'first' ? around(all[0]!, range.side) : all.some(hub => around(hub, range.side))
			}
			const stretches = (tile: Rect) => tile.w * tile.h > 1 && around(tile, stretched(range.side))
			return reach(all) <= range.side || (!!range.stretch && (stretches(next) || tiles.some(stretches)))
		}
		case 'touch': return rects.some(rect => shareEdge(rect, next))
	}
}

/** Every cell that shares a square of `side` cells with a piece. */
export function ringOf({ h, w, x, y }: Rect, side: number, grid: Board['grid']): Rect {
	const left = Math.max(0, x - side + 1)
	const top = Math.max(0, y - side + 1)
	return { h: Math.min(grid.h, y + h + side - 1) - top, w: Math.min(grid.w, x + w + side - 1) - left, x: left, y: top }
}

/** Each shelf recipe uses either categories or subcategories, so slots are identical or disjoint. */
export function pickProducts(slots: string[][], stock: string[]) {
	const placed: string[] = []
	const missing: string[][] = []
	for (const slot of slots) {
		const product = stock.find(key => slot.includes(key) && !placed.includes(key))
		if (product) {
			placed.push(product)
		}
		else {
			missing.push(slot)
		}
	}
	return { missing, placed }
}

/** A piece can only compete for membership within its connected component. */
function components(indices: number[], adjacent: (a: number, b: number) => boolean) {
	const pending = new Set(indices)
	const parts: number[][] = []
	for (const first of pending) {
		pending.delete(first)
		const part = [first]
		for (const a of part) {
			for (const b of pending) {
				if (adjacent(a, b)) {
					pending.delete(b)
					part.push(b)
				}
			}
		}
		parts.push(part)
	}
	return parts
}

/** Lists the combos the board completes. By default a piece counts only once per combo. */
export function findCombos({ tiles, zones }: Pick<Board, 'tiles' | 'zones'>, combos: PlannerCombo[], range: ComboRange, conflicts?: ReadonlySet<Tile>): FoundCombo[] {
	const indices = [...tiles.keys()].filter(i => !conflicts?.has(tiles[i]!))
	const centers = conflicts?.size ? indices.map(i => tiles[i]!) : tiles
	// Equal layouts must make the same choices even after a different placement history.
	indices.sort((a, b) => tiles[a]!.x - tiles[b]!.x || tiles[a]!.y - tiles[b]!.y)
	const byKey = Map.groupBy(indices, index => tiles[index]!.key)
	const rows = combos.some(combo => combo.productSlots) ? [...Map.groupBy(indices, i => tiles[i]!.y).values()] : []

	const fits = (combo: PlannerCombo, members: number[], index: number) => {
		const tile = tiles[index]!
		const rects = members.map(member => tiles[member]!)
		return range.kind === 'zone'
			? zones.some(zone => (!combo.floorKey || zone.floorKey === combo.floorKey) && [...rects, tile].every(rect => contains(zone, rect)))
			: joins(range, rects, tile, centers)
	}

	return [...Map.groupBy(combos, combo => combo.id).values()].flatMap((variants) => {
		if (variants[0]!.productSlots) {
			return variants.flatMap(combo => rows.flatMap((row) => {
				const productSlots = combo.productSlots!
				const { missing, placed } = pickProducts(productSlots, row.map(i => tiles[i]!.key))
				const members = placed.map(key => row.find(i => tiles[i]!.key === key)!)
				return missing.length ? [] : [{ combo: { ...combo, keys: placed }, members }]
			}))
		}
		if (range.kind === 'square' && range.pairs && variants[0]!.keys.length === 2) {
			const used = new Set<number>()
			return variants.flatMap((combo) => {
				const [a, b] = combo.keys
				return (byKey.get(a!) ?? []).flatMap(i => (byKey.get(b!) ?? []).flatMap((j) => {
					// Overlapping alternatives can also produce the same pair in reverse order.
					const pair = Math.min(i, j) * tiles.length + Math.max(i, j)
					if (i === j || used.has(pair) || !near(tiles[i]!, tiles[j]!, range.side)) {
						return []
					}
					used.add(pair)
					return [{ combo, members: [i, j] }]
				}))
			})
		}
		const possible = variants.filter(combo => combo.keys.every(key => byKey.has(key)))
		if (!possible.length)
			return []
		const keys = new Set(possible.flatMap(combo => combo.keys))
		const candidates = indices.filter(index => keys.has(tiles[index]!.key))
		const size = possible[0]!.keys.length
		const recipes = Map.groupBy(possible, combo => combo.keys[0]!)
		const parts = range.kind === 'zone' || candidates.length < size * 2
			? [candidates]
			: components(candidates, (a, b) => joins(range, [tiles[a]!], tiles[b]!, centers))
		return parts.flatMap((part) => {
			if (part.length < size)
				return []
			const used = new Set<number>()
			const local = Map.groupBy(part, index => tiles[index]!.key)
			// A chain can grow in any order. With a fixed hub every slot must reach the first piece directly.
			function* grow(combo: PlannerCombo, members: number[], rest: string[]): Generator<FoundCombo> {
				if (rest.length === 0) {
					yield { combo, members }
					return
				}
				const choices = range.kind === 'square' && range.hub === 'first' ? rest.slice(0, 1) : new Set(rest)
				for (const key of choices) {
					for (const index of local.get(key) ?? []) {
						if (used.has(index) || members.includes(index) || !fits(combo, members, index)) {
							continue
						}
						yield* grow(combo, [...members, index], rest.toSpliced(rest.indexOf(key), 1))
					}
				}
			}
			const anchors = part.filter(i => recipes.has(tiles[i]!.key))
			function* choices(index: number) {
				for (const combo of recipes.get(tiles[index]!.key)!)
					yield* grow(combo, [index], combo.keys.slice(1))
			}
			const limit = Math.min(Math.floor(part.length / size), ...possible[0]!.keys.map((key) => {
				const required = Math.min(...possible.map(combo => combo.keys.filter(k => k === key).length))
				return required ? Math.floor((local.get(key)?.length ?? 0) / required) : Infinity
			}))
			if (!limit)
				return []
			const groups: FoundCombo[] = []
			for (const index of anchors) {
				if (used.has(index))
					continue
				const first = choices(index).next()
				if (!first.done) {
					groups.push(first.value)
					first.value.members.forEach(member => used.add(member))
				}
			}
			// Revisit contested members only when the greedy pass fell short. Bound work on dense maps.
			let best = groups.slice()
			if (groups.length && groups.length < limit && range.kind !== 'zone') {
				used.clear()
				groups.length = 0
				let budget = 512
				const search = (start: number) => {
					if (groups.length > best.length)
						best = groups.slice()
					for (let i = start; i < anchors.length && groups.length + anchors.length - i > best.length; i++) {
						if (best.length === limit || --budget < 0)
							return
						const index = anchors[i]!
						if (used.has(index))
							continue
						for (const group of choices(index)) {
							const { members } = group
							members.forEach(member => used.add(member))
							groups.push(group)
							search(i + 1)
							groups.pop()
							members.forEach(member => used.delete(member))
							if (best.length === limit || budget < 0)
								return
						}
					}
				}
				search(0)
			}
			return best
		})
	})
}

/** A new centre can complete a group without occupying a recipe slot. */
export function previewCombos(board: Board, combos: PlannerCombo[], range: ComboRange, self: number, conflicts: ReadonlySet<Tile>) {
	const tile = board.tiles[self]!
	const other = range.kind === 'square' && range.stretch && tile.w * tile.h > 1
		? board.tiles.filter(t => t !== tile && !conflicts.has(t))
		: undefined
	return findCombos(board, combos, range, conflicts).filter(({ members }) => members.includes(self)
		|| (other && range.kind === 'square' && !joins(range, members.slice(1).map(i => board.tiles[i]!), board.tiles[members[0]!]!, other)))
}

export function without(keys: string[], taken: string[]) {
	return taken.reduce((rest, key) => rest.includes(key) ? rest.toSpliced(rest.indexOf(key), 1) : rest, keys)
}

function slotsOf(variants: PlannerCombo[]): string[][] {
	if (variants[0]!.productSlots) {
		return variants[0]!.productSlots.map((_, i) => variants.flatMap(variant => variant.productSlots![i]!))
	}
	const shared = variants.reduce((keys, other) => without(keys, without(keys, other.keys)), variants[0]!.keys)
	const open = variants.map(({ keys }) => without(keys, shared))
	const slots = shared.map(key => [key])
	if (open.every(rest => rest.length === 0)) {
		return slots
	}
	if (open.every(rest => rest.length === 1)) {
		return [...slots, [...new Set(open.flat())]]
	}
	// Two open slots form a pattern only when every left choice goes with every right one.
	const [a = '', b = ''] = open[0]!
	const partners = (key: string) => [...new Set(open.flatMap(pair => pair.length === 2 && pair.includes(key) ? without(pair, [key]) : []))]
	const left = partners(b)
	const right = partners(a)
	const crossed = open.length === left.length * right.length
		&& open.every(([x = '', y = '']) => (left.includes(x) && right.includes(y)) || (left.includes(y) && right.includes(x)))
	return crossed ? [...slots, left, right] : []
}

/** Merges the variants of one combo. The data names them alike, or sets them apart in trailing brackets. */
export function groupGoals(combos: PlannerCombo[]): Goal[] {
	const plain = (name = '') => name.replace(/（[^（）]*）$/, '')
	const groups = Map.groupBy(combos, (combo, index) =>
		combo.name ? JSON.stringify([plain(combo.name), combo.rating, combo.bonus, combo.floorKey]) : index)
	return [...groups.values()].map((variants) => {
		const { bonus, floorKey, name, note, rating } = variants[0]!
		return {
			...(bonus && { bonus }),
			...(floorKey && { floorKey }),
			...(name && { name: variants.length > 1 ? plain(name) : name }),
			...(note && { note }),
			rating,
			slots: slotsOf(variants),
			variants,
		}
	})
}

/** The copies of each piece that stand closest together. */
function cluster(tiles: Rect[], byKey: Map<string, number[]>, keys: string[]) {
	// Try scarce pieces first, keeping the result in recipe order.
	const slots = keys.map((key, i) => ({ copies: byKey.get(key)!, i, previous: keys.slice(0, i).lastIndexOf(key) }))
		.sort((a, b) => a.copies.length - b.copies.length)
	const members: number[] = []
	// A square must at least touch the bounding box of each remaining slot.
	const rects = slots.map(({ copies }) => {
		const pieces = copies.map(index => tiles[index]!)
		const x = Math.min(...pieces.map(tile => tile.x))
		const y = Math.min(...pieces.map(tile => tile.y))
		return { h: Math.max(...pieces.map(tile => tile.y + tile.h)) - y, w: Math.max(...pieces.map(tile => tile.x + tile.w)) - x, x, y }
	})
	let best = { members: [] as number[], spread: Infinity }
	const search = (depth: number) => {
		const spread = reach(rects)
		if (spread >= best.spread)
			return
		if (depth === slots.length) {
			best = { members: [...members], spread }
			return
		}
		const { copies, i, previous } = slots[depth]!
		const bounds = rects[depth]!
		for (const index of copies) {
			// Equal slots need distinct copies, not every permutation of them.
			if (previous >= 0 && index <= members[previous]!) {
				continue
			}
			members[i] = index
			rects[depth] = tiles[index]!
			search(depth + 1)
			rects[depth] = bounds
			if (best.spread <= spread) {
				return
			}
		}
	}
	search(0)
	return best
}

/** Where each goal stands on this board. */
export function trackGoals(board: Pick<Board, 'tiles' | 'zones'>, goals: Goal[], range: ComboRange, conflicts?: ReadonlySet<Tile>): GoalState[] {
	const byKey = Map.groupBy([...board.tiles.keys()].filter(i => !conflicts?.has(board.tiles[i]!)), index => board.tiles[index]!.key)
	return goals.map(({ variants }) => {
		const found = findCombos(board, variants, range, conflicts)
		if (found.length > 0) {
			return { found, kind: 'done', members: [], missing: [] }
		}
		const attempts = variants.map(({ keys, productSlots }) => {
			if (productSlots) {
				const { missing, placed } = pickProducts(productSlots, [...byKey.keys()])
				return { missing: missing.map(slot => slot.filter(key => !byKey.has(key))), placed }
			}
			const missing = keys.filter((key, i) => keys.slice(0, i).filter(other => other === key).length >= (byKey.get(key)?.length ?? 0))
			return { missing: missing.map(key => [key]), placed: without(keys, missing) }
		})
		const fewest = Math.min(...attempts.map(({ missing }) => missing.length))
		const closest = attempts.filter(({ missing, placed }) => missing.length === fewest && placed.length > 0)
		if (closest.length === 0 || fewest > 1) {
			return { found, kind: 'open', members: closest[0] ? cluster(board.tiles, byKey, closest[0].placed).members : [], missing: [] }
		}
		if (fewest === 1) {
			const choices = closest.flatMap(({ missing }) => missing[0]!)
			return { found, kind: 'missing', members: cluster(board.tiles, byKey, closest[0]!.placed).members, missing: [...new Set(choices)] }
		}
		const [nearest] = closest.map(({ placed }) => cluster(board.tiles, byKey, placed)).toSorted((a, b) => a.spread - b.spread)
		return { found, kind: 'scattered', members: nearest!.members, missing: [], spread: nearest!.spread }
	})
}

/** The square or the ring that reaches the most members, or the row, group or zone that holds a complete combo. */
export function rangeBox(range: ComboRange, rects: Rect[], { grid, tiles, zones }: Pick<Board, 'grid' | 'tiles' | 'zones'>, conflicts?: ReadonlySet<Tile>): Rect | undefined {
	if (rects.length === 0) {
		return undefined
	}
	const x = Math.min(...rects.map(rect => rect.x))
	const y = Math.min(...rects.map(rect => rect.y))
	const w = Math.max(...rects.map(rect => rect.x + rect.w)) - x
	const h = Math.max(...rects.map(rect => rect.y + rect.h)) - y
	if (range.kind === 'zone') {
		return zones.find(zone => rects.every(rect => contains(zone, rect)))
	}
	if (range.kind !== 'square') {
		return rects.length > 1 && components([...rects.keys()], (a, b) => joins(range, [rects[a]!], rects[b]!, tiles)).length === 1 ? { h, w, x, y } : undefined
	}
	const side = { h: Math.min(range.side, grid.h), w: Math.min(range.side, grid.w) }
	const center = (start: number, size: number, span: number, limit: number) => Math.max(0, Math.min(limit - span, Math.round(start + (size - span) / 2)))
	// Centered between the near edges of the members, because large ones may stick out of the square on one side only.
	const between = (starts: number[], ends: number[], span: number, limit: number) => {
		const [last, first] = [Math.max(...starts), Math.min(...ends)]
		return center(Math.min(last, first), Math.abs(last - first) + 1, span, limit)
	}
	if (range.hub === 'first') {
		return ringOf(rects[0]!, range.side, grid)
	}
	const boxes = range.hub
		? rects.map(rect => ringOf(rect, range.side, grid))
		: [
				{
					...side,
					x: between(rects.map(rect => rect.x), rects.map(rect => rect.x + rect.w - 1), side.w, grid.w),
					y: between(rects.map(rect => rect.y), rects.map(rect => rect.y + rect.h - 1), side.h, grid.h),
				},
				...rects.map(rect => ({ ...side, x: center(rect.x, side.w, side.w, grid.w), y: center(rect.y, side.h, side.h, grid.h) })),
				...range.stretch ? tiles.filter(tile => tile.w * tile.h > 1 && !conflicts?.has(tile)).map(tile => ringOf(tile, stretched(range.side), grid)) : [],
			]
	const reached = (box: Rect) => rects.filter(rect => overlaps(rect, box)).length
	return boxes.reduce((a, b) => reached(b) > reached(a) ? b : a)
}
