import type { Preset, Rect } from './grid.ts'

import { landOpen, overlaps } from './grid.ts'

type Piece = Rect & { key: string }
interface Floor { above?: Floor, preset: Preset, tiles: Piece[] }

const stairs = 'facility:ship-116'

// Building..cctor starts one cell above and left of the catalog's 3×3 footprint.
// This is the geometric mask; cruiseLandings supplies the usable upper stairs.
export function cruiseClearance(tile: Piece, upperTiles: Piece[] = [], ignore?: number): Rect[] {
	if (tile.key !== stairs)
		return []
	if (upperTiles.some((t, i) => i !== ignore && t.key === stairs && t.w === 3 && t.h === 3 && t.x === tile.x && t.y === tile.y))
		return []
	return ['01110', '11111', '11111', '01110', '01110'].flatMap((row, dy) =>
		[...row].flatMap((bit, dx) => bit === '1' ? [{ h: 1, w: 1, x: tile.x + dx - 1, y: tile.y + dy - 1 }] : []))
}

function onFloor(preset: Preset, rect: Rect) {
	return rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= preset.w && rect.y + rect.h <= preset.h && landOpen(preset, undefined, rect)
}

function stairFloor(preset: Preset, tile: Piece) {
	return tile.w === 3 && tile.h === 3 && onFloor(preset, tile)
		&& !preset.marks?.some(c => c.label === '室外' && c.x === tile.x + tile.w - 1 && c.y === tile.y + tile.h - 1)
}

function landingError(upper: Floor, clearance?: Rect[]) {
	if (!clearance)
		return undefined
	if (clearance.some(cell => !onFloor(upper.preset, cell)))
		return '大型楼梯在上一层需要 19 格连续地板。'
	if (upper.tiles.some(t => clearance.some(cell => overlaps(t, cell))))
		return '大型楼梯在上一层的预留格已被占用。'
	return undefined
}

// Resolve the highest landing first. A broken stair still occupies its own
// footprint but cannot replace the landing of the stair below it.
export function cruiseLandings(tiles: Piece[], upper: Floor): Map<Piece, Rect[]> {
	const masks = new Map<Piece, Rect[]>()
	const lower = tiles.filter(t => t.key === stairs)
	if (!lower.length)
		return masks
	const { above, preset } = upper
	const higher = above && cruiseLandings(upper.tiles, above)
	const usable = upper.tiles.filter((t, i) => t.key === stairs && preset.layer !== 'roof' && stairFloor(preset, t)
		&& !upper.tiles.some((other, j) => i !== j && overlaps(t, other))
		&& (!above || !landingError(above, higher?.get(t))))
	for (const t of lower) {
		const mask = cruiseClearance(t, usable)
		if (mask.length)
			masks.set(t, mask)
	}
	// A restored landing may also cover a neighboring connection. Visiting
	// newly added masks propagates that conflict without disabling valid pairs.
	for (const mask of masks.values()) {
		for (const t of lower) {
			if (!masks.has(t) && mask.some(cell => overlaps(t, cell)))
				masks.set(t, cruiseClearance(t))
		}
	}
	return masks
}

// Same-deck tile collisions are handled by the editor. Never silently replace a planned upper tile.
export function cruiseError(current: Floor, upper: Floor | undefined, tile: Piece): string | undefined {
	const { preset } = current
	const { key, x, y } = tile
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
	if (!stairFloor(preset, tile))
		return '大型楼梯须放在室内的 3×3 地板上。'
	return landingError(upper, cruiseLandings([...current.tiles, tile], upper).get(tile))
}
