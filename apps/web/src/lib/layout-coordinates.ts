import type { Game } from '@kairopedia/schema'
import type { Preset, Rect } from '@kairopedia/schema/grid'

type Grid = Pick<Preset, 'h' | 'insert' | 'origin' | 'w'>

// The first Baratie links measured from the fixed corner, including the whole footprint.
export function linkRect<T extends Rect>(grid: Grid, rect: T, anchor: Game['layoutAnchor']): T {
	if (anchor !== 'bottom-right') {
		return rect
	}
	return { ...rect, x: grid.w - rect.x - rect.w, y: grid.h - rect.y - rect.h }
}

export function resizeRects<T extends Rect>(items: T[], from: Grid, to: Grid, anchor: Game['layoutAnchor']): T[] {
	const dx = from.origin && to.origin ? from.origin.x - to.origin.x : anchor === 'bottom-right' ? to.w - from.w : 0
	const dy = from.origin && to.origin ? from.origin.y - to.origin.y : anchor === 'bottom-right' ? to.h - from.h : 0
	const delta = (to.insert?.count ?? 0) - (from.insert?.count ?? 0)
	const seam = (from.insert?.at ?? to.insert?.at ?? 0) + (from.insert?.count ?? 0)
	return items.flatMap((item) => {
		// A ship contraction removes the inserted strip, not the last rows of the deck.
		if (delta < 0 && item.y < seam && item.y + item.h > seam + delta) {
			return []
		}
		const x = item.x + dx
		const y = item.y + dy + (item.y >= seam ? delta : 0)
		return x >= 0 && y >= 0 && x + item.w <= to.w && y + item.h <= to.h ? [{ ...item, x, y }] : []
	})
}
