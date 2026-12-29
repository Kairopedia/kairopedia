import type { AccentColor, ComboRange, ComboRating, Game } from '@kairopedia/schema'
import type { Preset, Rect } from '@kairopedia/schema/grid'

import type { Footprint, Point } from '@/lib/layout-arrange'
import type { Goal, GoalState, PlannerCombo } from '@/lib/layout-combos'
import type { Board, PlannerPiece, PlannerPlan, Tile } from '@/lib/layout-plan'
import type { packPreset, PlannerMap } from '@/lib/layout-presets'

import { alignedLift, covers, edoRoad, extendPark, frontierGround, frontierStart, grounded, hasCrossing, isMall, isResort, isStation, landOpen, localDirections, losesShore, losesSupport, orientations, overlaps, parkConflict, parkKind, parkTemplate, plotCells, resolveAreas, rotationCycle, turnRide } from '@kairopedia/schema/grid'

import { arrange } from '@/lib/layout-arrange'
import { groupGoals, trackGoals } from '@/lib/layout-combos'
import { linkRect } from '@/lib/layout-coordinates'
import { blocksLowerFloor, caveAccessError, changeBoard, counts, decodePlan, duplicateProduct, encodePlan, fits, isProtected, modelAt, moveRestriction, orientationIndex, placementError } from '@/lib/layout-plan'
import { plannerMaps, unpackPreset } from '@/lib/layout-presets'
import { terrainTools } from '@/lib/layout-terrain'
import { clearanceOn, homeCell } from '@/lib/layout-view'
import { formatNumber } from '@/lib/site'

/** A layout the player can start from. */
export interface PlannerReference {
	author: string
	/** Drawn to show the planner, not copied from a finished save. */
	demo: boolean
	plan: PlannerPlan
	title: string
}

/** What the screens know about one game. None of it changes while the player plans. */
export interface PlannerGame {
	accent: AccentColor
	anchor?: Game['layoutAnchor']
	catalog: Map<string, PlannerPiece>
	/** Who holds the rights to the game's pictures. */
	copyright: string
	/** Pieces that cover a whole zone's floor, such as tatami or tiles. */
	floorKeys: string[]
	goals: Goal[]
	id: string
	links: NonNullable<Game['layoutLinks']>
	maps: PlannerMap[]
	markerType?: Game['layoutMarkerType']
	name: string
	note?: string
	presets: Preset[]
	/** What the game calls the cost of a piece. Missing when it lists none. */
	price?: { label: string, unit: string }
	range?: ComboRange
	ratingLabels: Record<ComboRating, string>
	references: PlannerReference[]
	rules?: Game['layoutRules']
	/** The shelves a store floor holds, when shelves and their goods are planned apart. */
	shelves: Map<string, PlannerPiece>
}

/** The game as its page hands it over: maps packed, and layouts as the text a share link carries. */
export interface PlannerProps extends Omit<PlannerGame, 'catalog' | 'goals' | 'maps' | 'presets' | 'references' | 'shelves'> {
	combos: PlannerCombo[]
	pieces: PlannerPiece[]
	presets: ReturnType<typeof packPreset>[]
	references: ({ plan: string } & Omit<PlannerReference, 'plan'>)[]
}

