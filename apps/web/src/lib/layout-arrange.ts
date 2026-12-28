import type { ComboRange } from '@kairopedia/schema'
import type { Preset, Rect } from '@kairopedia/schema/grid'

import type { Goal, PlannerCombo } from '@/lib/layout-combos'
import type { PlannerPlan } from '@/lib/layout-plan'

import { losesSupport } from '@kairopedia/schema/grid'

import { contains, findCombos, joins, pickProducts, without } from '@/lib/layout-combos'
import { fits, moveRestriction } from '@/lib/layout-plan'

type Tile = PlannerPlan['tiles'][number]

export interface Point { x: number, y: number }

/** One way to put a piece down. Facing and turning only matter to some pieces. */
export type Footprint = Pick<Tile, 'direction' | 'h' | 'turned' | 'variant' | 'w'>

interface Tools {
	conflicts?: ReadonlySet<Tile>
	/** Where the player is looking. A combo with nothing placed yet starts near it. */
	focus: Point
	footprints: (key: string) => Footprint[]
	goals: Goal[]
	presets: Preset[]
	range: ComboRange
}

export interface Arrangement {
	added: string[]
	members: number[]
	moved: string[]
	plan: PlannerPlan
}

interface Attempt extends Arrangement {
	cost: number
	rest: string[]
	zone?: number
}

// One change outweighs any distance, so the arrangement that disturbs the least wins.
const CHANGE = 100
// A new piece costs money, so a spare copy moves in even from across the map.
const ADD = 30
const BREAK = 300
// Building over a road or a doorway is legal but rarely wanted.
const PASSAGE = 20
const passage = /道路|通道|门|入口/

const center = ({ h, w, x, y }: Rect) => ({ x: x + (w - 1) / 2, y: y + (h - 1) / 2 })

function distance(a: Point, b: Point) {
	return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) + Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) / 10
}

const helps = ({ rating }: Pick<PlannerCombo, 'rating'>) => rating !== 'bad' && rating !== 'poor'

/**
 * Completes one combo with the fewest changes: pieces already in range stay, spare copies move in, and only what
 * is still missing gets added. Every placement obeys the game's own rules, but nothing checks that paths still connect.
 */
