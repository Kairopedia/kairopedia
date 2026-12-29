import type { Preset, Rect } from './grid.ts'

import { covers, landOpen, overlaps } from './grid.ts'

export interface StationSection { kind: 'D' | 'F' | 'U', left: number, right: number }
export interface Piece extends Rect { direction?: number, key: string }
export interface Floor { preset: Preset, tiles: Piece[] }

// Initial presets omit unopened entrances; upper floors don't contain S at all.
export const stations: Record<string, { back: number[], floors: number, front: number[], start: number }> = {
	'astir-city': { back: [15, 27], floors: 5, front: [15, 3], start: 13 },
	'capital-town': { back: [19, 7, 31], floors: 3, front: [19, 7, 31], start: 17 },
	'healthy-hills': { back: [7], floors: 3, front: [7], start: 5 },
	'nazar-town': { back: [15], floors: 5, front: [15], start: 13 },
	'stalwart-city': { back: [7, 19], floors: 3, front: [7, 19], start: 5 },
	'vogue-town': { back: [7, 19], floors: 5, front: [7, 19], start: 5 },
	'west-meadows': { back: [11], floors: 4, front: [11], start: 9 },
	'zippy-town': { back: [7], floors: 3, front: [7], start: 5 },
}

function station(preset: Preset) {
	return stations[preset.layer!.slice(0, -3)]!
}

export function isStation(preset?: Preset) {
	return !!preset?.layer && Object.hasOwn(stations, preset.layer.slice(0, -3))
}

export function stationNeighbor(preset: Preset, delta: number) {
	const layer = preset.layer!
	const level = layer.endsWith('f') ? Number(layer.at(-2)) - 1 : -Number(layer.at(-1))
	const n = level + delta
	return `${layer.slice(0, -2)}${n < 0 ? `b${-n}` : `${n + 1}f`}`
}

export function validSections(preset: Preset | undefined, sections: StationSection[]) {
	if (!preset || !isStation(preset) || !Array.isArray(sections) || sections.length !== stationSections(preset).length)
		return false
	const max = stationLimits(preset)
	const ground = preset.layer!.endsWith('-1f')
	return sections.every((s, i) => s && ['D', 'U', 'F'].includes(s.kind)
		&& (!ground || ((i !== 0 || s.kind === 'D') && (i !== (preset.h - 1) / 5 - 1 || s.kind !== 'D')))
		&& Number.isInteger(s.left) && s.left >= 0 && s.left <= max.left
		&& Number.isInteger(s.right) && s.right >= 0 && s.right <= max.right)
}

export function validPlatforms(boards: { preset?: Preset, sections?: StationSection[] }[], presets: Preset[]): boolean {
	for (const [id, group] of Map.groupBy(boards, b => b.preset?.layer?.slice(0, -3))) {
		if (!id || !Object.hasOwn(stations, id))
			continue
		// Stages share a floor, and a partial preset list may omit unopened floors.
		const layers = new Set(presets.filter(p => p.layer?.slice(0, -3) === id).map(p => p.layer))
		const floors = Math.max(layers.size, stations[id]!.floors)
		const limit = floors * ((group[0]!.preset!.h - 1) / 5) - 1
		// The first D on 1F already exists, even if 1F isn't in the plan.
		let count = 1
		for (const { preset, sections } of group) {
			const ground = preset!.layer!.endsWith('-1f')
			count += sections?.filter((s, i) => s.kind !== 'F' && (!ground || i !== 0)).length ?? 0
		}
		if (count > limit)
			return false
	}
	return true
}

export function stationLimits(preset: Preset) {
	const { start } = station(preset)
	return { left: (start - 1) / 4, right: (preset.w - 7 - start) / 4 }
}

export function stationSections(preset: Preset): StationSection[] {
	const count = Number(preset.id.split('-').at(-1))
	const width = count ? stationLimits(preset) : { left: 0, right: 0 }
	return Array.from({ length: count || 1 }, (_, i) => ({
		...width,
		kind: i === 0 && preset.layer?.endsWith('-1f') ? 'D' : 'F',
	}))
}

export function stationMap(preset: Preset, sections: readonly StationSection[]): Preset {
	const { h, w } = preset
	const { back, front, start } = station(preset)
	const limits = stationLimits(preset)
	const ground = preset.layer?.endsWith('-1f')
	const count = (h - 1) / 5
	const spans = sections.slice(0, count).map(({ kind, left, right }, i) => ({
		kind: ground && !i ? 'D' : ground && i === count - 1 && kind === 'D' ? 'U' : kind,
		max: start + 3 + 4 * Math.max(0, Math.min(limits.right, Math.trunc(right))),
		min: start - 4 * Math.max(0, Math.min(limits.left, Math.trunc(left))),
	}))
	const blocked: Preset['blocked'] = []
	const marks: Preset['blocked'] = []
	for (let y = 0; y < h; y++) {
		const i = Math.floor(y / 5)
		const row = y % 5
		const span = spans[i]
		const prev = spans[i - 1]
		for (let x = 0; x < w; x++) {
			let label = ''
			if (!span || x < span.min || x > span.max || (!row && (!prev || x < prev.min || x > prev.max)))
				label = '未铺设'
			else if (!row && (prev?.kind === 'D' || span.kind === 'U'))
				label = '间隔'
			else if ((span.kind === 'U' && row === 1) || (span.kind === 'D' && row === 4))
				label = '轨道'
			else if (x === start && ((span.kind === 'U' && row === 2) || (span.kind === 'D' && row === 3)))
				label = '站台设施'
			else if (ground && x === span.max && row === 2)
				label = '梯口'
			if (label)
				blocked.push({ label, x, y })
		}
	}
	if (ground) {
		for (const [xs, y, span] of [[front, 1, spans[0]], [back, h - 2, spans[count - 1]]] as const) {
			for (const x of xs) {
				if (span && x >= span.min && x <= span.max)
					marks.push({ label: '入口', x, y })
			}
		}
	}
	return { ...preset, blocked, marks }
}

