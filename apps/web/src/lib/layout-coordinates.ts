import type { Game } from '@kairopedia/schema'

interface Grid { h: number, w: number }
interface Rect extends Grid { x: number, y: number }

// The first Baratie links measured from the fixed corner, including the whole footprint.
export function linkRect<T extends Rect>(grid: Grid, rect: T, anchor: Game['layoutAnchor']): T {
	if (anchor !== 'bottom-right') {
		return rect
	}
	return { ...rect, x: grid.w - rect.x - rect.w, y: grid.h - rect.y - rect.h }
}

export function resizeRects<T extends Rect>(items: T[], from: Grid, to: Grid, anchor: Game['layoutAnchor']): T[] {
	const dx = anchor === 'bottom-right' ? to.w - from.w : 0
	const dy = anchor === 'bottom-right' ? to.h - from.h : 0
	return items.map(item => ({ ...item, x: item.x + dx, y: item.y + dy }))
		.filter(({ h, w, x, y }) => x >= 0 && y >= 0 && x + w <= to.w && y + h <= to.h)
}