export function arrange(plan: PlannerPlan, goal: Goal, { conflicts, focus, footprints, goals, presets, range }: Tools): Arrangement | undefined {
	const available = (tile: Tile) => !conflicts?.has(tile)
	const centers = (tiles: Tile[]) => conflicts?.size ? tiles.filter(available) : tiles
	const combos = goals.flatMap(({ variants }) => variants)
	const complete = (board: PlannerPlan) => findCombos(board, combos, range, conflicts)
	const before = complete(plan)
	const positive = before.filter(({ combo }) => helps(combo))
	const busy = new Set(positive.flatMap(({ members }) => members))
	if (range.kind === 'square' && range.stretch) {
		// A non-member building can be the only centre holding a group together.
		for (const [index, tile] of plan.tiles.entries()) {
			if (tile.w * tile.h === 1 || busy.has(index) || !available(tile))
				continue
			const remaining = centers(plan.tiles.toSpliced(index, 1))
			if (positive.some(({ members }) => !joins(range, members.slice(1).map(i => plan.tiles[i]!), plan.tiles[members[0]!]!, remaining)))
				busy.add(index)
		}
	}
	// Two pieces can stand on opposite sides of a building that the square stretches around.
	const middle = range.kind === 'square' && range.stretch ? Math.max(0, ...plan.tiles.flatMap(({ h, w }) => [h, w])) : 0
	const roads = new Set(plan.preset?.marks?.filter(cell => passage.test(cell.label)).map(cell => cell.y * plan.grid.w + cell.x))

	const covered = (rect: Rect) => {
		let count = 0
		for (let y = rect.y; y < rect.y + rect.h; y++) {
			for (let x = rect.x; x < rect.x + rect.w; x++) {
				count += Number(roads.has(y * plan.grid.w + x))
			}
		}
		return count
	}

	const inRange = ({ members, plan: { tiles, zones }, zone }: Attempt, rect: Rect) => range.kind === 'zone'
		? zone !== undefined && contains(zones[zone]!, rect)
		: members.length === 0 || joins(range, members.map(index => tiles[index]!), rect, centers(tiles))

	/** Corners worth trying, nearest first. */
	const corners = ({ members, plan: { grid, tiles, zones }, zone }: Attempt, { h, w }: Footprint) => {
		const rects = members.map(index => tiles[index]!)
		const area = zone === undefined ? { ...grid, x: 0, y: 0 } : zones[zone]!
		let [left, right, top, bottom] = [area.x, area.x + area.w - w, area.y, area.y + area.h - h]
		if (zone === undefined && rects.length > 0) {
			// Nothing farther out than this can join the pieces already there.
			const pad = range.kind === 'square' ? range.side + middle : range.kind === 'row' && range.gaps ? grid.w : 1
			left = Math.max(left, Math.min(...rects.map(rect => rect.x)) - pad - w)
			right = Math.min(right, Math.max(...rects.map(rect => rect.x + rect.w)) + pad)
			top = Math.max(top, Math.min(...rects.map(rect => rect.y)) - pad - h)
			bottom = Math.min(bottom, Math.max(...rects.map(rect => rect.y + rect.h)) + pad)
		}
		const spots: { cost: number, x: number, y: number }[] = []
		for (let y = top; y <= bottom; y++) {
			for (let x = left; x <= right; x++) {
				const at = center({ h, w, x, y })
				const away = rects.length > 0
					? rects.reduce((sum, rect) => sum + distance(at, center(rect)), 0)
					: distance(at, zone === undefined ? focus : area)
				spots.push({ cost: away + covered({ h, w, x, y }) * PASSAGE, x, y })
			}
		}
		return spots.toSorted((a, b) => a.cost - b.cost)
	}

	const place = (attempt: Attempt, key: string, limit: number, row?: number): Attempt[] => {
		const { members, plan: current } = attempt
		const spare = [...current.tiles.keys()].filter(index =>
			current.tiles[index]!.key === key && available(current.tiles[index]!) && !members.includes(index) && !busy.has(index) && !moveRestriction(current, key) && !losesSupport(current, index))
		const origin = members.length ? current.tiles[members[0]!]! : focus
		const [source] = spare.toSorted((a, b) => distance(current.tiles[a]!, origin) - distance(current.tiles[b]!, origin))
		const options: Attempt[] = []
		for (const footprint of footprints(key)) {
			let kept = 0
			for (const spot of corners(attempt, footprint)) {
				if (row !== undefined && spot.y !== row)
					continue
				const tile: Tile = { ...footprint, key, x: spot.x, y: spot.y }
				if (!inRange(attempt, tile) || !fits(current, tile, source, presets)) {
					continue
				}
				const index = source ?? current.tiles.length
				options.push({
					...attempt,
					added: source === undefined ? [...attempt.added, key] : attempt.added,
					cost: attempt.cost + CHANGE + spot.cost + (source === undefined ? ADD : distance(current.tiles[source]!, spot) / 10),
					members: [...members, index],
					moved: source === undefined ? attempt.moved : [...attempt.moved, key],
					plan: { ...current, tiles: source === undefined ? [...current.tiles, tile] : current.tiles.with(source, tile) },
					rest: attempt.rest.toSpliced(attempt.rest.indexOf(key), 1),
				})
				if (++kept === limit) {
					break
				}
			}
		}
		return options.toSorted((a, b) => a.cost - b.cost).slice(0, limit)
	}

	// A failed recipe can otherwise enumerate every permutation of a large room.
	let remaining = Infinity
	function* grow(attempt: Attempt, width: number): Generator<Attempt> {
		if (--remaining < 0)
			return
		if (attempt.rest.length === 0) {
			yield attempt
			return
		}
		const { members, plan: { tiles }, rest } = attempt
		for (const key of new Set(rest)) {
			const ready = tiles.findIndex((tile, index) => tile.key === key && available(tile) && !members.includes(index) && inRange(attempt, tile))
			if (ready >= 0) {
				yield* grow({ ...attempt, members: [...members, ready], rest: rest.toSpliced(rest.indexOf(key), 1) }, width)
				return
			}
		}
		// Once the theatre is fixed, every other piece can join directly, in list order.
		const choices = range.kind === 'square' && range.hub === 'first' ? rest.slice(0, 1) : [...new Set(rest)]
		for (const key of choices) {
			for (const next of place(attempt, key, width)) {
				yield* grow(next, width)
				if (remaining <= 0)
					return
			}
		}
	}

	// Try one concrete recipe per shelf row, keeping its stock, then moving spares before adding new products.
	const recipes = goal.variants.flatMap(({ floorKey, keys, productSlots }) => {
		if (!productSlots) {
			return [{ floorKey, keys }]
		}
		const stock = plan.tiles.map(tile => tile.key)
		const fresh = keys.filter(key => !stock.includes(key))
		const spares = stock.filter((_, i) => available(plan.tiles[i]!) && !busy.has(i))
		const rows = Map.groupBy(plan.tiles.filter(available), tile => tile.y)
		return [...rows.values(), []].flatMap((row) => {
			const options = [...row.map(tile => tile.key), ...spares, ...fresh]
			const { missing, placed } = pickProducts(productSlots, options)
			return missing.length ? [] : [{ floorKey, keys: placed }]
		})
	})

	const starts = (anew: boolean, wide: boolean) => recipes.flatMap(({ floorKey, keys }): Attempt[] => {
		const blank: Attempt = { added: [], cost: 0, members: [], moved: [], plan, rest: keys }
		if (range.kind === 'zone') {
			return plan.zones.map((zone, index) => !floorKey || zone.floorKey === floorKey
				? { ...blank, zone: index }
				: {
						...blank,
						cost: zone.floorKey ? CHANGE * 2 : 1,
						plan: { ...plan, zones: plan.zones.with(index, { ...zone, floorKey }) },
						zone: index,
					})
		}
		const fixed = range.kind === 'square' && range.hub === 'first' && keys.length > 2
		const placed = anew
			? []
			: [...plan.tiles.keys()]
					.filter(index => available(plan.tiles[index]!))
					.filter(index => fixed ? keys[0] === plan.tiles[index]!.key : keys.includes(plan.tiles[index]!.key))
					.toSorted((a, b) => distance(plan.tiles[a]!, focus) - distance(plan.tiles[b]!, focus))
					.slice(0, wide ? Infinity : 24)
		if (placed.length === 0) {
			return place(blank, keys[0]!, wide ? Infinity : 16)
		}
		const from = (...members: number[]): Attempt => ({ ...blank, members, rest: without(keys, members.map(index => plan.tiles[index]!.key)) })
		// A hub or a large building can go between two pieces that don't reach each other, and neither has to move.
		const split = !wide && range.kind === 'square' && (range.hub === true || range.stretch) && keys.length > 2
			? placed.flatMap((a, i) => placed.slice(i + 1)
					.filter(b => plan.tiles[a]!.key !== plan.tiles[b]!.key && !joins(range, [plan.tiles[a]!], plan.tiles[b]!, centers(plan.tiles)))
					.map(b => from(a, b)))
			: []
		return [...placed.map(index => from(index)), ...split]
	})

	const tally = (found: typeof before) => Map.groupBy(found, ({ combo }) => combo.id)
	const had = tally(before)
	const broken = (attempt: Attempt) => {
		const has = tally(complete(attempt.plan))
		return [...new Map([...had, ...has])].reduce((sum, [id, [found]]) => {
			const change = (has.get(id)?.length ?? 0) - (had.get(id)?.length ?? 0)
			return sum + Math.max(0, helps(found!.combo) ? -change : change)
		}, 0)
	}

	let best: Attempt | undefined
	let score = Infinity
	const consider = (attempt: Attempt) => {
		if (attempt.cost >= score)
			return
		const cost = attempt.cost + broken(attempt) * BREAK
		if (cost < score) {
			score = cost
			best = attempt
		}
	}
	// Keep the near-focus pass cheap. Only open the wider search on a dead end or a loss.
	const search = (anew: boolean) => {
		remaining = Infinity
		const near = starts(anew, false).flatMap(start => [...grow(start, 3)])
		near.sort((a, b) => a.cost - b.cost).forEach(consider)
		// Moving within a single zone cannot undo a required floor change.
		if (best?.cost === score || (best && range.kind === 'zone' && plan.zones.length === 1))
			return
		remaining = 512
		for (const start of starts(anew, true)) {
			if (remaining <= 0)
				break
			// Don't spend the whole budget on neighbours of an already harmful new piece.
			if (best && start.added.length && broken(start))
				continue
			for (const attempt of grow(start, Infinity)) {
				consider(attempt)
				if (best?.cost === score)
					return
			}
		}
	}
	search(false)
	if (best?.cost !== score && range.kind !== 'zone' && recipes.some(({ keys }) => plan.tiles.some(tile => keys.includes(tile.key))))
		search(true)
	// Move existing products first: each move opens a slot for unrelated stock from the target row.
	if (!best && range.kind === 'row' && range.gaps) {
		const stock = new Set(plan.tiles.map(tile => tile.key))
		for (const { keys } of recipes) {
			if (keys.length > plan.grid.w || plan.tiles.length + keys.filter(key => !stock.has(key)).length > plan.grid.w * plan.grid.h)
				continue
			for (let row = 0; row < plan.grid.h; row++) {
				const members = [...plan.tiles.keys()].filter((i) => {
					const tile = plan.tiles[i]!
					return tile.y === row && available(tile) && keys.includes(tile.key)
				})
				const rest = without(keys, members.map(i => plan.tiles[i]!.key)).sort((a, b) => Number(stock.has(b)) - Number(stock.has(a)))
				let attempt: Attempt = { added: [], cost: 0, members, moved: [], plan, rest }
				for (const key of rest) {
					const current = attempt.plan
					if (current.tiles.filter(tile => tile.y === row).length >= plan.grid.w) {
						const index = current.tiles.findIndex((tile, i) => tile.y === row && tile.key.startsWith('product:') && !keys.includes(tile.key) && available(tile) && !busy.has(i))
						const tile = current.tiles[index]
						if (!tile)
							break
						const spot = corners({ ...attempt, members: [] }, tile).find(({ x, y }) => y !== row && fits(current, { ...tile, x, y }, index, presets))
						if (!spot)
							break
						const tiles = current.tiles.with(index, { ...tile, x: spot.x, y: spot.y })
						attempt = { ...attempt, cost: attempt.cost + CHANGE, moved: [...attempt.moved, tile.key], plan: { ...current, tiles } }
					}
					const next = place(attempt, key, 1, row)[0]
					if (!next)
						break
					attempt = next
				}
				if (!attempt.rest.length)
					consider(attempt)
			}
		}
	}
	return best
}
