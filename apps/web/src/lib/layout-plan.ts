import type { Game } from '@kairopedia/schema'
import type { Preset, Rect, TerrainEdits } from '@kairopedia/schema/grid'

import { landOpen, MAX_SIDE, overlaps, resolveAreas, terrainAllows, validTerrain } from '@kairopedia/schema/grid'

import { linkRect, resizeRects } from '@/lib/layout-coordinates'

interface Tile extends Rect { key: string, turned?: boolean }
interface Zone extends Rect { floorKey?: string, label: string }

export interface Board {
	grid: { h: number, w: number }
	obstacles?: boolean
	open?: string[]
	preset?: Preset | undefined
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

export function fits(plan: Board, rect: Tile, ignore?: number): boolean {
	return inside(rect, plan.grid) && terrainAllows(plan.preset, plan.open, rect, rect.key, plan.obstacles, plan.terrain)
		&& plan.tiles.every((tile, index) => index === ignore || !overlaps(tile, rect))
}

export function isProtected(plan: Board, key: string, rules: Game['layoutRules']) {
	return !!plan.preset && !!rules?.keepLast?.includes(key) && plan.tiles.filter(tile => tile.key === key).length === 1
}

export function changeBoard(plan: PlannerPlan, grid: Board['grid'], preset: Preset | undefined, anchor: Game['layoutAnchor'], open?: string[]): PlannerPlan {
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
		if (current.tiles.length || current.zones.length || current.open?.length || current.preset?.obstacle || current.terrain) {
			next.layers.push(current)
		}
	}
	else if (layers.length) {
		next.layers = layers
	}
	if (source) {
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
			if (fits(next, tile)) {
				next.tiles.push(tile)
			}
		}
		next.zones = resizeRects(source.zones, from, to, anchor)
	}
	return next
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
		t: board.tiles.map(toLink).map(tile => [tile.key, tile.x, tile.y, tile.w, tile.h, ...tile.turned ? [1] : []] as const),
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
		preset,
		...(end && { terrain }),
		tiles: data.t.map(([key, x, y, w, h, turned]) => {
			if (typeof key !== 'string') {
				throw new TypeError('Invalid piece')
			}
			return fromLink({ h, key, ...(turned === 1 && { turned: true }), w, x, y })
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
