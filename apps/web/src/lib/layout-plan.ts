import type { Game } from '@kairopedia/schema'
import type { Piece, Plot, Preset, Rect, StationSection, TerrainEdits } from '@kairopedia/schema/grid'

import type { CatalogIcon } from '@/lib/catalog-icon'

import { facings, frontierDestruct, frontierMove, isResort, isStation, landOpen, MAX_SIDE, overlaps, parkConflict, resolveAreas, stationMap, stationNeighbor, structureError, terrainAllows, validPlot, validSections, validTerrain } from '@kairopedia/schema/grid'

import { linkRect, resizeRects } from '@/lib/layout-coordinates'

/** One placeable catalog entry. `key` is `type:id`. */
export interface PlannerPiece {
	category?: string
	h: number
	href?: string
	image?: CatalogIcon
	key: string
	label: string
	price?: number
	size: string
	/** No player can build it. The planner no longer offers it, but older plans may hold it. */
	skipped?: true
	w: number
}

export interface Tile extends Piece { plot?: Plot, turned?: boolean }
interface Zone extends Rect { floorKey?: string, label: string }

export interface Board {
	grid: { h: number, w: number }
	obstacles?: boolean
	open?: string[]
	preset?: Preset | undefined
	sections?: StationSection[]
	terrain?: TerrainEdits
	tiles: Tile[]
	zones: Zone[]
}

export interface PlannerPlan extends Board {
	layers?: Board[]
}

function inside({ h, w, x, y }: Rect, grid: Board['grid']) {
	return [h, w, x, y].every(Number.isInteger) && h > 0 && w > 0 && x >= 0 && y >= 0 && x + w <= grid.w && y + h <= grid.h
}

function free(plan: Board, rect: Tile, ignore?: number): boolean {
	if (plan.preset?.layer === 'park')
		return inside(rect, plan.grid) && !parkConflict(plan.preset, plan.terrain, plan.tiles, rect, ignore)
	return inside(rect, plan.grid) && terrainAllows(plan.preset, plan.open, rect, rect.key, plan.obstacles, plan.terrain)
		&& !duplicateProduct(plan, rect.key, ignore)
		&& plan.tiles.every((tile, index) => index === ignore || !overlaps(tile, rect))
}

export function duplicateProduct(plan: Board, key: string, ignore?: number) {
	return key.startsWith('product:') && plan.tiles.some((tile, index) => index !== ignore && tile.key === key)
}

export function fits(plan: PlannerPlan, rect: Tile, ignore?: number, presets: Preset[] = []) {
	return free(plan, rect, ignore) && !structureError(plan, presets, rect, ignore)
}

function fixedGate(plan: Board, key: string) {
	return isStation(plan.preset) && ['facility:facility-c109', 'facility:facility-c204', 'facility:facility-c110', 'facility:facility-c201'].includes(key)
}

export function moveRestriction(plan: Board, key: string) {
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
	const ways = facings(preset, tile.key)
	return ways.length === 0 || ways.includes(tile.direction!) ? tile : { ...tile, direction: tile.w < tile.h ? 1 : ways[0]! }
}

export function changeBoard(plan: PlannerPlan, grid: Board['grid'], preset: Preset | undefined, anchor: Game['layoutAnchor'], open?: string[], presets: Preset[] = []): PlannerPlan {
	const { layers = [], ...current } = plan
	const saved = layers.find(board => board.preset?.layer === preset?.layer)
	const switching = plan.preset?.layer !== preset?.layer && (saved || (plan.preset && preset) || preset?.layer?.startsWith('store-'))
	const source = switching ? saved : current
	const next: PlannerPlan = { grid: { h: grid.h, w: grid.w }, preset, tiles: [], zones: [] }
	if (preset?.obstacle) {
		next.obstacles = preset.obstacle.locked || (source?.preset?.obstacle ? !!source.obstacles : true)
	}
	if (switching) {
		next.layers = layers.filter(board => board !== source)
		if (current.tiles.length || current.zones.length || current.open?.length || current.preset?.obstacle || current.terrain || isStation(current.preset)) {
			next.layers.push(current)
		}
	}
	else if (layers.length) {
		next.layers = layers
	}
	// A ship changes length as a whole. Update saved decks at their own insertion seams.
	if (preset?.insert && presets.length && next.layers) {
		next.layers = next.layers.flatMap((layer) => {
			if (layer.preset?.h === preset.h)
				return [layer]
			const deck = presets.find(p => p.layer === layer.preset?.layer && p.h === preset.h)
			return deck ? [changeBoard(layer, deck, deck, anchor)] : []
		})
	}
	if (source) {
		if (preset && source.sections && source.preset?.id === preset.id) {
			next.sections = source.sections
			next.preset = stationMap(preset, source.sections)
		}
		if (preset?.areas) {
			next.open = resolveAreas(preset, open ?? source.open ?? [])
		}
		const from = preset && source.preset ? source.preset : source.grid
		const to = preset && source.preset ? preset : grid
		if (source.terrain && preset && !preset.obstacle?.locked) {
			const cells = Object.entries(source.terrain).map(([i, code]) => ({ code, h: 1, w: 1, x: Number(i) % from.w, y: Math.floor(Number(i) / from.w) }))
			const kept = resizeRects(cells, from, to, anchor).filter(cell => landOpen(preset, next.open, cell))
			if (kept.length)
				next.terrain = Object.fromEntries(kept.map(cell => [cell.y * to.w + cell.x, cell.code]))
		}
		for (const tile of resizeRects(source.tiles, from, to, anchor)) {
			// Validate support and neighboring floors only after every tile has migrated.
			if (free(next, tile)) {
				next.tiles.push(!preset && tile.direction !== undefined ? { ...tile, direction: undefined } : faced(preset, tile))
			}
		}
		next.zones = resizeRects(source.zones, from, to, anchor)
	}
	return next
}

