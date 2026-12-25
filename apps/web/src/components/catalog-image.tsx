import type { ComponentProps, CSSProperties } from 'react'

import type { CatalogIcon } from '@/lib/catalog-icon'

import { cn } from '@kairopedia/ui'

/**
 * A picture from a game at twice its own size. One too wide for its box shrinks to show in full (see `pixel-fit`),
 * so it claims no width of its own, and in a table its box must set one.
 *
 * Only an office floor is wider than the whole gallery. From `sm` up, lists show one at 300px: it is in full view
 * then, and three fit in a row. On a 1x screen that is below its own size, where only smoothing keeps its lines whole.
 */
export function CatalogImage({ className, image, style, ...props }: ComponentProps<'img'> & { image: CatalogIcon }) {
	const floor = image.width > 968
	return (
		<img
			alt=""
			className={cn('pixel-fit', floor ? '[@media(min-resolution:2dppx)]:pixel-art' : 'pixel-art', className)}
			data-floor={floor || undefined}
			{...image}
			style={{ '--art-width': image.width, ...style } as CSSProperties}
			{...props}
		/>
	)
}
