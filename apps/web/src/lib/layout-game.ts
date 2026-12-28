import type { AccentColor, ComboRange, ComboRating, Game } from '@kairopedia/schema'
import type { Preset, Rect } from '@kairopedia/schema/grid'

import type { Footprint, Point } from '@/lib/layout-arrange'
import type { Goal, GoalState, PlannerCombo } from '@/lib/layout-combos'
import type { Board, PlannerPiece, PlannerPlan, Tile } from '@/lib/layout-plan'
import type { packPreset, PlannerMap } from '@/lib/layout-presets'

import { canRotate, covers, extendPark, facings, frontierGround, hasCrossing, isMall, isStation, landOpen, losesSupport, overlaps, parkConflict, parkKind, parkTemplate, plotCells, resolveAreas, structureError } from '@kairopedia/schema/grid'

import { arrange } from '@/lib/layout-arrange'
import { groupGoals, trackGoals } from '@/lib/layout-combos'
import { linkRect } from '@/lib/layout-coordinates'
import { changeBoard, decodePlan, duplicateProduct, encodePlan, fits, isProtected, moveRestriction } from '@/lib/layout-plan'
import { plannerMaps, unpackPreset } from '@/lib/layout-presets'
import { terrainTools } from '@/lib/layout-terrain'
import { homeCell } from '@/lib/layout-view'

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
	const presets = packed.map(unpackPreset)
	const shelves = presets.some(({ layer }) => layer?.startsWith('store-')) ? presets.filter(({ layer }) => !layer) : []
	return {
		...rest,
		catalog: new Map(pieces.map(piece => [piece.key, piece])),
		goals: groupGoals(combos),
		maps: plannerMaps(presets),
		presets,
		references: references.flatMap(({ plan: text, ...reference }) => {
			const plan = decodePlan(text, presets, rest.anchor)
			return plan ? [{ ...reference, plan }] : []
		}),
		shelves: new Map(shelves.map(({ id, label }) => {
			const key = `shelf:${id}`
			return [key, { h: 1, key, label: label.replace('货柜 · ', ''), size: '1×1', w: 1 }]
		})),
	}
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

/** Ratings that hurt. The planner warns about them and never offers to complete them. */
export function isHarmful({ rating }: Pick<Goal, 'rating'>) {
	return rating === 'bad' || rating === 'poor'
}

/** A combo's name, or what it takes when the game gives it none. */
export function goalName({ catalog }: PlannerGame, { name, variants }: Goal) {
	return name ?? variants[0]!.keys.map(key => catalog.get(key)?.label).join(' + ')
}

