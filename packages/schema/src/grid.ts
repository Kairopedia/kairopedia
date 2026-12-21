import type { Game } from './game.ts'

export const MAX_SIDE = 88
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

export function terrainAllows(preset: Preset | undefined, open: string[] | undefined, rect: Rect, key?: string, obstacles = false) {
	if (!preset) {
		return true
	}
	if (preset.blocked.some(cell => covers(rect, cell.x, cell.y))
		|| preset.areas?.some(area => !open?.includes(area.id) && area.rects.some(box => overlaps(rect, box)))) {
		return false
	}
	const { heights, marks, obstacle, terrainOnly, w } = preset
	if ((terrainOnly || obstacles || obstacle?.locked) && marks) {
		for (const cell of marks) {
			if (!covers(rect, cell.x, cell.y))
				continue
			if ((obstacles || obstacle?.locked) && cell.label === obstacle?.label)
				return false
			const allowed = terrainOnly?.[cell.label]
			if (allowed && (!key || !allowed.includes(key)))
				return false
		}
	}
	if (heights) {
		const level = heights[rect.y * w + rect.x]
		if (level === undefined || level % 20 !== 0 || preset.water?.some(cell => covers(rect, cell.x, cell.y))) {
			return false
		}
		for (let y = rect.y; y < rect.y + rect.h; y++) {
			for (let x = rect.x; x < rect.x + rect.w; x++) {
				if (heights[y * w + x] !== level) {
					return false
				}
			}
		}
	}
	return true
}