export function plannerGame({ combos, pieces, presets: packed, references, ...rest }: PlannerProps): PlannerGame {
	const temperatures = rest.id === 'convenience-stories' ? new Map(pieces.map(piece => [piece.key, piece.temperature])) : undefined
	const presets = packed.map((data) => {
		const preset = unpackPreset(data)
		return temperatures && !preset.layer ? { ...preset, temperatures } : preset
	})
	const store = presets.find(({ layer }) => layer?.startsWith('store-'))
	const shelves = store ? presets.filter(({ layer }) => !layer) : []
	const game: PlannerGame = {
		...rest,
		catalog: new Map(),
		goals: groupGoals(combos),
		maps: plannerMaps(presets),
		presets,
		references: [],
		shelves: new Map(shelves.map(({ id, label }) => {
			const key = `shelf:${id}`
			return [key, { cycle: rotationCycle(rest.id, key, rest.rules, store), h: 1, key, label: label.replace('货柜 · ', ''), size: '1×1', w: 1 }]
		})),
	}
	for (const piece of pieces) {
		const shelf = piece.key.startsWith('shelf:')
		const cycle = shelf ? rotationCycle(rest.id, piece.key, rest.rules, store) : rest.markerType || piece.referenceOnly ? '' : rotationCycle(rest.id, piece.key, rest.rules)
		const catalog = shelf ? game.shelves : game.catalog
		catalog.set(piece.key, { ...piece, cycle })
	}
	if (game.id === '8-bit-farm') {
		// chips.txt rotateRefId, in successor order (including the wrap back to the first model).
		for (const ids of [[114, 118, 119, 117], [49, 271, 272, 50], [47, 269, 270, 48], [173, 267, 268, 174], [147, 160], [191, 207], [129, 130], [172, 208], [58, 59], [61, 62], [103, 106], [99, 102]]) {
			const keys = ids.map(id => `facility:facility-f${id}`)
			if (keys.every(key => game.catalog.has(key))) {
				for (const [i, key] of keys.entries()) game.catalog.get(key)!.models = [...keys.slice(i), ...keys.slice(0, i)]
			}
		}
	}
	game.references = references.flatMap(({ plan: text, ...reference }) => {
		const plan = decodePlan(text, presets, rest.anchor, game)
		return plan ? [{ ...reference, plan }] : []
	})
	return game
}

/** A store floor holds whole shelves. Every other board holds catalog entries. */
export function isStore({ preset }: Pick<Board, 'preset'>) {
	return preset?.layer?.startsWith('store-') ?? false
}

export function piecesOn(game: PlannerGame, board: Pick<Board, 'preset'>) {
	return isStore(board) ? game.shelves : game.catalog
}

export function unitOf(game: PlannerGame, board: Pick<Board, 'preset'>) {
	return isStore(board) ? '个货柜' : game.markerType === 'product' ? '件商品' : '件设施'
}

export function pieceCounts(game: PlannerGame, boards: Board[]) {
	const totals = new Map<string, number>()
	for (const board of boards) {
		const unit = unitOf(game, board)
		totals.set(unit, (totals.get(unit) ?? 0) + board.tiles.length)
	}
	return totals
}

/** Ratings that hurt. The planner warns about them and never offers to complete them. */
export function isHarmful({ rating }: Pick<Goal, 'rating'>) {
	return rating === 'bad' || rating === 'poor'
}

/** A combo's name, or what it takes when the game gives it none. */
export function goalName({ catalog }: PlannerGame, { name, variants }: Goal) {
	return name ?? variants[0]!.keys.map(key => catalog.get(key)?.label).join(' + ')
}

/** Keep neighboring floors available when checking support outside the editor. */
export function floorsOf(plan: PlannerPlan): PlannerPlan[] {
	const boards = [plan, ...plan.layers ?? []]
	return boards.map(board => board === plan ? plan : { ...board, layers: boards.filter(other => other !== board) })
}

/** Cultivation Alley uses fields in Iga and rice paddies in the other two capitals. */
export function goalOn(goal: Goal, { preset }: Board) {
	if (!preset?.id.startsWith('city-') || goal.variants[0]?.id !== 'combo-s35')
		return goal
	const crop = preset.id === 'city-1' ? 'facility:facility-b7' : 'facility:facility-b26'
	return groupGoals(goal.variants.filter(variant => variant.keys.includes(crop)))[0] ?? goal
}

export function goalStates(game: PlannerGame, board: PlannerPlan, conflicts?: ReadonlySet<Tile>) {
	return game.range && !isStore(board) ? trackGoals(board, game.goals.map(goal => goalOn(goal, board)), game.range, conflicts ?? conflictsOn(game, board)) : []
}

/** What a change did to the combos, in one line. */
export function comboNews(game: PlannerGame, before: GoalState[], after: GoalState[]) {
	const gained = (from: GoalState[], to: GoalState[], harmful: boolean) => {
		const names = to.flatMap(({ kind }, i) => {
			const goal = game.goals[i]!
			return kind === 'done' && from[i]?.kind !== 'done' && isHarmful(goal) === harmful ? [`「${goalName(game, goal)}」`] : []
		})
		return names.length > 3 ? `${names.slice(0, 3).join('')}等 ${names.length} 组` : names.join('')
	}
	const made = gained(before, after, false)
	const lost = gained(after, before, false)
	const harm = gained(before, after, true)
	return [made && `凑成${made}`, lost && `${lost}散了`, harm && `${harm}会拖后腿`].filter(Boolean).join('，')
}

