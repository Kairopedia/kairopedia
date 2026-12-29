import type { Game } from '@kairopedia/schema'
import type { Piece, Plot, Preset, Rect, StationSection, TerrainEdits } from '@kairopedia/schema/grid'

import type { CatalogIcon } from '@/lib/catalog-icon'

import { bridge, connectedGround, edoRoad, facings, frontierAllows, frontierDestruct, frontierGround, frontierMove, isResort, isStation, landOpen, localDirections, losesShore, MAX_SIDE, orientations, overlaps, parkConflict, parkKind, parkNeighbors, parkTemplate, resolveAreas, stand, stationMap, stationNeighbor, structureError, temperatureError, terrainAllows, turnRide, validPlatforms, validPlot, validSections, validTerrain } from '@kairopedia/schema/grid'

import { linkRect, resizeRects } from '@/lib/layout-coordinates'

/** One placeable catalog entry. `key` is `type:id`. */
export interface PlannerPiece {
	category?: string
	cycle?: string | undefined
	h: number
	href?: string
	image?: CatalogIcon
	key: string
	label: string
	models?: string[]
	price?: number
	/** A labeled marker from a reference layout, not an item in the catalog. */
	referenceOnly?: true
	size: string
	/** No player can build it. The planner no longer offers it, but older plans may hold it. */
	skipped?: true
	temperature?: string | undefined
	w: number
}

export interface Tile extends Piece { plot?: Plot, turned?: boolean, variant?: number }

interface Catalogs { catalog: Map<string, PlannerPiece>, shelves: Map<string, PlannerPiece> }

/** Some games give the next side its own catalog entry and combo membership. */
export function modelAt(piece: PlannerPiece, index: number) {
	const way = orientations(piece.cycle, piece)[index]!
	if (!piece.models)
		return { ...way, key: piece.key }
	const key = piece.models[index]!
	return way.variant === undefined ? { ...way, key } : { h: way.h, key, w: way.w }
}

/** An old link may specify only dimensions, or mark the second side of a square. */
export function orientationIndex(piece: PlannerPiece, tile: Tile) {
	return orientations(piece.cycle, piece).findIndex((way, i) =>
		(tile.plot || (way.w === tile.w && way.h === tile.h))
		&& (tile.direction === undefined || tile.direction === way.direction)
		&& (tile.variant === undefined || tile.variant === way.variant)
		&& (!tile.turned || (i === 1 && tile.w === tile.h && tile.direction === undefined && tile.variant === undefined)))
}
interface Zone extends Rect { floorKey?: string, label: string }

export interface Board {
	grid: { h: number, w: number }
	obstacles?: boolean
	open?: string[]
	preset?: (Preset & { temperatures?: ReadonlyMap<string, string | undefined> }) | undefined
	sections?: StationSection[]
	terrain?: TerrainEdits
	tiles: Tile[]
	/** Terrain displaced by an opening from above. Null means unedited ground. */
	underOpening?: Record<number, null | number> | undefined
	zones: Zone[]
}

export interface PlannerPlan extends Board {
	layers?: Board[]
}

function inside({ h, w, x, y }: Rect, grid: Board['grid']) {
	return [h, w, x, y].every(Number.isInteger) && h > 0 && w > 0 && x >= 0 && y >= 0 && x + w <= grid.w && y + h <= grid.h
}

function free(plan: Board, rect: Tile, ignore?: number, replaceRoad = false): boolean {
	if (plan.preset?.layer === 'park')
		return inside(rect, plan.grid) && !parkConflict(plan.preset, plan.terrain, plan.tiles, rect, ignore)
	if (!inside(rect, plan.grid) || !terrainAllows(plan.preset, plan.open, rect, rect.key, plan.obstacles, plan.terrain, plan.zones) || duplicateProduct(plan, rect.key, ignore))
		return false
	// A ground edit replaces the bottom layer only. The building must still stand on it.
	const ground = plan.preset?.id.startsWith('planet-') ? frontierGround(rect.key) : undefined
	const cell = rect.y * plan.grid.w + rect.x
	return plan.tiles.every((tile, index) => index === ignore || !overlaps(tile, rect)
		|| (replaceRoad && tile.key !== rect.key && edoRoad(plan.preset, tile.key))
		|| (ground !== undefined && frontierAllows(tile, tile.key, { ...plan.terrain, [cell]: ground })))
}

