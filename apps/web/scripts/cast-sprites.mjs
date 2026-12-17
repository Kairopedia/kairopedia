import { Buffer } from 'node:buffer'
import path from 'node:path'

import sharp from 'sharp'

/*
 * The walking cast (components/masthead-cast.astro) and the character list (pages/characters.astro)
 * show every game's people alike: looking left, standing on nothing. Catalog art keeps each game's
 * own pose, so this writes a separate cast sprite for each whole figure.
 */

/** Bust portraits made as tall as a standing figure by something on the head. */
const BUSTS = new Set([
	'magazine-mogul/character-c12', // the Sports Club award presenter, a football over its head
])

/** Games whose exported people look to the right. Their cast sprites are mirrored. */
const FACING_RIGHT = new Set([
	'biz-builder-delux',
	'boxing-gym-story',
	'burger-bistro-story',
	'cafe-master-story',
	'cafeteria-nipponica',
	'cavern-adventurers',
	'dream-town-island',
	'dream-town-story',
	'forest-camp-story',
	'march-to-a-million',
	'mega-mall-story-2',
	'one-piece-grand-gourmet',
	'pocket-arcade-story',
	'pocket-league-story',
	'tv-studio-story',
	'wild-park-manager',
])

/**
 * The colors of the ground shadow each game draws under its people. A pixel within SHADE of one of
 * them counts as shadow; the games' outlines and shoes stay further away.
 */
const SHADOWS = {
	'biz-builder-delux': ['3f3f3f', '36352a'],
	'burger-bistro-story': ['767676', '595959'],
	'cafe-master-story': ['483434'],
	'cafeteria-nipponica': ['3e3e3e'],
	'convenience-stories': ['767676', '595959'],
	'dream-town-story': ['767676', '606060'],
	'forest-camp-story': ['4f4f4f'],
	'grand-prix-story': ['483434'],
	'heian-city-story': ['483434'],
	'kairobotica': ['483434'],
	'magazine-mogul': ['483434', '383022'],
	'mega-mall-story-2': ['565656', '828282', '483434'],
	'ninja-village': ['483434'],
	'one-piece-grand-gourmet': ['767676', '595959'],
	'pocket-arcade-story': ['483434', '5a3024'],
	'skating-rink-story': ['483434'],
	'tv-studio-story': ['767676', '606060'],
	'wild-park-manager': ['3f3f3f'],
	'world-cruise-story': ['483434'],
}
const SHADE = 20

/** Writes the cast sprite of a catalog picture to `dest`, unless the picture is not a whole figure. */
export async function writeCastSprite(game, source, dest) {
	const { data, info: { height, width } } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
	// Portraits, groups and animals are wider than a standing person.
	if (height < width * 1.6 || BUSTS.has(`${game}/${path.basename(source, path.extname(source))}`)) {
		return
	}
	const shades = (SHADOWS[game] ?? []).map(hex => [0, 2, 4].map(at => Number.parseInt(hex.slice(at, at + 2), 16)))
	const at = (x, y) => (y * width + x) * 4
	const opaque = (x, y) => x >= 0 && x < width && data[at(x, y) + 3] > 0
	const isShadow = (x, y) => shades.some(shade => shade.every((value, channel) => Math.abs(data[at(x, y) + channel] - value) <= SHADE))
	// The shadow is an ellipse under the feet: whole bottom rows, then its ends beside the shoes in
	// the rows above. Every figure has an outline, so a shoe stops the ends from going further.
	let floor
	for (let y = height - 1; y >= height - 4 && shades.length > 0; y--) {
		const row = [...Array.from({ length: width }).keys()].filter(x => opaque(x, y))
		const first = row.findIndex(x => !isShadow(x, y))
		const cleared = first === -1 ? row : [...row.slice(0, first), ...row.slice(row.findLastIndex(x => !isShadow(x, y)) + 1)]
		for (const x of cleared) {
			data[at(x, y) + 3] = 0
		}
		if (first === -1) {
			floor = { row, y }
		}
		else if (cleared.length === 0) {
			break
		}
	}
	// Some games draw shoes without a sole and let the shadow close them. There the top shadow row
	// under an open shoe takes the color of the shoe's outline, the darkest pixel above it.
	if (floor?.y > 0) {
		const brightness = x => Math.max(...data.subarray(at(x, floor.y - 1), at(x, floor.y - 1) + 3))
		const soles = floor.row.filter(x => opaque(x, floor.y - 1)).map((x) => {
			let [start, end] = [x, x]
			while (opaque(start - 1, floor.y - 1)) {
				start--
			}
			while (opaque(end + 1, floor.y - 1)) {
				end++
			}
			const shoe = Array.from({ length: end - start + 1 }, (_, i) => start + i).toSorted((a, b) => brightness(a) - brightness(b))
			return brightness(shoe.at(-1)) >= 0x40 && [x, shoe[0]]
		})
		for (const [x, outline] of soles.filter(Boolean)) {
			data.copy(data, at(x, floor.y), at(outline, floor.y - 1), at(outline, floor.y - 1) + 4)
		}
	}

	let [left, top, right, bottom] = [width, height, -1, -1]
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if (data[(y * width + x) * 4 + 3] > 0) {
				[left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), y]
			}
		}
	}
	const [outWidth, outHeight] = [right - left + 1, bottom - top + 1]
	const out = Buffer.alloc(outWidth * outHeight * 4)
	for (let y = 0; y < outHeight; y++) {
		for (let x = 0; x < outWidth; x++) {
			const from = ((top + y) * width + left + (FACING_RIGHT.has(game) ? outWidth - 1 - x : x)) * 4
			data.copy(out, (y * outWidth + x) * 4, from, from + 4)
		}
	}
	await sharp(out, { raw: { channels: 4, height: outHeight, width: outWidth } }).webp({ lossless: true }).toFile(dest)
}