export function titleOf({ maps }: PlannerGame, { grid, preset, sections }: Pick<Board, 'grid' | 'preset' | 'sections'>) {
	for (const map of maps) {
		const stage = map.stages.find(item => item.preset.id === preset?.id)
		if (stage) {
			return [map.label, sections ? `自定义 ${sections.length} 区` : map.stages.length > 1 && stage.label].filter(Boolean).join(' · ')
		}
	}
	return `自定义 ${grid.w}×${grid.h}`
}

export function isCastle(game: PlannerGame, key: string) {
	return game.id === 'oh-edo-towns' && key === 'facility:facility-26'
}

/** Planet terrain is sold by the cell, underneath any building at the same address. */
export function groundTiles({ grid, preset, terrain }: Board): Tile[] {
	if (!preset?.id.startsWith('planet-'))
		return []
	return Object.entries(terrain ?? {}).map(([index, code]) => ({
		h: 1,
		key: `facility:facility-c${code}`,
		w: 1,
		x: Number(index) % grid.w,
		y: Math.floor(Number(index) / grid.w),
	}))
}

/** Price each town from scratch, even when several towns share one sheet. */
export function costOf(game: PlannerGame, boards: Board[]) {
	const amounts = new Map<string, number>()
	const flooring = boards.some(board => board.zones.some(zone => zone.floorKey))
	let unlisted = 0
	let discounted = false
	for (const board of boards) {
		const pieces = piecesOn(game, board)
		let first = true
		for (const { key } of [...groundTiles(board), ...board.tiles]) {
			let price = pieces.get(key)?.price
			if (first && isCastle(game, key)) {
				price = 500
				first = false
				discounted = true
			}
			if (price === undefined)
				unlisted++
			else
				amounts.set(key, (amounts.get(key) ?? 0) + price)
		}
	}
	const total = [...amounts.values()].reduce((sum, amount) => sum + amount, 0)
	const summary = game.price
		? [
				amounts.size > 0 && `${unlisted || flooring ? '已知小计' : '共'} ${formatNumber(total)} ${game.price.unit}`.trim(),
				unlisted > 0 && `${unlisted} 件未标价`,
				flooring && '区域地面改铺数量不定，未计入造价',
				discounted && '按每城首座 500 两计，已有城堡的城镇另加 2,500 两',
			].filter(Boolean).join(' · ')
		: ''
	return { amounts, summary, total, unlisted }
}

export interface BuildFloor extends Board {
	clearance: ReturnType<typeof clearanceOn>
	conflicts: ReadonlySet<Tile>
	source: PlannerPlan
}

export function hasDrawing({ clearance, obstacles, open, preset, sections, terrain, tiles, zones }: BuildFloor) {
	return tiles.length > 0 || clearance.length > 0 || !!sections?.length || zones.length > 0 || Object.keys(terrain ?? {}).length > 0
		|| (!!preset?.obstacle && !obstacles) || (open?.length ?? 0) > resolveAreas(preset, []).length
}

export function buildFloors(game: PlannerGame, plan: PlannerPlan): BuildFloor[] {
	const floors = floorsOf(plan)
	// A ship has an upper deck even before the player visits it. Station floors open explicitly.
	const ship = floors.find(floor => floor.preset?.insert)
	if (ship) {
		for (const preset of game.presets) {
			if (preset.insert && preset.h === ship.grid.h && !floors.some(floor => floor.preset?.id === preset.id))
				floors.push({ ...freshPlan(game, preset, preset), layers: [plan, ...plan.layers ?? []] })
		}
	}
	const order = ship ? game.presets.filter(p => p.insert && p.h === ship.grid.h).map(p => p.layer) : game.maps.map(({ id }) => id)
	const excluded = new Set<Tile>()
	const boards = floors.map((source) => {
		const conflicts = conflictsOn(game, source)
		for (const tile of conflicts)
			excluded.add(tile)
		return { ...source, conflicts, source, tiles: source.tiles.filter(tile => !conflicts.has(tile)) }
	})
	return boards.map(board => ({ ...board, clearance: clearanceOn(board.source, game.presets).filter(rect => !excluded.has(rect.source)) }))
		.filter(board => board.source === plan || board.conflicts.size > 0 || hasDrawing(board))
		.toSorted((a, b) => order.indexOf(a.preset?.layer ?? '') - order.indexOf(b.preset?.layer ?? ''))
}