export function duplicateProduct(plan: Board, key: string, ignore?: number) {
	return key.startsWith('product:') && plan.tiles.some((tile, index) => index !== ignore && tile.key === key)
}

/** Only unchanged pieces that were valid before the edit can veto it. */
export function caveAccessError(next: PlannerPlan, presets: Preset[], plan: PlannerPlan) {
	if (blocksLowerFloor(next, presets, plan))
		return '这里会阻断下层设施的通路。'
	for (const [i, tile] of next.tiles.entries()) {
		const original = plan.tiles.indexOf(tile)
		if (original >= 0 && structureError(next, presets, tile, i) && !structureError(plan, presets, tile, original))
			return '这里会阻断本层设施的通路。'
	}
}

export function placementError(plan: PlannerPlan, presets: Preset[], tile: Tile, ignore?: number, conflicts?: ReadonlySet<Tile>) {
	// Conflicts occupy space, but cannot provide a track, a shore or a supporting floor.
	const { preset } = plan
	if (conflicts?.size && preset?.id === 'pyramid') {
		const tiles = plan.tiles.filter(t => !conflicts.has(t))
		const index = ignore === undefined ? -1 : tiles.indexOf(plan.tiles[ignore]!)
		return structureError({ ...plan, tiles }, presets, tile, index < 0 ? undefined : index)
	}
	if (conflicts?.size && preset && (isResort(preset) || (preset.layer === 'park' && (tile.key === bridge || tile.key === stand)))) {
		const tiles = plan.tiles.filter((t, i) => i !== ignore && !conflicts.has(t))
		const missing = preset.layer === 'park' ? parkConflict(preset, plan.terrain, tiles, tile) : structureError({ ...plan, tiles }, presets, tile)
		if (missing)
			return missing
	}
	const error = temperatureError(preset, preset?.temperatures, plan.tiles, tile.key, ignore) ?? structureError(plan, presets, tile, ignore)
	if (error || (ignore !== undefined && plan.tiles[ignore] === tile))
		return error
	if (plan.preset?.id.startsWith('cave-')) {
		const tiles = ignore === undefined ? [...plan.tiles, tile] : plan.tiles.with(ignore, tile)
		return caveAccessError({ ...plan, tiles }, presets, plan)
	}
	if (ignore !== undefined && preset?.insert && tile.key === 'facility:ship-116' && blocksLowerFloor({ ...plan, tiles: plan.tiles.with(ignore, tile) }, presets, plan))
		return '移动后下层楼梯需要恢复预留格，请先移开占用的设施。'
	if (ignore !== undefined && preset && isResort(preset) && losesShore(preset, plan.tiles, ignore, tile, conflicts))
		return '移走后海面会影响附近设施，请先移开它们。'
}

export function fits(plan: PlannerPlan, rect: Tile, ignore?: number, presets: Preset[] = [], conflicts?: ReadonlySet<Tile>, replaceRoad = true) {
	return free(plan, rect, ignore, replaceRoad && (ignore === undefined || plan.tiles[ignore] !== rect)) && !placementError(plan, presets, rect, ignore, conflicts)
}

function fixedGate(plan: Board, key: string) {
	return isStation(plan.preset) && ['facility:facility-c109', 'facility:facility-c204', 'facility:facility-c110', 'facility:facility-c201'].includes(key)
}

export function moveRestriction(plan: Board, key: string, grip?: { tile: Tile, x: number, y: number }) {
	if (grip?.tile.plot && parkKind(key) === 'zone') {
		const { tile, x, y } = grip
		const cell = Math.floor(y) * tile.w + Math.floor(x)
		const body = tile.plot!.body
		if (!body.includes(cell) || parkNeighbors(tile, cell).filter(i => body.includes(i)).length === 4)
			return '请从区域边缘拖动，避开出入口。'
	}
	if (plan.preset?.id === 'planet')
		return '此地图请先拆除再建造。'
	if (plan.preset?.id.startsWith('planet-') && !frontierMove(key))
		return '这项设施不能直接搬移。'
	if (fixedGate(plan, key))
		return '闸机不能移动或拆除。'
	if ((isStation(plan.preset) && key === 'facility:facility-c124') || (plan.preset?.insert && key === 'facility:ship-116'))
		return '不能直接移动，请先拆除再建造。'
	return undefined
}

