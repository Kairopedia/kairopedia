import type { ImageMetadata } from 'astro'

const stickers = import.meta.glob<ImageMetadata>('../../../../kairosoft-assets/editor/*.png', {
	eager: true,
	import: 'default',
})

// The stickers are private artwork. Without them the comment shows as text only.
export function editorSticker(name: string) {
	const image = stickers[`../../../../kairosoft-assets/editor/${name}.png`]
	if (image) {
		const scale = name === 'xat' ? 3 : 2
		return { height: image.height * scale, src: image.src, width: image.width * scale }
	}
}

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