/** A room map is one apartment, so its zone is known: everything but the corridor around it. */
function startingZones({ range }: PlannerGame, preset?: Preset): PlannerPlan['zones'] {
	if (range?.kind !== 'zone' || !preset || (preset.layer && !preset.terrainOnly?.走廊)) {
		return []
	}
	const corridor = new Set(preset.marks?.filter(cell => cell.label === '走廊').map(cell => cell.y * preset.w + cell.x))
	const cells = Array.from({ length: preset.w * preset.h }, (_, i) => i).filter(i => !corridor.has(i))
	const xs = cells.map(i => i % preset.w)
	const ys = cells.map(i => Math.floor(i / preset.w))
	const x = Math.min(...xs)
	const y = Math.min(...ys)
	return [{ h: Math.max(...ys) - y + 1, label: '公寓', w: Math.max(...xs) - x + 1, x, y }]
}

/** The plan a player gets when starting on empty land. */
export function freshPlan(game: PlannerGame, { h, w }: Board['grid'], preset?: Preset): PlannerPlan {
	return {
		grid: { h, w },
		...(preset?.obstacle && { obstacles: true }),
		...(preset?.areas && { open: resolveAreas(preset, []) }),
		preset,
		tiles: [],
		zones: startingZones(game, preset),
	}
}

export function clearPlan(game: PlannerGame, plan: PlannerPlan): PlannerPlan | string {
	const empty = { ...plan, terrain: undefined, tiles: [], zones: startingZones(game, plan.preset) }
	const linked = plan.preset?.id.startsWith('cave-') && Object.values(plan.terrain ?? {}).some(code => [98, 99, 100].includes(code))
	if (!linked && !blocksLowerFloor(empty, game.presets, plan))
		return empty
	// Keeping the terrain alone may still remove the only stair serving a landing below.
	const kept = { ...empty, terrain: plan.terrain }
	return blocksLowerFloor(kept, game.presets, plan) ? '清空会阻断下层设施的通路，请先处理下层设施。' : kept
}

/** A combo to put on the map. `goal` holds only the recipe to use for it, `index` finds it among the game's goals. */
export interface ComboTarget { goal: Goal, index: number }

export function targetMembers({ goal, index }: ComboTarget, states: GoalState[]) {
	const state = states[index]
	if (!state)
		return
	// A recipe can be present without adding a second credit for the same pieces.
	return [...state.found, ...state.alternatives ?? []].find(({ combo }) => goal.variants.some(variant => variant.id === combo.id))?.members
}

/** What a link from the combo list or the catalog brings along to put on the map: a combo, or a single piece. */
export type Target = ComboTarget | { key: string }

/** Reads the target an address names. A combo keeps the recipe the player picked, even where the planner merges several. */
export function readTarget(game: PlannerGame, hash: string): Target | undefined {
	const link = new URLSearchParams(hash.replace('#', ''))
	const piece = game.catalog.get(link.get('piece') ?? '')
	if (piece && !piece.skipped && !piece.referenceOnly) {
		return { key: piece.key }
	}
	const id = link.get('combo')
	const index = game.goals.findIndex(goal => !isHarmful(goal) && goal.variants.some(variant => variant.id === id))
	return index < 0
		? undefined
		: { goal: groupGoals(game.goals[index]!.variants.filter(variant => variant.id === id))[0]!, index }
}

/** Finishes a combo with the fewest changes, near `focus` when nothing of it stands on the board yet. */
export function completeGoal(game: PlannerGame, plan: PlannerPlan, goal: Goal, focus: Point) {
	return arrange(plan, goalOn(goal, plan), {
		conflicts: conflictsOn(game, plan),
		focus: { x: Math.floor(focus.x), y: Math.floor(focus.y) },
		footprints: key => footprintsOf(game, plan, key),
		goals: game.goals.map(item => goalOn(item, plan)),
		presets: game.presets,
		range: game.range!,
	})
}

