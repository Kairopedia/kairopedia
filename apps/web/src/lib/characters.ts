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

const walkSprites = import.meta.glob<ImageMetadata>('../cast-walks/*/*/*.webp', {
	eager: true,
	import: 'default',
})

/**
 * How each game plays a walker's standing loop: the strip's cell count, the cell and ticks of each
 * run, and the ticks of a walk frame. A walker without one stands on its first cell.
 */
interface StandLoop { cells: number, stand: [cell: number, ticks: number][], walkTicks: number }
const standLoops = Object.values(import.meta.glob<Record<string, StandLoop>>('../cast-walks/stand.json', {
	eager: true,
	import: 'default',
}))[0] ?? {}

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
	/**
	 * The walk strip: `frames` walk cells, then the rest of the game's standing loop, which `stand`
	 * plays as the cell of each run and how many walk frames it lasts.
	 */
	walk?: { cells: number, frames: number, height: number, src: string, stand?: [cell: number, walkFrames: number][], width: number }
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
				const walk = walkSprites[`../cast-walks/${game.id}/${type}/${item.id}.webp`]
				const loop = standLoops[`${game.id}/${type}/${item.id}`]
				const cells = loop?.cells ?? 4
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
					...(walk && {
						walk: {
							cells,
							frames: 4,
							height: walk.height,
							src: walk.src,
							...(loop && { stand: loop.stand.map(([cell, ticks]): [number, number] => [cell, ticks / loop.walkTicks]) }),
							width: Math.round(walk.width / cells),
						},
					}),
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
	const buttons = [...box.querySelectorAll('[data-character]')]
	let remaining = pool.map((_, index) => index)
	const usedGames = new Set()
	const picks = []
	for (let i = 0; i < buttons.length; i++) {
		const fresh = remaining.filter(idx => !usedGames.has(pool[idx].game))
		const bag = fresh.length ? fresh : remaining
		const chosen = bag[Math.floor(Math.random() * bag.length)]
		remaining = remaining.filter(idx => idx !== chosen)
		usedGames.add(pool[chosen].game)
		picks.push(chosen)
	}
	const stageW = box.clientWidth > 0
		? Math.floor(box.clientWidth / unit)
		: (window.innerWidth >= 768 ? 148 : window.innerWidth >= 640 ? 96 : 54)
	const visIndices = buttons.map((b, i) => (getComputedStyle(b).display === 'none' ? -1 : i)).filter(i => i >= 0)
	const visCount = Math.max(visIndices.length, 1)
	let prevRight = -3
	for (let i = 0; i < buttons.length; i++) {
		const button = buttons[i]
		const index = picks[i]
		const { game, name, sprite, walk } = pool[index]
		const frameSpec = walk || { frames: 1, height: sprite.height, src: sprite.src, width: sprite.width }
		const spriteEl = button.querySelector('.cast-sprite')
		spriteEl.style.width = frameSpec.width * unit + 'px'
		spriteEl.style.height = frameSpec.height * unit + 'px'
		spriteEl.style.backgroundImage = 'url(' + JSON.stringify(frameSpec.src) + ')'
		spriteEl.style.backgroundSize = ((frameSpec.cells || frameSpec.frames) * 100) + '% 100%'
		spriteEl.style.backgroundPosition = '0px 0px'
		const dir = Math.random() < 0.5 ? -1 : 1
		spriteEl.style.transform = dir === 1 ? 'scaleX(-1)' : 'scaleX(1)'
		const maxX = Math.max(0, stageW - frameSpec.width)
		let x
		const visPos = visIndices.indexOf(i)
		if (visPos >= 0) {
			const zone = stageW / visCount
			const ideal = Math.round((visPos + 0.5) * zone - frameSpec.width / 2 + (Math.random() * 4 - 2))
			x = Math.max(prevRight + 3, Math.min(maxX, ideal))
			prevRight = x + frameSpec.width
		} else {
			x = Math.max(0, Math.min(Math.max(0, 148 - frameSpec.width), Math.round((i + 0.5) * (148 / buttons.length) - frameSpec.width / 2)))
		}
		button.style.transform = 'translate3d(' + (x * unit) + 'px, 0, 0)'
		button.dataset.index = String(index)
		button.dataset.x = String(x)
		button.dataset.dir = String(dir)
		button.dataset.w = String(frameSpec.width)
		button.dataset.frames = String(frameSpec.frames)
		button.dataset.stand = JSON.stringify(frameSpec.stand || [])
		button.setAttribute('aria-label', name + '（' + game + '）')
		button.hidden = false
	}
})()`