export function isProtected(plan: Board, key: string, rules: Game['layoutRules']) {
	if (plan.preset?.id.startsWith('planet-'))
		return !frontierDestruct(key)
	return fixedGate(plan, key) || (!!plan.preset && !!rules?.keepLast?.includes(key) && plan.tiles.filter(tile => tile.key === key).length === 1)
}

/** Links from before buildings had a facing, and blank grids, leave it out. The front is what their pictures show. */
function faced(preset: Preset | undefined, tile: Tile): Tile {
	if (tile.direction !== undefined)
		return tile
	const ways = facings(preset, tile.key, tile)
	return ways.length === 0 ? tile : { ...tile, direction: tile.w < tile.h && ways.includes(1) ? 1 : ways[0]! }
}

export function changeBoard(plan: PlannerPlan, grid: Board['grid'], preset: Preset | undefined, anchor: Game['layoutAnchor'], open?: string[], presets: Preset[] = []): PlannerPlan {
	const { layers = [], ...current } = plan
	const saved = layers.find(board => board.preset?.layer === preset?.layer)
	// A blank grid cannot represent linked floors or the usable interior of a track.
	const separate = isStation(current.preset) || current.preset?.id.startsWith('cave-') || current.preset?.layer?.startsWith('store-')
		|| current.preset?.layer === 'park' || current.preset?.insert
		|| (!current.preset && layers.length && (preset?.insert || isStation(preset) || preset?.id.startsWith('cave-')))
	const switching = plan.preset?.layer !== preset?.layer && (saved || separate || (plan.preset && preset) || preset?.layer?.startsWith('store-'))
	const source = switching ? saved : current
	const next: PlannerPlan = { grid: { h: grid.h, w: grid.w }, preset, tiles: [], zones: [] }
	if (preset?.obstacle) {
		next.obstacles = preset.obstacle.locked || (source?.preset?.obstacle ? !!source.obstacles : true)
	}
	if (switching) {
		next.layers = layers.filter(board => board !== source)
		const from = current.preset
		const staged = from?.layer && !from.insert && presets.some(p => p.layer === from.layer && p.id !== from.id)
		if (!from || current.tiles.length || current.zones.length || current.open?.length || from.obstacle || current.terrain || isStation(from) || staged || (from.insert && !preset)) {
			next.layers.push(current)
		}
		// Revisiting a saved map is not a resize. Its old conflicts and custom dimensions are part of the draft.
		if (saved && saved.preset?.id === preset?.id && !open)
			return { ...saved, ...(next.layers.length && { layers: next.layers }) }
	}
	else if (layers.length) {
		next.layers = layers
	}
	if (preset?.areas)
		next.open = resolveAreas(preset, open ?? source?.open ?? [])
	// A ship changes length as a whole. Update saved decks at their own insertion seams.
	if (preset?.insert && presets.length && next.layers) {
		next.layers = next.layers.flatMap((layer) => {
			if (!layer.preset?.insert || layer.preset.h === preset.h)
				return [layer]
			const deck = presets.find(p => p.layer === layer.preset?.layer && p.h === preset.h)
			return deck ? [changeBoard(layer, deck, deck, anchor)] : []
		})
	}
	if (source) {
		if (source.underOpening && preset?.id === source.preset?.id)
			next.underOpening = source.underOpening
		if (preset && source.sections && source.preset?.id === preset.id) {
			next.sections = source.sections
			next.preset = stationMap(preset, source.sections)
		}
		const from = preset && source.preset ? source.preset : source.grid
		const to = preset && source.preset ? preset : grid
		next.zones = resizeRects(source.zones, from, to, anchor)
		if (source.terrain && preset && !preset.obstacle?.locked) {
			const cells = Object.entries(source.terrain).map(([i, code]) => ({ code, h: 1, w: 1, x: Number(i) % from.w, y: Math.floor(Number(i) / from.w) }))
			const kept = resizeRects(cells, from, to, anchor).filter(cell => landOpen(preset, next.open, cell))
			const edits = new Map(kept.map(cell => [cell.y * to.w + cell.x, cell.code]))
			if (preset.id === 'park-grow' && source.preset?.id === 'park-full') {
				// Roads on the full map aren't evidence of expansion unless connected to the start.
				const connected = connectedGround(preset, new Set(edits.keys()))
				for (const i of edits.keys()) {
					if (!connected.has(i))
						edits.delete(i)
				}
			}
			if (edits.size)
				next.terrain = Object.fromEntries(edits)
		}
		const tiles = resizeRects(source.tiles, from, to, anchor)
		if (preset?.layer === 'park') {
			// A crossing needs its track even if the player moved it onto a newer ride.
			const crossing = (tile: Tile) => Number(tile.key === bridge || tile.key === stand)
			tiles.sort((a, b) => crossing(a) - crossing(b))
		}
		for (const rect of tiles) {
			// Custom grids use single-cell markers for rides and ground paints.
			const ride = preset?.layer === 'park' && !rect.plot ? parkTemplate(rect.key) : undefined
			const tile = ride ? { ...rect, ...turnRide(ride, rect.direction ?? 2), direction: rect.direction } : rect
			// Validate support and neighboring floors only after every tile has migrated.
			if (!free(next, tile))
				continue
			const ground = preset?.id.startsWith('planet-') ? frontierGround(tile.key) : undefined
			if (ground !== undefined) {
				next.terrain ??= {}
				next.terrain[tile.y * grid.w + tile.x] = ground
			}
			else {
				next.tiles.push(faced(preset, tile))
			}
		}
		// The surviving machines, not just the ones visited so far, determine available fronts.
		if (preset?.layer === 'arcade') {
			for (const tile of next.tiles) {
				const ways = localDirections(next, tile)
				if (ways?.length && !ways.includes(tile.direction ?? -1))
					tile.direction = ways[0]!
			}
		}
	}
	return next
}