/** Whether the target fits on a plan as it stands. */
export function hasRoom(game: PlannerGame, plan: PlannerPlan, target: Target) {
	if (isStore(plan)) {
		return false
	}
	if ('goal' in target) {
		return !!completeGoal(game, plan, target.goal, homeCell(plan, game.anchor))
	}
	const conflicts = conflictsOn(game, plan)
	return footprintsOf(game, plan, target.key).some((footprint) => {
		const piece = { ...footprint, key: target.key }
		return Array.from({ length: plan.grid.w * plan.grid.h }, (_, i) => i)
			.some(i => fits(plan, { ...piece, x: i % plan.grid.w, y: Math.floor(i / plan.grid.w) }, undefined, game.presets, conflicts))
	})
}

/** The empty map to offer first: the one the game's example uses, unless the target only has room on another. */
export function firstPlan(game: PlannerGame, target?: Target): PlannerPlan {
	const example = game.references[0]?.plan.preset ?? game.presets[0]
	const maps = [example, ...game.presets.filter(preset => preset !== example)]
	const chosen = target && maps.find(preset => preset && hasRoom(game, freshPlan(game, preset, preset), target))
	return freshPlan(game, chosen ?? example ?? { h: 12, w: 16 }, chosen ?? example)
}

export function isFresh(game: PlannerGame, plan: PlannerPlan) {
	return encodePlan(plan, game.anchor) === encodePlan(freshPlan(game, plan.grid, plan.preset), game.anchor)
}

export function switchMap(game: PlannerGame, plan: PlannerPlan, grid: Board['grid'], preset?: Preset, open?: string[]): PlannerPlan {
	if (preset?.insert && !plan.preset) {
		const ship = plan.layers?.find(board => board.preset?.insert)
		const deck = ship && game.presets.find(p => p.layer === preset.layer && p.h === ship.grid.h)
		if (deck)
			return changeBoard(plan, deck, deck, game.anchor, open, game.presets)
	}
	const saved = plan.layers?.find(board => board.preset?.layer === preset?.layer)
	// A shelf and a custom grid both lack a layer, but choosing one must not open the other.
	if (saved && !preset?.insert && (preset?.layer || (isStore(plan) && preset && saved.preset) || (!preset && !saved.preset)))
		return changeBoard(plan, saved.grid, saved.preset, game.anchor, open, game.presets)
	const next = changeBoard(plan, grid, preset, game.anchor, open, game.presets)
	const source = saved ?? plan
	if (game.range?.kind === 'zone' && preset && !preset.layer && source.preset && !source.preset.layer && source.zones.length === 1) {
		const zone = source.zones[0]!
		if (zone.w === source.grid.w && zone.h === source.grid.h)
			next.zones = [{ ...zone, ...next.grid }]
	}
	// A cropped zone must not silently turn into a new apartment with a different name and floor.
	if (!next.tiles.length && !next.zones.length && !((saved || plan.preset?.layer === preset?.layer) && source.zones.length))
		next.zones = startingZones(game, preset)
	return next
}

/** Some changes keep the same number of pieces but leave a previously buildable one in conflict. */
export function switchImpact(game: PlannerGame, plan: PlannerPlan, next: PlannerPlan) {
	const before = counts(plan)
	const after = counts(next)
	const from = floorsOf(plan)
	const to = floorsOf(next)
	const kept = pieceCounts(game, to)
	const lost = [...pieceCounts(game, from)].flatMap(([unit, count]) => {
		const n = count - (kept.get(unit) ?? 0)
		return n > 0 ? [`${n} ${unit}`] : []
	})
	if (before.zones > after.zones)
		lost.push(`${before.zones - after.zones} 个区域`)
	if (before.terrain > after.terrain)
		lost.push(`${before.terrain - after.terrain} 格地形改造`)
	const problems = (board: PlannerPlan) => [...conflictsOn(game, board)].map(tile => spotOf(game, board, tile))
	const known = new Set(from.flatMap(problems))
	const conflicts = to.flatMap(problems).filter(spot => !known.has(spot)).length
	return { conflicts, lost, plan: next }
}

/** A plan left on its store floor, turned to its shelf. The floor holds whole shelves, so a target never fits there. */
export function toShelf(game: PlannerGame, plan: PlannerPlan, target: Target) {
	const { grid, preset } = plan.layers?.find(board => !isStore(board)) ?? firstPlan(game, target)
	return switchMap(game, plan, grid, preset)
}

