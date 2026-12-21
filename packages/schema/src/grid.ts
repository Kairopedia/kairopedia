import type { Game } from './game.ts'

export { editHeight } from './town-height.ts'

export const MAX_SIDE = 88
export const SEA = '海面（可填海）'
export type TerrainEdits = Record<number, number>
export type Preset = NonNullable<Game['layoutPresets']>[number]
export interface Rect { h: number, w: number, x: number, y: number }

export function canRotate(game: string, key?: string, rules?: Game['layoutRules']) {
	if (key && rules?.rotate) {
		return rules.rotate.includes(key)
	}
	return !['oh-edo-towns', 'venture-towns', 'world-cruise-story', 'cavern-adventurers'].includes(game)
}

export function overlaps(a: Rect, b: Rect): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

export function covers(rect: Rect, x: number, y: number): boolean {
	return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h
}

// Resolve in unlock order, so a pair of mutually dependent areas cannot open itself.
export function resolveAreas(preset: Preset | undefined, requested: string[]) {
	const open = new Set<string>()
	const areas = preset?.areas?.filter(area => requested.includes(area.id)) ?? []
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

export function validTerrain(preset: Preset | undefined, edits: TerrainEdits) {
	if (!preset || !edits || typeof edits !== 'object' || Array.isArray(edits))
		return false
	const clearable = new Set(preset.marks?.filter(cell => cell.label === SEA || (preset.layer === 'camp' && !preset.obstacle?.locked && cell.label === '河流')).map(cell => cell.y * preset.w + cell.x))
	return Object.entries(edits).every(([index, code]) => {
		const i = Number(index)
		if (!Number.isInteger(i) || String(i) !== index || i < 0 || i >= preset.w * preset.h)
			return false
		if (!preset.heights)
			return code === 0 && clearable.has(i)
		return Number.isInteger(code) && code >= 0 && code <= 260 && code % 100 <= 60 && code % 20 <= 12
	})
}

export function landOpen(preset: Preset, open: string[] | undefined, rect: Rect) {
	return !preset.blocked.some(cell => covers(rect, cell.x, cell.y))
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
