import type { ImageMetadata } from 'astro'

const icons = import.meta.glob<ImageMetadata>('../catalog-preview/*/*/*.webp', {
	eager: true,
	import: 'default',
})

export function catalogIcon(game: string, type: string, id: string) {
	const image = icons[`../catalog-preview/${game}/${type}/${id}.webp`]
	if (image) {
		return { height: image.height * 2, src: image.src, width: image.width * 2 }
	}
}

export type CatalogIcon = NonNullable<ReturnType<typeof catalogIcon>>