export function canTurn(game: PlannerGame, board: Pick<Board, 'preset'> & Partial<Pick<Board, 'tiles'>>, key: string, tile?: Tile) {
	const piece = piecesOn(game, board).get(key)
	if (tile && board.tiles) {
		const ways = localDirections({ preset: board.preset, tiles: board.tiles }, tile)
		if (ways && !ways.some(direction => direction !== tile.direction))
			return false
	}
	return !!piece && (piece.cycle === undefined ? piece.w !== piece.h : piece.cycle.length > 1)
}

/** Preview and commit the same facing, even when the preferred side is blocked. */
export function landingAt(game: PlannerGame, plan: PlannerPlan, tile: Tile, moving?: number): Tile {
	if (moving !== undefined && game.id === 'skyship-quest-story' && tile.variant !== undefined)
		return { ...tile, variant: 0 }
	const ways = localDirections(plan, tile, moving)
	if (ways?.length && !ways.includes(tile.direction ?? -1))
		return { ...tile, direction: ways.find(d => d > (tile.direction ?? -1)) ?? ways[0]! }
	return alignedLift(plan, tile)
}

/** Every way a piece can be put down. */
export function footprintsOf(game: PlannerGame, board: Pick<Board, 'preset'>, key: string): (Footprint & Pick<Tile, 'plot'>)[] {
	const piece = piecesOn(game, board).get(key)!
	if (piece.models)
		return [modelAt(piece, 0)]
	const ride = board.preset?.layer === 'park' ? parkTemplate(key) : undefined
	if (ride) {
		return piece.cycle ? Array.from(piece.cycle, d => turnRide(ride, Number(d))) : [{ h: ride.h, plot: ride.plot, w: ride.w }]
	}
	const ways = orientations(piece.cycle, piece)
	if (game.id === 'final-frontier-story') {
		const initial = frontierStart(key)
		const first = ways.findIndex(way => way.direction === initial)
		if (first > 0)
			return [...ways.slice(first), ...ways.slice(0, first)]
	}
	return ways
}

/** The piece in hand after some turns, sized the way it will be put down. Rides come with their entrance. */
export function inHand(game: PlannerGame, board: Pick<Board, 'preset'>, { key, turns }: { key: string, turns: number }): Footprint & Pick<Tile, 'key' | 'plot'> {
	const piece = piecesOn(game, board).get(key)!
	if (piece.models)
		return modelAt(piece, turns % piece.models.length)
	const ways = footprintsOf(game, board, key)
	return { ...ways[turns % ways.length]!, key }
}

/** Try the game's cycle in order. Preserve the actual ride rather than rebuilding its starting template. */
export function turnsOf(game: PlannerGame, board: Pick<Board, 'preset'>, tile: Tile): Tile[] {
	const piece = piecesOn(game, board).get(tile.key)
	if (!piece || !canTurn(game, board, tile.key, tile))
		return []
	const ways = orientations(piece.cycle, piece)
	const start = orientationIndex(piece, tile)
	const turns = start < 0 ? ways : [...ways.slice(start + 1), ...ways.slice(0, start)]
	return turns.flatMap((way) => {
		const { key, x, y } = tile
		if (tile.plot)
			return [{ key, x, y, ...turnRide(tile, way.direction!) }]
		const next = { ...piece.models ? modelAt(piece, ways.indexOf(way)) : { ...way, key }, x, y }
		if (way.w === tile.w && way.h === tile.h)
			return [next]
		return [0, tile.h - way.h].flatMap(dy => [0, tile.w - way.w].map(dx => ({ ...next, x: x + dx, y: y + dy })))
	})
}

/** Puts a piece down. Some games list grounds among their facilities, and those repaint the cell instead. */
export function putDown(plan: PlannerPlan, tile: Tile, moving?: number): PlannerPlan {
	const ground = plan.preset?.id.startsWith('planet-') ? frontierGround(tile.key) : undefined
	if (ground !== undefined)
		return { ...plan, terrain: { ...plan.terrain, [tile.y * plan.grid.w + tile.x]: ground } }
	let tiles = moving === undefined ? [...plan.tiles, tile] : plan.tiles.with(moving, tile)
	// Keep the road's catalog identity for combos until a building or a different road covers it.
	if (plan.preset?.heights)
		tiles = tiles.filter(other => other === tile || !edoRoad(plan.preset, other.key) || !overlaps(other, tile))
	return { ...plan, tiles }
}

