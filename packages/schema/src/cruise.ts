import type { Preset, Rect } from './grid.ts'

import { landOpen, overlaps } from './grid.ts'

type Piece = Rect & { key: string }
interface Floor { preset: Preset, tiles: Piece[] }

const stairs = 'facility:ship-116'

// Building..cctor starts one cell above and left of the catalog's 3×3 footprint.
export function cruiseClearance(tile: Piece): Rect[] {
	if (tile.key !== stairs)
		return []
	return ['01110', '11111', '11111', '01110', '01110'].flatMap((row, dy) =>
		[...row].flatMap((bit, dx) => bit === '1' ? [{ h: 1, w: 1, x: tile.x + dx - 1, y: tile.y + dy - 1 }] : []))
}

function onFloor(preset: Preset, rect: Rect) {
	return rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= preset.w && rect.y + rect.h <= preset.h && landOpen(preset, undefined, rect)
}

// Same-deck tile collisions are handled by the editor. Never silently replace a planned upper tile.
export function cruiseError(current: Floor, upper: Floor | undefined, tile: Piece): string | undefined {
	const { preset } = current
	const { h, key, w, x, y } = tile
	if (key === 'facility:ship-142') {
		// ship00.map: 108&7 at x=1, 108&11 at y=1. Expansion repeats the side wall.
		// The aft wall (frames 24/9/23), railings and roof holes are not hanging surfaces.
		if (preset.layer === 'roof' || (x !== 2 && y !== 2) || !onFloor(preset, tile) || preset.marks?.some(c => c.label === '室外' && c.x === x && c.y === y))
			return '绘画须靠室内左墙或上墙。'
		return undefined
	}
	if (key !== stairs)
		return undefined
	if (!upper || preset.layer === 'roof')
		return '顶层不能建造大型楼梯。'
	if (w !== 3 || h !== 3 || !onFloor(preset, tile) || preset.marks?.some(c => c.label === '室外' && c.x === x + w - 1 && c.y === y + h - 1))
		return '大型楼梯须放在室内的 3×3 地板上。'
	if (upper.tiles.some(t => t.key === stairs && t.x === x && t.y === y))
		return undefined
	const clearance = cruiseClearance(tile)
	if (clearance.some(cell => !onFloor(upper.preset, cell)))
		return '大型楼梯在上一层需要 19 格连续地板。'
	if (upper.tiles.some(t => clearance.some(cell => overlaps(t, cell))))
		return '大型楼梯在上一层的预留格已被占用。'
	return undefined
}
