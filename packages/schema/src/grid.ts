import type { Game } from './game.ts'

import { astroAllows, astroAutomatic } from './astro-map.ts'
import { caveBoundary, caveTools } from './cave.ts'
import { frontierAllows, frontierGround } from './frontier.ts'
import { connectedGround } from './park.ts'
import { sushiWalls } from './sushi.ts'

export { astroAllows, astroAutomatic, astroMarks } from './astro-map.ts'
export { caveError, type Floor as CaveFloor, caveMap, caveTools } from './cave.ts'
export { cruiseClearance, cruiseError } from './cruise.ts'
export { frontierAllows, frontierDestruct, frontierGround, frontierMarks, frontierMove, frontierRotate, frontierStart } from './frontier.ts'
export { parkOutline } from './park-outline.ts'

export { bridge, connectedGround, developed, extendPark, hasCrossing, parade, parkConflict, parkGround, parkKind, parkNeighbors, parkTemplate, type Plot, plotCells, stand, turnRide, validPlot } from './park.ts'
export { doorsteps, findStranded, isResort, losesShore, resortFacings, resortGround, resortMap, stepOf } from './resort.ts'
export { canRotate, localDirections, orientations, rotationCycle } from './rotation.ts'
export { isStation, type Piece, stationError, stationFootprints, stationLimits, stationMap, stationNeighbor, type StationSection, stationSections, validSections } from './station.ts'
export { alignedLift, facings, losesSupport, reserved, structureError } from './structure.ts'
export { sushiWalls } from './sushi.ts'
export { editHeight } from './town-height.ts'

export const MAX_SIDE = 88
export const SEA = '海面（可填海）'
export type TerrainEdits = Record<number, number>
export type Preset = NonNullable<Game['layoutPresets']>[number]
export interface Rect { h: number, w: number, x: number, y: number }

export function overlaps(a: Rect, b: Rect): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

export function covers(rect: Rect, x: number, y: number): boolean {
	return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h
}

// Resolve in unlock order, so a pair of mutually dependent areas cannot open itself.
export function resolveAreas(preset: Preset | undefined, requested: string[]) {
	const open = new Set<string>()
	const areas = preset?.areas?.filter(area => requested.includes(area.id) || (preset.id === 'planet' && astroAutomatic.has(area.id))) ?? []
	let previous
	do {
		previous = open.size
		for (const area of areas) {
			if (!area.requires?.length || area.requires.some(id => open.has(id))) {
				open.add(area.id)
			}
		}
	} while (previous !== open.size)
	return [...open]
}

export function isMall(preset?: Preset) {
	return preset?.layer === 'above' || preset?.layer === 'below'
}

export function paved(preset: Preset, i: number, edits?: TerrainEdits) {
	const col = i % preset.w + preset.origin!.x
	return edits?.[i] === undefined ? preset.layer === 'above' && i < 3 * preset.w && col >= 6 && col < 18 : edits[i] === 1
}

/** Only a fully supported building contributes its roof to the next row. */
export function grounded<T extends Rect>(tiles: T[], height: number) {
	const roofs = new Map<number, Set<number>>()
	const stable = new Set<T>()
	for (const tile of tiles.toSorted((a, b) => b.y - a.y)) {
		const bottom = tile.y + tile.h
		const below = roofs.get(bottom)
		const columns = Array.from({ length: tile.w }, (_, i) => tile.x + i)
		if (bottom !== height && !columns.every(x => below?.has(x)))
			continue
		stable.add(tile)
		const roof = roofs.get(tile.y) ?? new Set<number>()
		for (const x of columns) roof.add(x)
		roofs.set(tile.y, roof)
	}
	return stable
}

export function supported(tiles: Rect[], rect: Rect, height: number) {
	return rect.y + rect.h === height || grounded([...tiles, rect], height).has(rect)
}

