import type { ComponentProps, CSSProperties } from 'react'

import type { CatalogIcon } from '@/lib/catalog-icon'

import { cn } from '@kairopedia/ui'

/**
 * A picture from a game at twice its own size. On a phone, one too wide for its box shrinks to show in full
 * (see `pixel-fit`). A picture that can shrink claims no width of its own, so in a table its box must set one.
 */
export function CatalogImage({ className, image, style, ...props }: ComponentProps<'img'> & { image: CatalogIcon }) {
	return (
		<img
			alt=""
			className={cn('pixel-fit pixel-art', className)}
			{...image}
			style={{ '--art-width': image.width, ...style } as CSSProperties}
			{...props}
		/>
	)
}