const stairs = 'facility:facility-c13'
const escalator = 'facility:facility-c305'
const elevator = 'facility:facility-c124'
const stairEnd = 'facility:facility-c14'
const escalatorEnd = 'facility:facility-c306'
export const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const

export function stationFootprints(tile: Piece): undefined | { lower: Rect, upper: Rect } {
	const { direction = 0, key, x, y } = tile
	if (key === elevator)
		return { lower: { h: 2, w: 2, x, y }, upper: { h: 2, w: 2, x, y } }
	if (key !== stairs && key !== escalator)
		return
	// The selected main cell is (x+1,y+1). Extend the lower model one cell
	// forward; the upper check starts just behind the model on the opposite side.
	const [dx, dy] = directions[direction]!
	const extra = Number(key === stairs)
	return {
		lower: { h: 2 + Math.abs(dy), w: 2 + Math.abs(dx), x: x + Math.min(dx, 0), y: y + Math.min(dy, 0) },
		upper: {
			h: 2 + extra * Math.abs(dy),
			w: 2 + extra * Math.abs(dx),
			x: x - 2 * dx - extra * Math.max(dx, 0),
			y: y - 2 * dy - extra * Math.max(dy, 0),
		},
	}
}

function stairConflict(tiles: Piece[], area: Rect, direction?: number) {
	return tiles.some((piece) => {
		const end = piece.key === stairEnd || piece.key === escalatorEnd
		if (!end && piece.key !== stairs && piece.key !== escalator)
			return false
		const x = piece.x + piece.w - 1
		const y = piece.y + piece.h - 1
		const d = piece.direction ?? 0
		const [dx, dy] = directions[d]!
		const sign = end ? -1 : 1
		return covers(area, x + dx * sign, y + dy * sign)
			|| (!end && direction !== undefined && d === (direction + 2) % 4 && covers(area, x - 2 * dx, y - 2 * dy))
	})
}

// A standalone JSON file omits the upper floor (null); in a plan undefined means unopened.
export function stationError(lower: Floor, upper: Floor | null | undefined, tile: Piece): string | undefined {
	if (tile.key === stairEnd || tile.key === escalatorEnd)
		return '楼梯和扶梯的上端不能单独建造。'
	const areas = stationFootprints(tile)
	if (!areas)
		return stairConflict(lower.tiles, tile) ? '不能占用梯前。' : undefined
	if (upper === undefined)
		return '需要已开放的上一层。'
	const lift = tile.key === elevator
	const direction = tile.direction ?? (lift ? 1 : 0)
	let connected = false
	for (const side of ['lower', 'upper'] as const) {
		const floor = side === 'lower' ? lower : upper
		if (!floor)
			continue
		const { preset, tiles } = floor
		const area = areas[side]
		const label = side === 'lower' ? '本层' : '上层'
		// Only the selected cell can trigger a connection, not arbitrary overlap.
		const existing = lift && tiles.find(p => p.key === elevator && covers(p, tile.x + 1, tile.y + 1))
		if (existing) {
			if (connected || (existing.direction ?? 1) !== direction || (side === 'upper' && (existing.x !== tile.x || existing.y !== tile.y)))
				return '电梯只能接续一端同向电梯，上层须选主格。'
			connected = true
			continue
		}
		if (area.x < 0 || area.y < 0 || area.x + area.w > preset.w || area.y + area.h > preset.h || !landOpen(preset, undefined, area))
			return `${label}没有足够的可用地板。`
		if (tiles.some(p => overlaps(area, stationFootprints(p)?.lower ?? p)))
			return `${label}检查区已有设施。`
		if (stairConflict(tiles, area, side === 'lower' && !lift ? direction : undefined))
			return `${label}不能占用梯前。`
		// The reverse two-cell check is anchored to the existing stair's main cell.
		if (side === 'lower' && !lift && tiles.some(p => (p.key === stairs || p.key === escalator)
			&& stairConflict([tile], stationFootprints(p)!.lower, p.direction ?? 0))) {
			return '本层不能占用梯前。'
		}
		if (lift && preset.blocked.some(c => c.label === '轨道' && (covers(area, c.x, c.y - 1) || covers(area, c.x, c.y + 1))))
			return `${label}电梯不能建在站台边缘。`
	}
	return undefined
}
