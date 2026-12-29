import type { ComboRange } from '@kairopedia/schema'
import type { Preset, Rect } from '@kairopedia/schema/grid'

import type { Goal, PlannerCombo } from '@/lib/layout-combos'
import type { PlannerPlan } from '@/lib/layout-plan'

import { onZoneFloor } from '@kairopedia/schema/grid'

import { contains, findCombos, joins, pickProducts, without } from '@/lib/layout-combos'
import { fits, moveRestriction } from '@/lib/layout-plan'
import { visibleTerrain } from '@/lib/layout-terrain'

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
	// Unlike a manual drop, completing a recipe must never replace a road under the new piece.
	const legal = (board: PlannerPlan, tile: Tile, index?: number) => fits(board, tile, index, presets, conflicts, false)
	const combos = goals.flatMap(({ variants }) => variants)
	const before = findCombos(plan, combos, range, conflicts)
	const positive = before.filter(({ combo }) => helps(combo))
	const shelf = range.kind === 'row' && range.gaps
	// A replacement recipe may have a different ID but still earn the same goal.
	const owners = new Map(goals.flatMap(goal => goal.variants.map(({ id }) => [id, goal] as const)))
	const tally = (found: typeof before) => Map.groupBy(found, ({ combo }) => owners.get(combo.id)!)
	const had = tally(before)
	const watched = goals.filter(goal => had.has(goal) || !helps(goal)).flatMap(goal => goal.variants)
	const broken = (attempt: Attempt) => {
		if (!watched.length)
			return 0
		const has = tally(findCombos(attempt.plan, watched, range, conflicts))
		return [...new Set([...had.keys(), ...has.keys()])].reduce((sum, goal) => {
			const change = (has.get(goal)?.length ?? 0) - (had.get(goal)?.length ?? 0)
			if (shelf && helps(goal) && change < 0)
				return Infinity
			return sum + Math.max(0, helps(goal) ? -change : change)
		}, 0)
	}
	let best: Attempt | undefined
	let score = Infinity
	const consider = (attempt: Attempt) => {
		if (attempt.cost >= score)
			return false
		if (attempt.plan.zones !== plan.zones && attempt.plan.tiles.some((tile, i) => available(tile) && !legal(attempt.plan, tile, i)))
			return false
		const loss = broken(attempt)
		const cost = attempt.cost + loss * BREAK
		if (cost < score) {
			score = cost
			best = attempt
		}
		return loss === 0
	}

	// A shelf cares about the row, not the order within it. Compare all rows, including full ones.
	// Protect the number of completed recipes, not the arbitrary loaves representing a category.
	if (shelf) {
		const nearest = (length: number, at: number) => Array.from({ length }, (_, i) => i).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))
		const rows = nearest(plan.grid.h, focus.y)
		const columns = nearest(plan.grid.w, focus.x)
		let budget = 0
		const fill = (attempt: Attempt, row: number, slots: string[][]) => {
			if (--budget < 0 || attempt.cost >= score)
				return
			const { tiles } = attempt.plan
			const here = [...tiles.keys()].filter(i => tiles[i]!.y === row && available(tiles[i]!))
			const { missing, placed } = pickProducts(slots, here.map(i => tiles[i]!.key))
			if (!missing.length) {
				const members = placed.map(key => here.find(i => tiles[i]!.key === key)!)
				consider({ ...attempt, members })
				return
			}
			// One vacancy per row is enough. A moved product also frees its own cell for an exchange.
			const vacancies = rows.flatMap((y) => {
				const x = columns.find(x => !tiles.some(tile => tile.x === x && tile.y === y))
				return x === undefined ? [] : [{ x, y }]
			})
			const gap = vacancies.find(spot => spot.y === row)
			// Even with a gap, the source row may need a replacement to keep its own recipe.
			const blockers = gap && !positive.length
				? []
				: here.filter(i => tiles[i]!.key.startsWith('product:')
					&& pickProducts(slots, here.filter(j => i !== j).map(j => tiles[j]!.key)).placed.length === placed.length)
			// Try each spare and one new product for the missing slot, not every possible catalog trio.
			const other = [...tiles.keys()].filter(i => tiles[i]!.y !== row && available(tiles[i]!))
			const slot = missing.find(slot => other.some(i => slot.includes(tiles[i]!.key))) ?? missing[0]!
			const stock = other.filter(i => slot.includes(tiles[i]!.key))
			const fresh = slot.find(key => !tiles.some(tile => tile.key === key))
			for (const source of [...stock, undefined]) {
				const from = source === undefined ? undefined : tiles[source]!
				const key = from?.key ?? fresh
				if (!key || budget <= 0)
					return
				const spaces = vacancies.filter(spot => spot.y !== row && spot.y !== from?.y)
				if (from)
					spaces.unshift(from)
				for (const index of gap ? [undefined, ...blockers] : blockers) {
					const { x } = index === undefined ? gap! : tiles[index]!
					const tile = { ...footprints(key)[0]!, key, x, y: row }
					const taken = source === undefined ? [...tiles, tile] : tiles.with(source, tile)
					for (const { x, y } of index === undefined ? [gap!] : spaces) {
						const next = { ...attempt.plan, tiles: index === undefined ? taken : taken.with(index, { ...tiles[index]!, x, y }) }
						if (!legal(next, tile, source ?? tiles.length) || (index !== undefined && !legal(next, next.tiles[index]!, index)))
							continue
						const moved = [...attempt.moved]
						if (from)
							moved.push(key)
						if (index !== undefined)
							moved.push(tiles[index]!.key)
						fill({
							...attempt,
							added: from ? attempt.added : [...attempt.added, key],
							cost: attempt.cost + CHANGE + (from ? distance(from, tile) / 10 : ADD) + (index === undefined ? 0 : CHANGE),
							moved,
							plan: next,
						}, row, slots)
					}
				}
			}
		}
		for (const { keys, productSlots } of goal.variants) {
			const slots = productSlots ?? keys.map(key => [key])
			if (slots.length > plan.grid.w)
				continue
			for (const row of rows) {
				budget = 512
				fill({ added: [], cost: 0, members: [], moved: [], plan, rest: [] }, row, slots)
			}
		}
		return best
	}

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
	const roads = new Set(visibleTerrain(plan)?.marks?.filter(cell => passage.test(cell.label)).map(cell => cell.y * plan.grid.w + cell.x))

	const covered = (rect: Rect) => {
		let count = 0
		for (let y = rect.y; y < rect.y + rect.h; y++) {
			for (let x = rect.x; x < rect.x + rect.w; x++) {
				count += Number(roads.has(y * plan.grid.w + x))
			}
		}
		return count
	}

	const inRange = ({ members, plan: { preset, tiles, zones }, zone }: Attempt, rect: Rect, source?: number) => {
		const rects = members.map(index => tiles[index]!)
		if (range.kind === 'zone')
			return zone !== undefined && contains(zones[zone]!, rect) && onZoneFloor(preset, zones[zone]!, [...rects, rect])
		// A moved building no longer stretches a square around its old footprint.
		const others = source !== undefined && range.kind === 'square' && range.stretch ? tiles.toSpliced(source, 1) : tiles
		return !members.length || joins(range, rects, rect, centers(others))
	}

	/** Corners worth trying, nearest first. */
	const initial = new Map<string, (Point & { cost: number })[]>()
	const corners = ({ members, plan: { grid, tiles, zones }, zone }: Attempt, { h, w }: Footprint) => {
		// Hundreds of alternative recipes can start with the same footprint.
		const cache = !members.length && zone === undefined ? `${w}x${h}` : undefined
		if (cache && initial.has(cache))
			return initial.get(cache)!
		const rects = members.map(index => tiles[index]!)
		const area = zone === undefined ? { ...grid, x: 0, y: 0 } : zones[zone]!
		let [left, right, top, bottom] = [area.x, area.x + area.w - w, area.y, area.y + area.h - h]
		if (zone === undefined && rects.length > 0) {
			// Nothing farther out than this can join the pieces already there.
			const pad = range.kind === 'square' ? range.side + middle : 1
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
		spots.sort((a, b) => a.cost - b.cost)
		if (cache)
			initial.set(cache, spots)
		return spots
	}

	const fixedHub = range.kind === 'square' && range.hub === 'first'
	const place = (attempt: Attempt, key: string, limit: number): Attempt[] => {
		const { members, plan: current, rest } = attempt
		const origin = members.length ? current.tiles[members[0]!]! : focus
		const spare = moveRestriction(current, key)
			? []
			: [...current.tiles.keys()]
					.filter(i => current.tiles[i]!.key === key && available(current.tiles[i]!) && !members.includes(i) && !busy.has(i))
					.sort((a, b) => distance(current.tiles[a]!, origin) - distance(current.tiles[b]!, origin))
					.slice(0, Math.min(limit, 8))
		const castKeys = fixedHub && !members.length && rest.length > 2 && key === rest[0] ? rest.slice(1) : []
		const cast = castKeys.length ? current.tiles.filter(tile => available(tile) && castKeys.includes(tile.key)) : []
		const options: Attempt[] = []
		for (const ways of Map.groupBy(footprints(key), ({ h, w }) => `${w}x${h}`).values()) {
			const { h, w } = ways[0]!
			let spots = corners(attempt, ways[0]!)
			// A theatre can sit well outside the viewport when the cast is already on deck.
			if (fixedHub && cast.length) {
				spots = spots.map((spot) => {
					const nearby = cast.filter(tile => joins(range, [{ ...spot, h, w }], tile, [])).map(tile => tile.key)
					return { ...spot, missing: without(castKeys, nearby).length }
				}).sort((a, b) => a.missing - b.missing)
			}
			// Keep a separate allowance for each move and for leaving the originals in place.
			for (const source of [...spare, undefined]) {
				const old = source === undefined ? undefined : current.tiles[source]!
				let kept = 0
				for (const spot of spots) {
					const { x, y } = spot
					if (old && old.x === x && old.y === y && old.w === w && old.h === h)
						continue
					if (!inRange(attempt, { h, w, x, y }, source))
						continue
					const way = ways.find(way => legal(current, { ...way, key, x, y }, source))
					if (!way)
						continue
					const tile = { ...way, key, x, y }
					options.push({
						...attempt,
						added: old ? attempt.added : [...attempt.added, key],
						cost: attempt.cost + CHANGE + spot.cost + (old ? distance(old, spot) / 10 : ADD),
						members: [...members, source ?? current.tiles.length],
						moved: old ? [...attempt.moved, key] : attempt.moved,
						plan: { ...current, tiles: source === undefined ? [...current.tiles, tile] : current.tiles.with(source, tile) },
						rest: rest.toSpliced(rest.indexOf(key), 1),
					})
					if (++kept === limit)
						break
				}
			}
		}
		return cast.length ? options : options.sort((a, b) => a.cost - b.cost)
	}

	let remaining = 0
	function grow(attempt: Attempt, width: number): boolean {
		if (--remaining < 0 || attempt.cost >= score)
			return false
		const { members, plan: { tiles }, rest } = attempt
		if (!rest.length)
			return consider(attempt)
		if (score < Infinity) {
			const missing = without(rest, tiles.filter((tile, i) => available(tile) && !members.includes(i)).map(tile => tile.key))
			if (attempt.cost + missing.length * (CHANGE + ADD) >= score)
				return false
		}
		let choices = [...new Set(rest)]
		for (const key of choices) {
			const ready = tiles.findIndex((tile, index) => tile.key === key && available(tile) && !members.includes(index) && inRange(attempt, tile))
			if (ready >= 0) {
				// Before rearranging a cast, make sure every other role could fit even with
				// the cast out of the way. Moving statues can't bring a wall nearer.
				if (fixedHub && members.length === 1 && choices.length > 1) {
					const clear = tiles.filter((tile, i) => members.includes(i) || !available(tile) || !rest.includes(tile.key))
					const probe = { ...attempt, members: [clear.indexOf(tiles[members[0]!]!)], plan: { ...attempt.plan, tiles: clear } }
					if (choices.some(other => other !== key && !place(probe, other, 1).length))
						return false
				}
				if (grow({ ...attempt, members: [...members, ready], rest: rest.toSpliced(rest.indexOf(key), 1) }, width))
					return true
				// Keeping it may block the only footprint for another member.
				choices = [key]
				break
			}
		}
		if (remaining <= 0)
			return false
		const options = choices.map(key => place(attempt, key, width))
		// Every cast member needs the theatre, not another cast member. Check the most
		// constrained one first, before trying permutations of scenery far from a usable wall.
		const placements = fixedHub ? options.reduce((a, b) => a.length <= b.length ? a : b) : options.flat()
		let found = false
		for (const next of placements) {
			if (grow(next, width))
				found = true
			if (remaining <= 0 || (fixedHub && found))
				break
		}
		return found
	}

	const starts = ({ floorKey, keys }: PlannerCombo, anew: boolean, wide: boolean): Attempt[] => {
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
		const fixed = fixedHub && keys.length > 2
		const placed = anew
			? []
			: [...plan.tiles.keys()]
					.filter(index => available(plan.tiles[index]!))
					.filter(index => fixed ? keys[0] === plan.tiles[index]!.key : keys.includes(plan.tiles[index]!.key))
					.toSorted((a, b) => distance(plan.tiles[a]!, focus) - distance(plan.tiles[b]!, focus))
					.slice(0, wide ? 512 : 24)
		if (placed.length === 0) {
			const anchors = anew && range.kind === 'row' ? [...new Set(keys)] : [keys[0]!]
			const options = anchors.flatMap(key => place(blank, key, wide ? 512 : 16))
			// Clear a tight deck one legal move at a time. The cast need not reach each
			// other, only the theatre that goes into the space they leave behind.
			if (fixed && anew && !wide) {
				let budget = 64
				const clear = (attempt: Attempt) => {
					for (const key of new Set(attempt.rest.slice(1))) {
						if (key === keys[0] || !plan.tiles.some(tile => tile.key === key && available(tile)))
							continue
						for (const moved of place({ ...attempt, members: [] }, key, 16)) {
							const index = moved.members[0]!
							if (moved.added.length || attempt.members.includes(index))
								continue
							if (--budget < 0)
								return
							const cast = [...attempt.members, index]
							const hubs = place(moved, keys[0]!, 3)
							for (const hub of hubs) {
								const start = { ...hub, members: [hub.members[1]!] }
								if (cast.every(i => inRange(start, hub.plan.tiles[i]!)))
									options.push({ ...start, members: [...start.members, ...cast] })
							}
							if (!hubs.length && budget > 0)
								clear({ ...moved, members: cast })
						}
					}
				}
				clear(blank)
			}
			return options
		}
		const from = (...members: number[]): Attempt => ({ ...blank, members, rest: without(keys, members.map(index => plan.tiles[index]!.key)) })
		// Moving one theatre can be cheaper than gathering the cast around the original one.
		const hubs = fixed && !wide && plan.tiles.some(tile => available(tile) && keys.slice(1).includes(tile.key))
			? place(blank, keys[0]!, 16)
			: []
		// A hub or a large building can go between two pieces that don't reach each other, and neither has to move.
		const split = !wide && range.kind === 'square' && (range.hub === true || range.stretch) && keys.length > 2
			? placed.flatMap((a, i) => placed.slice(i + 1)
					.filter(b => plan.tiles[a]!.key !== plan.tiles[b]!.key && !joins(range, [plan.tiles[a]!], plan.tiles[b]!, centers(plan.tiles)))
					.map(b => from(a, b)))
			: []
		return [...placed.map(index => from(index)), ...hubs, ...split]
	}
	// Keep the near-focus pass cheap. Only open the wider search on a dead end or a loss.
	const search = (anew: boolean) => {
		for (const recipe of goal.variants) {
			for (const start of starts(recipe, anew, false)) {
				remaining = fixedHub ? 32 : 256
				grow(start, 3)
			}
		}
		// Moving within a single zone cannot undo a required floor change.
		if (best?.cost === score || (best && range.kind === 'zone' && plan.zones.length === 1))
			return
		let budget = 512
		for (const recipe of goal.variants) {
			for (const start of starts(recipe, anew, true)) {
				// Don't spend the whole budget on neighbours of an already harmful new piece.
				if (best && start.added.length && broken(start))
					continue
				const allowance = fixedHub ? Math.min(32, budget) : budget
				remaining = allowance
				grow(start, fixedHub ? 8 : budget)
				budget -= allowance - remaining
				if (budget <= 0 || best?.cost === score)
					return
			}
		}
	}
	search(false)
	if (best?.cost !== score && range.kind !== 'zone' && goal.variants.some(({ keys }) => plan.tiles.some(tile => keys.includes(tile.key))))
		search(true)
	return best
}
