import type { CatalogIcon } from '@/lib/catalog-icon'

import { cn } from '@kairopedia/ui'

/** The most width and height a picture takes in a list, in px. */
const LIST_SIZE = 144

/**
 * A picture from a game in a list, at twice its own size. One larger than the list allows shrinks to the largest size
 * within it that makes each of its pixels a whole number of screen pixels wide. One too large even at its own size
 * takes all the room and is smoothed, which keeps its lines whole. Opening an entry shows its picture larger.
 */
export function CatalogImage({ className, image }: { className?: string, image: CatalogIcon }) {
	const own = image.width / 2
	const room = LIST_SIZE * Math.min(1, image.width / image.height)
	// base-layout.astro sets --dpr. The 0.1px absorbs rounding errors, and min() stops a page zoomed far out from rounding to 0.
	const shrunk = `round(down, ${room + 0.1}px, min(${room}px, ${own}px / var(--dpr, 1)))`
	return (
		<img
			alt=""
			className={cn('max-w-none', own <= room && 'pixel-art', className)}
			loading="lazy"
			{...image}
			style={{ width: image.width <= room ? undefined : own <= room ? shrunk : room }}
		/>
	)
}