/** The grounds of this map that only take certain pieces, this one among them. */
export function groundsFor({ preset }: Pick<Board, 'preset'>, key: string) {
	return Object.entries(preset?.terrainOnly ?? {}).flatMap(([label, keys]) => keys.includes(key) ? [label] : [])
}

/** Pieces an old link or a corrected catalog left where the game would not allow them, or that it never lets anyone build. */
export function conflictsOn(game: PlannerGame, plan: PlannerPlan): ReadonlySet<Tile> {
	const pieces = piecesOn(game, plan)
	const conflicts = new Set(plan.tiles.filter((tile, index) => {
		const piece = pieces.get(tile.key)
		return !piece || piece.skipped || !fits(plan, tile, index, game.presets)
			|| orientationIndex(piece, tile) < 0
	}))
	if (plan.preset?.id === 'pyramid') {
		const stable = grounded(plan.tiles.filter(t => !conflicts.has(t)), plan.grid.h)
		return new Set(plan.tiles.filter(t => !stable.has(t)))
	}
	if (conflicts.size && (plan.preset?.layer === 'park' || isResort(plan.preset))) {
		// Losing a shore may invalidate a port, which restores its starting footprint.
		let previous
		do {
			previous = conflicts.size
			for (const [i, tile] of plan.tiles.entries()) {
				if (!conflicts.has(tile) && placementError(plan, game.presets, tile, i, conflicts))
					conflicts.add(tile)
			}
		} while (conflicts.size !== previous)
	}
	return conflicts
}

/** Why a piece can't stand here, in words the player can act on. */
export function misfit(game: PlannerGame, plan: PlannerPlan, rect: Rect & Tile, ignore?: number): string {
	const { preset } = plan
	const piece = piecesOn(game, plan).get(rect.key)
	if (!piece) {
		return '图鉴里已经没有它了。'
	}
	if (piece.skipped) {
		return '没找到在游戏里建它的办法，可以删掉。'
	}
	if (orientationIndex(piece, rect) < 0)
		return `当前占地或朝向不符合图鉴，请移除后按 ${piece.size} 重新放置。`
	if (duplicateProduct(plan, rect.key, ignore)) {
		return '同一款商品只能摆一处，请移动已摆放的商品。'
	}
	const error = placementError(plan, game.presets, rect, ignore, conflictsOn(game, plan))
	if (error) {
		return error
	}
	if (preset?.layer === 'park') {
		return parkConflict(preset, plan.terrain, plan.tiles, rect, ignore) ?? '这里放不下。'
	}
	const other = plan.tiles.find((tile, index) => index !== ignore && overlaps(tile, rect))
	if (other) {
		return `这里已经有${piecesOn(game, plan).get(other.key)?.label ?? '别的设施'}了。`
	}
	const wall = preset?.blocked.find(cell => covers(rect, cell.x, cell.y))
	if (wall) {
		return `${wall.label}：这里放不了设施。`
	}
	if (preset && !landOpen(preset, plan.open, rect)) {
		return '这块地还没有开放。'
	}
	return isMall(preset) ? '请先铺好它占用的所有通道，并避开入口。' : '这里的地形放不下它。'
}