export function blocksLowerFloor(next: PlannerPlan, presets: Preset[], previous: PlannerPlan) {
	const p = next.preset
	if (!p || !(isStation(p) || p.id.startsWith('cave-')))
		return false
	const layer = isStation(p) ? stationNeighbor(p, -1) : `cave-${p.origin!.y + 1}`
	const lower = next.layers?.find(board => board.preset?.layer === layer)
	if (!lower)
		return false
	const after = { ...lower, layers: [next, ...next.layers ?? []] }
	const before = { ...lower, layers: [previous, ...previous.layers ?? []] }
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
		t: board.tiles.map(toLink).map(tile => [tile.key, tile.x, tile.y, tile.w, tile.h, ...tile.plot ? [tile.plot] : tile.direction !== undefined ? [0, tile.direction] : tile.turned ? [1] : []] as const),
		z: board.zones.map(toLink).map(zone => [zone.x, zone.y, zone.w, zone.h, zone.label, zone.floorKey ?? ''] as const),
	}
}

export function encodePlan(plan: PlannerPlan, anchor: Game['layoutAnchor']): string {
	const data = { ...pack(plan, anchor), l: plan.layers?.map(board => pack(board, anchor)), v: 1 }
	let binary = ''
	for (const byte of new TextEncoder().encode(JSON.stringify(data))) {
		binary += String.fromCodePoint(byte)
	}
	return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

type Packed = ReturnType<typeof pack>

// Keep the original footprint even if a catalog correction or a new obstacle conflicts with it.
function unpack(data: Packed, presets: Preset[], anchor: Game['layoutAnchor']): Board {
	const [w, h] = data.g
	if (![w, h].every(side => Number.isInteger(side) && side >= 1 && side <= MAX_SIDE)) {
		throw new Error('Invalid grid')
	}
	const grid = { h, w }
	const preset = presets.find(item => item.id === data.p && item.w === w && item.h === h)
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
	if (end && !validTerrain(preset, terrain))
		throw new Error('Invalid terrain')
	const fromLink = <T extends Rect>(rect: T) => {
		if (!inside(rect, grid)) {
			throw new Error('Invalid rectangle')
		}
		return linkRect(grid, rect, data.p ? anchor : undefined)
	}
	return {
		grid,
		...(preset?.obstacle && { obstacles: preset.obstacle.locked || data.b === true }),
		...(preset?.areas && { open: resolveAreas(preset, data.o ?? []) }),
		preset: data.s ? stationMap(preset!, data.s) : preset,
		...(data.s && { sections: data.s }),
		...(end && { terrain }),
		tiles: data.t.map(([key, x, y, w, h, turned, direction]) => {
			const plot = typeof turned === 'object' ? turned : undefined
			if (plot && ((preset && preset.layer !== 'park') || !validPlot({ h, key, plot, w, x, y })))
				throw new Error('Invalid ride')
			if (direction !== undefined && (typeof direction !== 'number' || !(isStation(preset) || isResort(preset)) || ![0, 1, 2, 3].includes(direction)))
				throw new Error('Invalid direction')
			if (typeof key !== 'string') {
				throw new TypeError('Invalid piece')
			}
			return faced(preset, fromLink({ ...(direction !== undefined && { direction }), h, key, ...(plot && { plot }), ...(turned === 1 && { turned: true }), w, x, y }))
		}),
		zones: data.z.map(([x, y, w, h, label, floorKey]) => fromLink({ ...(floorKey && { floorKey }), h, label: String(label).slice(0, 20), w, x, y })),
	}
}

export function decodePlan(text: string, presets: Preset[], anchor: Game['layoutAnchor']): null | PlannerPlan {
	try {
		const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
		const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, char => char.codePointAt(0)!))) as Packed & { l?: Packed[], v: number }
		if (data.v !== 1) {
			return null
		}
		const plan: PlannerPlan = unpack(data, presets, anchor)
		if (data.l) {
			plan.layers = data.l.map(board => unpack(board, presets, anchor))
		}
		return plan
	}
	catch {
		return null
	}
}