export function blocksLowerFloor(next: PlannerPlan, presets: Preset[], previous: PlannerPlan) {
	const p = next.preset
	if (p?.insert) {
		// Shrinking the ship or disconnecting a stair can invalidate a saved landing.
		const decks = [next, ...next.layers ?? []]
		const old = [previous, ...previous.layers ?? []]
		return decks.some((deck) => {
			const original = old.find(board => board.preset?.layer === deck.preset?.layer)
			if (!original)
				return false
			return deck.tiles.some((tile, i) => {
				if (tile.key !== 'facility:ship-116' || !structureError({ ...deck, layers: decks }, presets, tile, i))
					return false
				const index = original.tiles.findIndex(t => t.key === tile.key && t.x === tile.x && t.y === tile.y)
				return index >= 0 && !structureError({ ...original, layers: old }, presets, original.tiles[index]!, index)
			})
		})
	}
	if (!p || !(isStation(p) || p.id.startsWith('cave-')))
		return false
	if (isStation(p) && p.layer === previous.preset?.layer && p.id !== previous.preset?.id) {
		// A surviving stair's model can still fit after its approach has been cut off.
		for (const [i, tile] of next.tiles.entries()) {
			const old = previous.tiles.findIndex(t => t.key === tile.key && t.x === tile.x && t.y === tile.y)
			if (old >= 0 && !structureError(previous, presets, previous.tiles[old]!, old) && structureError(next, presets, tile, i))
				return true
		}
	}
	const layer = isStation(p) ? stationNeighbor(p, -1) : `cave-${p.origin!.y + 1}`
	const lower = next.layers?.find(board => board.preset?.layer === layer)
	if (!lower)
		return false
	const after = { ...lower, layers: [next, ...next.layers ?? []] }
	const original = previous.layers?.find(board => board.preset?.layer === layer) ?? lower
	const before = { ...original, layers: [previous, ...previous.layers ?? []] }
	return lower.tiles.some((tile, i) => structureError(after, presets, tile, i) && !structureError(before, presets, tile, i))
}

export function counts(plan: PlannerPlan) {
	const boards = [plan, ...plan.layers ?? []]
	return {
		terrain: boards.reduce((n, board) => n + Object.keys(board.terrain ?? {}).length, 0),
		tiles: boards.reduce((n, board) => n + board.tiles.length, 0),
		zones: boards.reduce((n, board) => n + board.zones.length, 0),
	}
}