export function validTerrain(preset: Preset | undefined, edits: TerrainEdits) {
	if (!preset || !edits || typeof edits !== 'object' || Array.isArray(edits))
		return false
	if (preset.id === 'park-grow') {
		const cells = new Set(Object.keys(edits).map(Number))
		if (connectedGround(preset, cells).size !== cells.size)
			return false
	}
	const clearable = new Set(preset.marks?.filter(cell => cell.label === SEA || (preset.layer === 'camp' && !preset.obstacle?.locked && cell.label === '河流')).map(cell => cell.y * preset.w + cell.x))
	return Object.entries(edits).every(([index, code]) => {
		const i = Number(index)
		if (!Number.isInteger(i) || String(i) !== index || i < 0 || i >= preset.w * preset.h)
			return false
		if (preset.layer === 'park')
			return code === 1 || code === 329
		if (preset.id.startsWith('planet-'))
			return frontierGround(`facility:facility-c${code}`) === code && !preset.blocked.some(c => c.y * preset.w + c.x === i)
		if (isMall(preset))
			return (code === 0 || code === 1) && !preset.marks?.some(c => c.y * preset.w + c.x === i)
		if (preset.id.startsWith('cave-'))
			return !caveBoundary(preset, i) && Object.values(caveTools).includes(code)
		if (!preset.heights)
			return code === 0 && clearable.has(i)
		return Number.isInteger(code) && code >= 0 && code <= 260 && code % 100 <= 60 && code % 20 <= 12
	})
}

export function landOpen(preset: Preset, open: string[] | undefined, rect: Rect) {
	if (preset.id.startsWith('cave-')) {
		for (let x = rect.x; x < rect.x + rect.w; x++) {
			if (caveBoundary(preset, x))
				return false
		}
	}
	return !preset.blocked.some(cell => covers(rect, cell.x, cell.y))
		&& !(preset.id === 'restaurant' && sushiWalls(open ?? []).some(cell => covers(rect, cell.x, cell.y)))
		&& !preset.areas?.some(area => !open?.includes(area.id) && area.rects.some(box => overlaps(rect, box)))
}

export function terrainAllows(preset: Preset | undefined, open: string[] | undefined, rect: Rect, key?: string, obstacles = false, edits?: TerrainEdits) {
	if (!preset) {
		return true
	}
	if (!landOpen(preset, open, rect)) {
		return false
	}
	const { heights, marks, obstacle, terrainOnly, w } = preset
	if (preset.id === 'planet')
		return astroAllows(rect, key)
	if (preset.layer === 'planet')
		return frontierAllows(rect, key, edits)
	if (preset.layer?.startsWith('shop-')) {
		const pair = marks?.find(c => c.label === '双格位' && (covers(rect, c.x, c.y) || covers(rect, c.x - 1, c.y)))
		return rect.h === 1 && (pair ? rect.w === 2 && rect.x + 1 === pair.x : rect.w === 1)
	}
	if (isMall(preset)) {
		if (marks?.some(c => covers(rect, c.x, c.y)))
			return false
		for (let y = rect.y; y < rect.y + rect.h; y++) {
			for (let x = rect.x; x < rect.x + rect.w; x++) {
				if (!paved(preset, y * w + x, edits))
					return false
			}
		}
	}
	if ((terrainOnly || obstacles || obstacle?.locked || preset.id.startsWith('island-')) && marks) {
		let restricted = 0
		for (const cell of marks) {
			if (!covers(rect, cell.x, cell.y) || edits?.[cell.y * w + cell.x] === 0)
				continue
			if (cell.label === SEA)
				return false
			const allowed = terrainOnly?.[cell.label]
			if (cell.label === obstacle?.label) {
				if (!obstacles && !obstacle.locked)
					continue
				if (!allowed)
					return false
			}
			if (allowed) {
				if (!key || !allowed.includes(key))
					return false
				restricted++
			}
		}
		// Door anchors are annotations on the indoor floor, not another permission group.
		if (terrainOnly?.室内 && restricted < rect.w * rect.h && (!key || !terrainOnly.室内.includes(key)))
			return false
	}
	if (heights) {
		const first = rect.y * w + rect.x
		const level = edits?.[first] ?? heights[first]
		if (level === undefined || level % 20 !== 0 || preset.water?.some(cell => edits?.[cell.y * w + cell.x] === undefined && covers(rect, cell.x, cell.y))) {
			return false
		}
		for (let y = rect.y; y < rect.y + rect.h; y++) {
			for (let x = rect.x; x < rect.x + rect.w; x++) {
				const i = y * w + x
				const value = edits?.[i] ?? heights[i]!
				if (value >= 200 || value % 100 !== level % 100) {
					return false
				}
			}
		}
	}
	return true
}
