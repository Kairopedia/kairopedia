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
	const complete = (board: PlannerPlan) => findCombos(board, goals.flatMap(({ variants }) => variants), range, conflicts)
	const before = complete(plan)
	const busy = new Set(before.filter(({ combo }) => helps(combo)).flatMap(({ members }) => members))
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

	const place = (attempt: Attempt, key: string, limit: number): Attempt[] => {
		const { members, plan: current } = attempt
		const spare = [...current.tiles.keys()].filter(index =>
			current.tiles[index]!.key === key && available(current.tiles[index]!) && !members.includes(index) && !busy.has(index) && !moveRestriction(current, key) && !losesSupport(current, index))
		const origin = members.length ? current.tiles[members[0]!]! : focus
		const [source] = spare.toSorted((a, b) => distance(current.tiles[a]!, origin) - distance(current.tiles[b]!, origin))
		const options: Attempt[] = []
		for (const footprint of footprints(key)) {
			let kept = 0
			for (const spot of corners(attempt, footprint)) {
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

	const grow = (attempt: Attempt): Attempt[] => {
		if (attempt.rest.length === 0) {
			return [attempt]
		}
		const { members, plan: { tiles }, rest } = attempt
		for (const key of new Set(rest)) {
			const ready = tiles.findIndex((tile, index) => tile.key === key && available(tile) && !members.includes(index) && inRange(attempt, tile))
			if (ready >= 0) {
				return grow({ ...attempt, members: [...members, ready], rest: rest.toSpliced(rest.indexOf(key), 1) })
			}
		}
		// Once the theatre is fixed, every other piece can join directly, in list order.
		const choices = range.kind === 'square' && range.hub === 'first' ? rest.slice(0, 1) : [...new Set(rest)]
		return choices.flatMap(key => place(attempt, key, 3).flatMap(grow))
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

	const starts = (anew: boolean) => recipes.flatMap(({ floorKey, keys }): Attempt[] => {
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
					.slice(0, 24)
		if (placed.length === 0) {
			return place(blank, keys[0]!, 16)
		}
		const from = (...members: number[]): Attempt => ({ ...blank, members, rest: without(keys, members.map(index => plan.tiles[index]!.key)) })
		// A hub or a large building can go between two pieces that don't reach each other, and neither has to move.
		const split = range.kind === 'square' && (range.hub === true || range.stretch) && keys.length > 2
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

	const best = (anew: boolean) => starts(anew)
		.flatMap(grow)
		.toSorted((a, b) => a.cost - b.cost)
		.slice(0, 16)
		.map(attempt => ({ attempt, cost: attempt.cost + broken(attempt) * BREAK }))
		.toSorted((a, b) => a.cost - b.cost)[0]
		?.attempt
	// The copies on the board may all be built in, so open ground gets a try before giving up.
	return best(false) ?? best(true)
}