function pack(board: Board, anchor: Game['layoutAnchor']) {
	const toLink = <T extends Rect>(rect: T) => linkRect(board.grid, rect, board.preset && anchor)
	const edits: [number, number, number][] = []
	for (const [i, code] of Object.entries(board.terrain ?? {})) {
		const last = edits.at(-1)
		if (last && last[2] === code && last[0] + last[1] === Number(i))
			last[1]++
		else edits.push([Number(i), 1, code])
	}
	return {
		b: board.obstacles || undefined,
		e: edits.length ? edits : undefined,
		g: [board.grid.w, board.grid.h] as const,
		o: board.open,
		p: board.preset?.id,
		s: board.sections,
		t: board.tiles.map(toLink).map(tile => [tile.key, tile.x, tile.y, tile.w, tile.h, ...tile.direction !== undefined ? [tile.plot ?? 0, tile.direction] : tile.plot ? [tile.plot] : tile.variant !== undefined ? [2, tile.variant] : tile.turned ? [1] : []] as const),
		u: board.underOpening,
		z: board.zones.map(toLink).map(zone => [zone.x, zone.y, zone.w, zone.h, zone.label, zone.floorKey ?? ''] as const),
	}
}

export function encodePlan(plan: PlannerPlan, anchor: Game['layoutAnchor']): string {
	const data = { ...pack(plan, anchor), l: plan.layers?.length ? plan.layers.map(board => pack(board, anchor)) : undefined, v: 1 }
	let binary = ''
	for (const byte of new TextEncoder().encode(JSON.stringify(data))) {
		binary += String.fromCodePoint(byte)
	}
	return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

type Packed = ReturnType<typeof pack>

// Keep the original footprint even if a catalog correction or a new obstacle conflicts with it.
function unpack(data: Packed, presets: Preset[], anchor: Game['layoutAnchor'], game?: Catalogs): Board {
	const [w, h] = data.g
	if (![w, h].every(side => Number.isInteger(side) && side >= 1 && side <= MAX_SIDE)) {
		throw new Error('Invalid grid')
	}
	const grid = { h, w }
	const preset = presets.find(item => item.id === data.p && item.w === w && item.h === h)
	if (data.p !== undefined && !preset)
		throw new Error('Invalid preset')
	if (data.s !== undefined && !validSections(preset, data.s))
		throw new Error('Invalid station sections')
	const terrain: TerrainEdits = {}
	let end = 0
	for (const [i, length, code] of data.e ?? []) {
		if (!Number.isInteger(i) || !Number.isInteger(length) || i < end || length < 1 || i + length > w * h)
			throw new Error('Invalid terrain range')
		end = i + length
		for (let cell = i; cell < end; cell++) terrain[cell] = code
	}
	if (data.o !== undefined && (!Array.isArray(data.o) || data.o.some(id => typeof id !== 'string')))
		throw new Error('Invalid area list')
	const open = resolveAreas(preset, data.o ?? [])
	if (end && !validTerrain(preset, terrain, open))
		throw new Error('Invalid terrain')
	if (data.u !== undefined && (!preset?.id.startsWith('cave-') || !data.u || typeof data.u !== 'object' || Array.isArray(data.u)
		|| Object.entries(data.u).some(([x, code]) => ![98, 99, 100].includes(terrain[Number(x)]!)
			|| !validTerrain(preset, { [x]: code ?? 6 }) || (code !== null && [98, 99, 100].includes(code))))) {
		throw new Error('Invalid terrain under opening')
	}
	const fromLink = <T extends Rect>(rect: T) => {
		if (!inside(rect, grid)) {
			throw new Error('Invalid rectangle')
		}
		return linkRect(grid, rect, data.p ? anchor : undefined)
	}
	const board: Board = {
		grid,
		...(preset?.obstacle && { obstacles: preset.obstacle.locked || data.b === true }),
		...(preset?.areas && { open }),
		preset: data.s ? stationMap(preset!, data.s) : preset,
		...(data.s && { sections: data.s }),
		...(end && { terrain }),
		...(data.u && { underOpening: data.u }),
		tiles: data.t.map(([key, x, y, w, h, turned, value]) => {
			const plot = typeof turned === 'object' ? turned : undefined
			if (typeof key !== 'string') {
				throw new TypeError('Invalid piece')
			}
			const tile: Tile = fromLink({ h, key, ...(plot && { plot }), ...(turned === 1 && { turned: true }), w, x, y })
			// A misplaced shelf still needs its own orientation table, even on a product board.
			const piece = (key.startsWith('shelf:') ? game?.shelves : game?.catalog)?.get(key)
			if (value !== undefined || turned === 2) {
				if (typeof value !== 'number' || (!plot && turned !== 0 && turned !== 2))
					throw new Error('Invalid direction')
				if (turned === 2)
					tile.variant = value
				// Old four-way lifts retain their axis on both floors.
				else if (isStation(preset) && key === 'facility:facility-c124' && (value === 0 || value === 3))
					tile.direction = value === 0 ? 2 : 1
				else tile.direction = value
				const index = piece ? orientationIndex(piece, tile) : -1
				if (piece ? index < 0 : turned === 2 || !facings(preset, key, tile).includes(tile.direction!))
					throw new Error('Invalid direction')
				return piece?.models ? { ...modelAt(piece, index), x: tile.x, y: tile.y } : tile
			}
			if (piece?.cycle && tile.plot)
				return { ...tile, direction: 2 }
			if (piece?.cycle) {
				const index = orientationIndex(piece, tile)
				if (index < 0)
					return tile
				if (!tile.turned && isResort(preset))
					return faced(preset, tile)
				return { ...modelAt(piece, index), x: tile.x, y: tile.y }
			}
			return faced(preset, tile)
		}),
		zones: data.z.map(([x, y, w, h, label, floorKey]) => {
			if (floorKey !== undefined && typeof floorKey !== 'string')
				throw new TypeError('Invalid floor')
			return fromLink({ ...(floorKey && { floorKey }), h, label: String(label).slice(0, 20), w, x, y })
		}),
	}
	if (board.zones.some((zone, i) => board.zones.some((other, j) => j < i && overlaps(zone, other))))
		throw new Error('Overlapping zones')
	for (const [i, tile] of board.tiles.entries()) {
		if ((tile.plot && preset && preset.layer !== 'park') || ((tile.plot || preset?.layer === 'park') && !validPlot(tile)))
			throw new Error('Invalid ride')
		if (data.t[i]![6] !== undefined || data.t[i]![5] === 1)
			continue
		const piece = game?.catalog.get(tile.key)
		if (piece && orientationIndex(piece, tile) < 0)
			continue
		const direction = localDirections(board, tile)?.[0]
		if (direction !== undefined)
			tile.direction = direction
	}
	if (preset?.id.startsWith('planet-')) {
		board.tiles = board.tiles.filter((tile, index) => {
			const ground = frontierGround(tile.key)
			if (ground === undefined)
				return true
			const i = tile.y * w + tile.x
			if (tile.w !== 1 || tile.h !== 1 || terrain[i] !== undefined || !free(board, tile, index))
				throw new Error('Invalid ground marker')
			terrain[i] = ground
			board.terrain = terrain
			return false
		})
	}
	return board
}

export function decodePlan(text: string, presets: Preset[], anchor: Game['layoutAnchor'], game?: Catalogs): null | PlannerPlan {
	try {
		const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
		const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, char => char.codePointAt(0)!))) as Packed & { l?: Packed[], v: number }
		if (data.v !== 1) {
			return null
		}
		const plan: PlannerPlan = unpack(data, presets, anchor, game)
		if (data.l) {
			plan.layers = data.l.map(board => unpack(board, presets, anchor, game))
		}
		const boards = [plan, ...plan.layers ?? []]
		if (new Set(boards.map(b => b.preset?.layer)).size !== boards.length || !validPlatforms(boards, presets))
			return null
		if (new Set(boards.filter(b => b.preset?.insert).map(b => b.grid.h)).size > 1)
			return null
		// Openings span adjacent floors, including when the link opens on a custom grid.
		const caves = new Map<number, Board>()
		for (const board of boards) {
			if (!board.preset?.id.startsWith('cave-'))
				continue
			const depth = board.preset.origin!.y
			if (caves.has(depth))
				return null
			caves.set(depth, board)
		}
		for (const [depth, board] of caves) {
			for (const [x, code] of Object.entries(board.terrain ?? {})) {
				if ((code === 98 || code === 100) && ![99, 100].includes(caves.get(depth + 1)?.terrain?.[Number(x)] ?? 0))
					return null
				if ((code === 99 || code === 100) && ![98, 100].includes(caves.get(depth - 1)?.terrain?.[Number(x)] ?? 0))
					return null
			}
		}
		return plan
	}
	catch {
		return null
	}
}
