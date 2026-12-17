import type { CatalogType } from '@kairopedia/schema'
import type { ImageMetadata } from 'astro'

import { catalogIcon } from '@/lib/catalog-icon'
import { getAllGames, getGameIconUrl } from '@/lib/data'
import { CATALOG_CATEGORY_LABELS, CATALOG_STAT_META, CATALOG_TYPE_LABELS, formatStatValue, pickText } from '@/lib/i18n'

/** Catalogs whose pictures are the people a player meets in the game. */
const PEOPLE: CatalogType[] = ['staff', 'character', 'customer']

// scripts/cast-sprites.mjs draws each of their pictures looking left, without a ground shadow.
const sprites = import.meta.glob<ImageMetadata>('../cast-sprites/*/*/*.webp', {
	eager: true,
	import: 'default',
})

/** A whole standing figure is at least this many times as tall as it is wide. */
const FIGURE_RATIO = 1.6
/** Games that draw their people squat, and the ratio their standing figures reach. */
const SQUAT_RATIO: Record<string, number> = {
	'silver-screen-story': 1.5,
}

/** Bust portraits made as tall as a standing figure by something on the head. */
const BUSTS = new Set([
	'magazine-mogul/character-c12', // the Sports Club award presenter, a football over its head
])

/** A game character and its cast sprite, for the masthead cast and the character list. */
export interface Character {
	alt?: string
	facts: [label: string, value: string][]
	/** A whole standing figure, tall enough to walk. Portraits, groups and animals are wider. */
	fullFigure: boolean
	game: string
	gameHref: string
	gameIcon?: string
	href: string
	name: string
	note?: string
	sprite: { height: number, src: string, width: number }
	typeLabel: string
}

let library: Promise<Character[]> | undefined

export function getCharacters(): Promise<Character[]> {
	library ??= loadCharacters()
	return library
}

async function loadCharacters(): Promise<Character[]> {
	const characters: Character[] = []
	for (const { catalogs, game } of await getAllGames()) {
		for (const type of PEOPLE) {
			const catalog = catalogs[type]
			for (const item of catalog?.items ?? []) {
				const sprite = sprites[`../cast-sprites/${game.id}/${type}/${item.id}.webp`]
				const picture = catalogIcon(game.id, type, item.id)
				if (!sprite || !picture) {
					continue
				}
				const name = pickText(item.names)
				const alt = [item.names.ja, item.names.en].find(other => other && other !== name)
				const facts: Character['facts'] = item.category ? [[CATALOG_CATEGORY_LABELS[type] ?? '分类', item.category]] : []
				for (const [key, value] of Object.entries(item.stats ?? {})) {
					const column = catalog?.columns?.[key] ?? CATALOG_STAT_META[key]
					const text = `${typeof value === 'boolean' ? value : formatStatValue(value, column?.label ?? key)}${column?.suffix ?? ''}`
					if (column && typeof value !== 'boolean' && text.length <= 14 && facts.length < 3) {
						facts.push([column.label, text])
					}
				}
				characters.push({
					...(alt && { alt }),
					facts,
					// Measured on the catalog picture, whose proportions the cast sprite changes by dropping the shadow.
					fullFigure: picture.height >= picture.width * (SQUAT_RATIO[game.id] ?? FIGURE_RATIO) && !BUSTS.has(`${game.id}/${item.id}`),
					game: pickText(game.names),
					gameHref: `/games/${game.id}`,
					gameIcon: getGameIconUrl(game),
					href: `/games/${game.id}/catalog?type=${type}&q=${encodeURIComponent(name)}`,
					name,
					...(item.description && { note: pickText(item.description) }),
					sprite: { height: sprite.height, src: sprite.src, width: sprite.width },
					typeLabel: catalog?.label ?? CATALOG_TYPE_LABELS[type],
				})
			}
		}
	}
	return characters
}

/** Picks `count` different characters by `seed`, so a page offers the same ones on every build. */
export function sampleCharacters(characters: Character[], seed: string, count: number): Character[] {
	let state = 2166136261
	for (const char of seed) {
		state = Math.imul(state ^ char.codePointAt(0)!, 16777619) >>> 0
	}
	const picked = new Set<number>()
	while (picked.size < Math.min(count, characters.length)) {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0
		picked.add(state % characters.length)
	}
	return [...picked].map(index => characters[index]!)
}

/**
 * Gives each `[data-character]` button in the element just before this script a different character
 * from its `data-pool`, drawn at `data-unit` CSS pixels per sprite pixel. It runs inline so the
 * pick shows on first paint; components/character-card.astro opens a button's card.
 */
export const PICK_CHARACTERS_SCRIPT = `(() => {
	const box = document.currentScript.previousElementSibling
	const pool = JSON.parse(box.dataset.pool)
	const unit = Number(box.dataset.unit)
	const left = pool.map((_, index) => index)
	for (const button of box.querySelectorAll('[data-character]')) {
		const index = left.splice(Math.floor(Math.random() * left.length), 1)[0]
		const { game, name, sprite } = pool[index]
		const image = button.querySelector('img')
		image.src = sprite.src
		image.width = sprite.width * unit
		image.height = sprite.height * unit
		image.parentElement.style.width = sprite.width * unit + 'px'
		image.parentElement.style.height = sprite.height * unit + 'px'
		button.dataset.index = index
		button.setAttribute('aria-label', name + '（' + game + '）')
		button.style.setProperty('--facing', Math.random() < 0.5 ? -1 : 1)
		button.style.setProperty('--delay', -Math.random() * 12 + 's')
		button.hidden = false
	}
})()`
