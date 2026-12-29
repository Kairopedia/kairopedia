import type { ComboRange, ComboRating } from '@kairopedia/schema'
import type { Rect } from '@kairopedia/schema/grid'

import type { Board, Tile } from '@/lib/layout-plan'

import { onZoneFloor, overlaps } from '@kairopedia/schema/grid'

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
	/** Other recipes present on the board, for links to a specific ID. They share members with `found`. */
	alternatives?: FoundCombo[]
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

type ComboBoard = Pick<Board, 'preset' | 'tiles' | 'zones'>
type Geometry = Exclude<ComboRange, { kind: 'zone' }>

export function contains(zone: Rect, tile: Rect) {
	return tile.x >= zone.x && tile.y >= zone.y && tile.x + tile.w <= zone.x + zone.w && tile.y + tile.h <= zone.y + zone.h
}

/** For a hint, try the proposed floor before recommending a change to it. */
function sharedZone({ preset, zones }: ComboBoard, rects: Rect[], floorKey?: string) {
	return zones.find(zone => rects.every(rect => contains(zone, rect))
		&& onZoneFloor(preset, floorKey ? { ...zone, floorKey } : zone, rects))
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

// A parenthesized alternative can share a goal; an explicitly numbered entry is its own goal.
const plain = (name: string) => name.replace(/（(?!编号\d+）$)[^（）]*）$/, '')

/** All expansions of an ID count together, as do the different IDs the player sees as one goal. */
function variantsOf(combos: PlannerCombo[]) {
	const names = new Map(combos.map(({ id, name }) => [id, name && plain(name)]))
	return Map.groupBy(combos, ({ bonus, floorKey, id, rating }) => {
		const name = names.get(id)
		return name ? JSON.stringify([name, rating, bonus, floorKey]) : id
	}).values()
}

function enough(keys: string[], copies: Map<string, number[]>) {
	return keys.every((key, i) => (copies.get(key)?.length ?? 0) > keys.slice(0, i).filter(other => other === key).length)
}

/** Lists the combos the board completes. By default a piece counts only once per goal. */
export function findCombos(board: ComboBoard, combos: PlannerCombo[], range: ComboRange, conflicts?: ReadonlySet<Tile>): FoundCombo[] {
	const { tiles } = board
	const indices = [...tiles.keys()].filter(i => !conflicts?.has(tiles[i]!))
	const centers = conflicts?.size ? indices.map(i => tiles[i]!) : tiles
	// Equal layouts must make the same choices even after a different placement history.
	indices.sort((a, b) => tiles[a]!.x - tiles[b]!.x || tiles[a]!.y - tiles[b]!.y)
	const byKey = Map.groupBy(indices, index => tiles[index]!.key)
	const rows = combos.some(combo => combo.productSlots) ? [...Map.groupBy(indices, i => tiles[i]!.y).values()] : []

	const fits = (combo: PlannerCombo, members: number[], index: number) => {
		const tile = tiles[index]!
		const rects = members.map(member => tiles[member]!)
		if (range.kind !== 'zone')
			return joins(range, rects, tile, centers)
		const zone = sharedZone(board, [...rects, tile])
		return !!zone && (!combo.floorKey || zone.floorKey === combo.floorKey)
	}

	return [...variantsOf(combos)].flatMap((variants) => {
		if (variants[0]!.productSlots) {
			return rows.flatMap((row) => {
				const stock = row.map(i => tiles[i]!.key)
				// Temperature alternatives compete for the same one credit per row.
				for (const combo of variants) {
					const { missing, placed } = pickProducts(combo.productSlots!, stock)
					if (!missing.length)
						return [{ combo: { ...combo, keys: placed }, members: placed.map(key => row[stock.indexOf(key)]!) }]
				}
				return []
			})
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
		const possible = variants.filter(combo => enough(combo.keys, byKey))
		if (!possible.length)
			return []
		const keys = new Set(possible.flatMap(combo => combo.keys))
		const candidates = indices.filter(index => keys.has(tiles[index]!.key))
		const size = possible[0]!.keys.length
		const recipes = Map.groupBy(possible, combo => combo.keys[0]!)
		const hub = range.kind === 'square' && range.hub === 'first' ? range : undefined
		const chain = range.kind === 'touch' || range.kind === 'row' || (range.kind === 'square' && range.hub === true)
		const parts = range.kind === 'zone'
			? board.zones.map(zone => candidates.filter(i => contains(zone, tiles[i]!)))
			: candidates.length < size * 2
				? [candidates]
				: components(candidates, (a, b) => joins(range, [tiles[a]!], tiles[b]!, centers))
		return parts.flatMap((part) => {
			if (part.length < size)
				return []
			const used = new Set<number>()
			const local = Map.groupBy(part, index => tiles[index]!.key)
			// A chain may need to add a bridge first. Other recipes can be checked in slot order.
			function* grow(combo: PlannerCombo, members: number[], rest: string[], copies: Map<string, number[]>): Generator<FoundCombo> {
				if (rest.length === 0) {
					yield { combo, members }
					return
				}
				const choices = chain ? new Set(rest) : rest.slice(0, 1)
				for (const key of choices) {
					const options = copies.get(key) ?? []
					// Repeated props are interchangeable, but the hub isn't a prop even if it has the same key.
					const previous = chain ? undefined : members.findLast((member, i) => (!hub || i > 0) && tiles[member]!.key === key)
					for (let i = previous === undefined ? 0 : options.indexOf(previous) + 1; i < options.length; i++) {
						const index = options[i]!
						if (used.has(index) || members.includes(index) || (!hub && !fits(combo, members, index))) {
							continue
						}
						yield* grow(combo, [...members, index], rest.toSpliced(rest.indexOf(key), 1), copies)
					}
				}
			}
			const anchors = part.filter(i => recipes.has(tiles[i]!.key))
			function* choices(index: number) {
				// Reject a theatre missing any nearby prop before enumerating combinations of the others.
				const copies = hub
					? Map.groupBy(part.filter(i => i !== index && !used.has(i) && near(tiles[index]!, tiles[i]!, hub.side)), i => tiles[i]!.key)
					: local
				for (const combo of recipes.get(tiles[index]!.key)!) {
					const rest = combo.keys.slice(1)
					if (!hub || enough(rest, copies))
						yield* grow(combo, [index], rest, copies)
				}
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
			if (!groups.length || groups.length === limit)
				return groups
			let best = groups.slice()
			used.clear()
			groups.length = 0
			if (part.length <= 20) {
				// The same members can be reached through different anchors, slot orders or recipes.
				// Keep a single witness per set, bucketed by its last member in this component.
				const bits = new Map(part.map((index, i) => [index, 1 << i]))
				const byLast = part.map(() => new Map<number, FoundCombo>())
				for (const index of anchors) {
					for (const group of choices(index)) {
						const mask = group.members.reduce((mask, i) => mask | bits.get(i)!, 0)
						const bucket = byLast[31 - Math.clz32(mask)]!
						if (!bucket.has(mask))
							bucket.set(mask, group)
					}
				}
				// Either use the last free member once, or leave it out. The same free set cannot
				// improve on an earlier visit that had already completed at least as many groups.
				const seen = new Map<number, number>()
				const pack = (free: number, count: number) => {
					if (groups.length > best.length)
						best = groups.slice()
					if (groups.length + Math.floor(count / size) <= best.length || (seen.get(free) ?? -1) >= groups.length)
						return
					seen.set(free, groups.length)
					const last = 31 - Math.clz32(free)
					for (const [mask, group] of byLast[last]!) {
						if ((mask & free) !== mask)
							continue
						groups.push(group)
						pack(free ^ mask, count - size)
						groups.pop()
						if (best.length === limit)
							return
					}
					pack(free ^ (1 << last), count - 1)
				}
				pack((1 << part.length) - 1, part.length)
				return best
			}
			// On large, dense components, keep the search lazy and bounded.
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
	return [...variantsOf(combos)].map((variants) => {
		const { bonus, floorKey, name, note, rating } = variants[0]!
		return {
			...(bonus && { bonus }),
			...(floorKey && { floorKey }),
			...(name && { name: variants.length > 1 ? plain(name) : name }),
			...(note && variants.every(variant => variant.note === note) && { note }),
			rating,
			slots: slotsOf(variants),
			variants,
		}
	})
}

/** The copies of each piece that come closest to satisfying this recipe. */
function cluster(board: ComboBoard, range: ComboRange, byKey: Map<string, number[]>, combo: PlannerCombo, keys: string[]) {
	const { tiles } = board
	const hub = range.kind === 'square' && range.hub === 'first' && keys[0] === combo.keys[0] ? range : undefined
	// Try the hub and then scarce pieces first, keeping the result in recipe order.
	const slots = keys.map((key, i) => {
		const stock = combo.productSlots?.find(slot => slot.includes(key))
		const copies = stock ? stock.flatMap(product => byKey.get(product) ?? []) : byKey.get(key)!
		const previous = keys.slice(0, i).lastIndexOf(key)
		return { copies, i, previous: hub && previous === 0 ? -1 : previous }
	}).sort((a, b) => (hub ? Number(b.i === 0) - Number(a.i === 0) : 0) || a.copies.length - b.copies.length)
	const members: number[] = []
	// A square must at least touch the bounding box of each remaining slot.
	const rects = slots.map(({ copies }) => {
		const pieces = copies.map(index => tiles[index]!)
		const x = Math.min(...pieces.map(tile => tile.x))
		const y = Math.min(...pieces.map(tile => tile.y))
		return { h: Math.max(...pieces.map(tile => tile.y + tile.h)) - y, w: Math.max(...pieces.map(tile => tile.x + tile.w)) - x, x, y }
	})
	// These penalties and the lower bound on spread can only increase as we fill the slots.
	const penalty = (depth: number) => {
		if (!depth)
			return 0
		if (hub && depth === 1) {
			// Once the hub is fixed, a shortage of nearby copies is unavoidable even when the
			// slot that needs them comes last. Don't enumerate all the other props to discover it.
			let short = 0
			for (const [key, props] of Map.groupBy(keys.slice(1), key => key)) {
				const nearby = byKey.get(key)!.filter(i => i !== members[0] && near(rects[0]!, tiles[i]!, hub.side))
				short += Math.max(0, props.length - nearby.length)
			}
			return short
		}
		if (hub)
			return rects.slice(1, depth).filter(rect => !near(rects[0]!, rect, hub.side)).length
		if (range.kind === 'zone')
			return sharedZone(board, rects.slice(0, depth), combo.floorKey) ? 0 : 1
		if (range.kind === 'row' && range.gaps)
			return new Set(rects.slice(0, depth).map(rect => range.align === 'top' ? rect.y : rect.y + rect.h)).size - 1
		return 0
	}
	let best = { members: [] as number[], misses: Infinity, spread: Infinity }
	const search = (depth: number, minimum: number) => {
		const misses = Math.max(minimum, penalty(depth))
		const spread = reach(rects)
		const noBetter = () => misses > best.misses || (misses === best.misses && spread >= best.spread)
		if (noBetter())
			return
		if (depth === slots.length) {
			best = { members: [...members], misses, spread }
			return
		}
		const { copies, i, previous } = slots[depth]!
		const bounds = rects[depth]!
		for (const index of copies) {
			// Equal slots need distinct copies, not every permutation of them.
			if ((previous >= 0 && index <= members[previous]!) || (hub && depth > 0 && index === members[0])) {
				continue
			}
			if (combo.productSlots && slots.slice(0, depth).some(slot => tiles[members[slot.i]!]!.key === tiles[index]!.key))
				continue
			members[i] = index
			rects[depth] = tiles[index]!
			search(depth + 1, misses)
			rects[depth] = bounds
			if (noBetter()) {
				return
			}
		}
	}
	search(0, 0)
	return best
}

/** Where each goal stands on this board. */
export function trackGoals(board: ComboBoard, goals: Goal[], range: ComboRange, conflicts?: ReadonlySet<Tile>): GoalState[] {
	const byKey = Map.groupBy([...board.tiles.keys()].filter(i => !conflicts?.has(board.tiles[i]!)), index => board.tiles[index]!.key)
	return goals.map(({ variants }) => {
		const found = findCombos(board, variants, range, conflicts)
		if (found.length > 0) {
			const counted = new Set(found.map(({ combo }) => combo.id))
			const uncounted = variants.filter(combo => !counted.has(combo.id) && (combo.productSlots || enough(combo.keys, byKey)))
			const alternatives = [...Map.groupBy(uncounted, combo => combo.id).values()]
				.flatMap(recipes => findCombos(board, recipes, range, conflicts).slice(0, 1))
			return { ...(alternatives.length && { alternatives }), found, kind: 'done', members: [], missing: [] }
		}
		const attempts = variants.map((combo) => {
			if (combo.productSlots) {
				const { missing, placed } = pickProducts(combo.productSlots, [...byKey.keys()])
				return { combo, missing: missing.map(slot => slot.filter(key => !byKey.has(key))), placed }
			}
			// Fill the first occurrence first: a missing second theatre must not remove the centre.
			const missing: string[][] = []
			const placed: string[] = []
			for (const key of combo.keys) {
				if (placed.filter(other => other === key).length < (byKey.get(key)?.length ?? 0))
					placed.push(key)
				else
					missing.push([key])
			}
			return { combo, missing, placed }
		})
		const fewest = Math.min(...attempts.map(({ missing }) => missing.length))
		const closest = attempts.filter(({ missing, placed }) => missing.length === fewest && placed.length > 0)
		const [nearest] = closest.map(({ combo, placed }) => cluster(board, range, byKey, combo, placed))
			.toSorted((a, b) => a.misses - b.misses || a.spread - b.spread)
		if (!nearest || fewest > 1) {
			return { found, kind: 'open', members: nearest?.members ?? [], missing: [] }
		}
		if (fewest === 1) {
			const choices = closest.flatMap(({ missing }) => missing[0]!)
			return { found, kind: 'missing', members: nearest.members, missing: [...new Set(choices)] }
		}
		return { found, kind: 'scattered', members: nearest.members, missing: [], spread: nearest.spread }
	})
}

/** The square or the ring that reaches the most members, or the row, group or zone that holds a complete combo. */
export function rangeBox(range: ComboRange, rects: Rect[], board: Board, conflicts?: ReadonlySet<Tile>): Rect | undefined {
	if (rects.length === 0) {
		return undefined
	}
	const { grid, tiles } = board
	const x = Math.min(...rects.map(rect => rect.x))
	const y = Math.min(...rects.map(rect => rect.y))
	const w = Math.max(...rects.map(rect => rect.x + rect.w)) - x
	const h = Math.max(...rects.map(rect => rect.y + rect.h)) - y
	if (range.kind === 'zone') {
		return sharedZone(board, rects)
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
				// Slide a best square right and down until it hits the grid or a member's last cell.
				// Different members may determine its two coordinates.
				...rects.flatMap(a => rects.map(b => ({ ...side, x: Math.min(grid.w - side.w, a.x + a.w - 1), y: Math.min(grid.h - side.h, b.y + b.h - 1) }))),
				...range.stretch ? tiles.filter(tile => tile.w * tile.h > 1 && !conflicts?.has(tile)).map(tile => ringOf(tile, stretched(range.side), grid)) : [],
			]
	const reached = (box: Rect) => rects.filter(rect => overlaps(rect, box)).length
	return boxes.reduce((a, b) => reached(b) > reached(a) ? b : a)
}