/** Why a piece has to stay, when the game has a rule against taking it away. */
export function removalError(game: PlannerGame, plan: PlannerPlan, index: number, conflicting = false) {
	if (plan.preset?.insert && plan.tiles[index]!.key === 'facility:ship-116' && blocksLowerFloor({ ...plan, tiles: plan.tiles.toSpliced(index, 1) }, game.presets, plan))
		return '拆梯后下层楼梯需要恢复预留格，请先移开占用的设施。'
	if (plan.preset?.id.startsWith('cave-')) {
		const error = caveAccessError({ ...plan, tiles: plan.tiles.toSpliced(index, 1) }, game.presets, plan)
		if (error)
			return error
	}
	const conflicts = conflictsOn(game, plan)
	if (plan.preset && isResort(plan.preset) && losesShore(plan.preset, plan.tiles, index, undefined, conflicts))
		return '拆掉后海面会影响附近设施，请先移开它们。'
	if (conflicting)
		return
	const { key } = plan.tiles[index]!
	if (plan.preset && isCastle(game, key))
		return '城堡建成后不能拆除。'
	const tiles = plan.tiles.filter(t => !conflicts.has(t))
	if (isProtected({ ...plan, tiles }, key, game.rules)) {
		return plan.preset?.id.startsWith('planet-')
			? '这项设施不能直接拆除。'
			: moveRestriction(plan, key) ?? '这是最后一件，不能拆。可以挪动，或者先放另一件。'
	}
	const validIndex = tiles.indexOf(plan.tiles[index]!)
	if (plan.preset?.layer === 'park' && validIndex >= 0 && hasCrossing(tiles, validIndex, plan.grid.w)) {
		return '请先移开轨道上的桥或看台。'
	}
	return validIndex >= 0 && losesSupport({ ...plan, tiles }, validIndex) ? '拆掉后上方会失去支撑，先移开上面的建筑。' : undefined
}

/** Draws a ride's track or a themed area further out, or tells why it can't grow there. */
export function extendRide(plan: PlannerPlan, from: Point, to: Point): PlannerPlan | string {
	const { grid, preset, terrain, tiles } = plan
	const [start, end] = [from, to].map(({ x, y }) => y * grid.w + x) as [number, number]
	const index = tiles.findIndex(tile => tile.plot && plotCells(tile, grid.w, tile.plot.body).includes(start))
	if (index < 0 || parkKind(tiles[index]!.key) === 'fixed') {
		return '请从可扩建的轨道或区域里开始拖。'
	}
	const ride = extendPark(preset!, terrain, tiles, index, start, end)
	return typeof ride === 'string' ? ride : { ...plan, tiles: tiles.with(index, ride) }
}

/** Whether marking out a zone helps on this board: combos count inside one, or some pieces grow to a size nobody lists. */
export function usesZones({ catalog, range }: PlannerGame, { preset, zones }: Pick<Board, 'preset' | 'zones'>) {
	return range?.kind === 'zone' || zones.length > 0 || (preset?.layer !== 'park' && [...catalog.values()].some(({ size }) => size === '可变'))
}

/** Whether anything about the land itself can be changed here. */
export function hasGround(game: PlannerGame, plan: PlannerPlan) {
	const { preset, terrain } = plan
	return usesZones(game, plan) || !!preset?.areas || !!preset?.obstacle || !!terrain || isStation(preset) || terrainTools(plan).length > 0 || (!!preset && !!game.rules?.floorChange)
}

/** Names a placed piece by where it stands, so a tick outlives an expansion that moves the corner cells are counted from. */
export function spotOf(game: PlannerGame, { grid, preset }: Pick<Board, 'grid' | 'preset'>, tile: Tile) {
	const { x, y } = linkRect(grid, tile, game.anchor)
	const strip = preset?.insert
	const row = strip && y >= strip.at
		? y < strip.at + strip.count ? `insert:${y - strip.at}` : y - strip.count
		: y + (preset?.origin?.y ?? 0)
	const map = preset?.id.startsWith('baratie-') ? 'baratie' : preset?.layer ?? preset?.id ?? ''
	const spot = [map, tile.key, x + (preset?.origin?.x ?? 0), row].join(' ')
	// Keep old ticks for the default model. A different turn or track needs rebuilding.
	const piece = piecesOn(game, { preset }).get(tile.key)
	const initial = piece && inHand(game, { preset }, { key: tile.key, turns: 0 })
	const shape = tile.plot && `${tile.plot.body.join(',')}/${tile.plot.gate.join(',')}`
	if (tile.turned || tile.w !== initial?.w || tile.h !== initial.h || (tile.direction ?? initial.direction) !== initial.direction
		|| (tile.variant ?? initial.variant) !== initial.variant || (shape && shape !== `${initial.plot?.body.join(',')}/${initial.plot?.gate.join(',')}`)) {
		return `${spot} ${tile.w}x${tile.h}:${tile.direction ?? ''}:${tile.variant ?? ''}:${tile.turned ? 1 : 0}:${shape ?? ''}`
	}
	return spot
}