export function goalStates(game: PlannerGame, board: Pick<Board, 'preset' | 'tiles' | 'zones'>) {
	return game.range && !isStore(board) ? trackGoals(board, game.goals, game.range) : []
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

export function titleOf({ maps }: PlannerGame, { grid, preset }: Pick<Board, 'grid' | 'preset'>) {
	for (const map of maps) {
		const stage = map.stages.find(item => item.preset.id === preset?.id)
		if (stage) {
			return [map.label, map.stages.length > 1 && stage.label].filter(Boolean).join(' · ')
		}
	}
	return `自定义 ${grid.w}×${grid.h}`
}

/** What the placed pieces cost to build, and how many of them have no listed cost. */
export function costOf(game: PlannerGame, board: Pick<Board, 'preset' | 'tiles'>) {
	const pieces = piecesOn(game, board)
	const prices = board.tiles.map(tile => pieces.get(tile.key)?.price)
	return {
		total: prices.reduce<number>((sum, price) => sum + (price ?? 0), 0),
		unlisted: prices.filter(price => price === undefined).length,
	}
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

/** A combo to put on the map. `goal` holds only the recipe to use for it, `index` finds it among the game's goals. */
export interface ComboTarget { goal: Goal, index: number }

/** What a link from the combo list or the catalog brings along to put on the map: a combo, or a single piece. */
export type Target = ComboTarget | { key: string }

/** Reads the target an address names. A combo keeps the recipe the player picked, even where the planner merges several. */
export function readTarget(game: PlannerGame, hash: string): Target | undefined {
	const link = new URLSearchParams(hash.replace('#', ''))
	const piece = game.catalog.get(link.get('piece') ?? '')
	if (piece && !piece.skipped) {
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
	return arrange(plan, goal, {
		focus: { x: Math.floor(focus.x), y: Math.floor(focus.y) },
		footprints: key => footprintsOf(game, plan, key),
		goals: game.goals,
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
	return [0, Number(canTurn(game, plan, target.key))].some((turns) => {
		const piece = inHand(game, plan, { key: target.key, turns })
		return Array.from({ length: plan.grid.w * plan.grid.h }, (_, i) => i)
			.some(i => fits(plan, { ...piece, x: i % plan.grid.w, y: Math.floor(i / plan.grid.w) }, undefined, game.presets))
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
	const next = changeBoard(plan, grid, preset, game.anchor, open, game.presets)
	return next.tiles.length > 0 || next.zones.length > 0 ? next : { ...next, zones: startingZones(game, preset) }
}

/** A plan left on its store floor, turned to its shelf. The floor holds whole shelves, so a target never fits there. */
export function toShelf(game: PlannerGame, plan: PlannerPlan, target: Target) {
	const { grid, preset } = plan.layers?.find(board => !isStore(board)) ?? firstPlan(game, target)
	return switchMap(game, plan, grid, preset)
}

function mayRotate(game: PlannerGame, key: string) {
	return !game.markerType && canRotate(game.id) && canRotate(game.id, key, game.rules)
}

export function canTurn(game: PlannerGame, board: Pick<Board, 'preset'>, key: string) {
	const piece = piecesOn(game, board).get(key)
	return !!piece && mayRotate(game, key) && (facings(board.preset, key).length > 0 || piece.w !== piece.h || !!game.rules?.rotate)
}

/** Every way a piece can be put down. */
export function footprintsOf(game: PlannerGame, board: Pick<Board, 'preset'>, key: string): Footprint[] {
	const { h, w } = piecesOn(game, board).get(key)!
	const ways = facings(board.preset, key)
	if (ways.length > 0) {
		return ways.map(direction => direction % 2 ? { direction, h: w, w: h } : { direction, h, w })
	}
	return w !== h && mayRotate(game, key) ? [{ h, w }, { h: w, w: h }] : [{ h, w }]
}

/** The piece in hand after some turns, sized the way it will be put down. Rides come with their entrance. */
export function inHand(game: PlannerGame, board: Pick<Board, 'preset'>, { key, turns }: { key: string, turns: number }): Footprint & Pick<Tile, 'key' | 'plot'> {
	const { h, w } = piecesOn(game, board).get(key)!
	const ride = board.preset?.layer === 'park' ? parkTemplate(key) : undefined
	if (ride) {
		return { h: ride.h, key, plot: ride.plot, w: ride.w }
	}
	if (facings(board.preset, key).length > 0) {
		const ways = footprintsOf(game, board, key)
		return { key, ...ways[turns % ways.length]! }
	}
	return turns % 2 ? { h: w, key, turned: w === h, w: h } : { h, key, w }
}

/** A placed piece turned once, against each corner it covers now. The first one that fits is the one to use. */
export function turnsOf(board: Pick<Board, 'preset'>, tile: Tile): Tile[] {
	const ways = facings(board.preset, tile.key)
	const next = {
		...tile,
		h: tile.w,
		...(ways.length > 0 ? { direction: ways[(ways.indexOf(tile.direction!) + 1) % ways.length]! } : { turned: tile.w === tile.h && !tile.turned }),
		w: tile.h,
	}
	return [0, tile.h - tile.w].flatMap(dy => [0, tile.w - tile.h].map(dx => ({ ...next, x: tile.x + dx, y: tile.y + dy })))
}

/** Puts a piece down. Some games list grounds among their facilities, and those repaint the cell instead. */
export function putDown(plan: PlannerPlan, tile: Tile): PlannerPlan {
	const ground = plan.preset?.id.startsWith('planet-') ? frontierGround(tile.key) : undefined
	return ground === undefined
		? { ...plan, tiles: [...plan.tiles, tile] }
		: { ...plan, terrain: { ...plan.terrain, [tile.y * plan.grid.w + tile.x]: ground } }
}

/** The grounds of this map that only take certain pieces, this one among them. */
export function groundsFor({ preset }: Pick<Board, 'preset'>, key: string) {
	return Object.entries(preset?.terrainOnly ?? {}).flatMap(([label, keys]) => keys.includes(key) ? [label] : [])
}

/** Pieces an old link or a corrected catalog left where the game would not allow them, or that it never lets anyone build. */
export function conflictsOn(game: PlannerGame, plan: PlannerPlan): ReadonlySet<Tile> {
	const pieces = piecesOn(game, plan)
	return new Set(plan.tiles.filter((tile, index) => {
		const piece = pieces.get(tile.key)
		const turns = mayRotate(game, tile.key)
		return !piece || piece.skipped || !fits(plan, tile, index, game.presets)
			|| (tile.turned && (!turns || !game.rules?.rotate || tile.w !== tile.h))
			|| !(tile.plot || (tile.w === piece.w && tile.h === piece.h) || (turns && tile.w === piece.h && tile.h === piece.w))
	}))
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
	if (duplicateProduct(plan, rect.key, ignore)) {
		return '同一款商品只能摆一处，请移动已摆放的商品。'
	}
	if (preset?.layer === 'park') {
		return parkConflict(preset, plan.terrain, plan.tiles, rect, ignore) ?? '这里放不下。'
	}
	const error = structureError(plan, game.presets, rect, ignore)
	if (error) {
		return error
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
export function removalError(game: PlannerGame, plan: PlannerPlan, index: number) {
	const { key } = plan.tiles[index]!
	if (isProtected(plan, key, game.rules)) {
		return plan.preset?.id.startsWith('planet-')
			? '这项设施不能直接拆除。'
			: moveRestriction(plan, key) ?? '这是最后一件，不能拆。可以挪动，或者先放另一件。'
	}
	if (plan.preset?.layer === 'park' && hasCrossing(plan.tiles, index, plan.grid.w)) {
		return '请先移开轨道上的桥或看台。'
	}
	return losesSupport(plan, index) ? '拆掉后上方会失去支撑，先移开上面的建筑。' : undefined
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
export function spotOf({ anchor }: PlannerGame, { grid, preset }: Pick<Board, 'grid' | 'preset'>, tile: Tile) {
	const { x, y } = linkRect(grid, tile, preset && anchor)
	return [preset?.layer ?? preset?.id ?? '', tile.key, x + (preset?.origin?.x ?? 0), y + (preset?.origin?.y ?? 0)].join(' ')
}
