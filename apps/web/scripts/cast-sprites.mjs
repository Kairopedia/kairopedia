import { Buffer } from 'node:buffer'

import sharp from 'sharp'

/*
 * The walking cast (components/masthead-cast.astro) and the character list (pages/characters.astro)
 * show every game's people alike: looking left, standing on nothing. Catalog art keeps each game's
 * own pose, so this writes a separate cast sprite for each of their pictures. src/lib/characters.ts
 * picks the whole figures that walk.
 */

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
	'silver-screen-story',
	'the-manga-works',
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
	'the-manga-works': ['46413e'],
	'tv-studio-story': ['767676', '606060'],
	'wild-park-manager': ['3f3f3f'],
	'world-cruise-story': ['483434'],
}
const SHADE = 20

/** Removes the ground shadow under a sprite in place and closes open shoes when needed. */
function clearShadow(data, width, height, shades) {
	const at = (x, y) => (y * width + x) * 4
	const opaque = (x, y) => x >= 0 && x < width && y >= 0 && y < height && data[at(x, y) + 3] > 0
	const isShadow = (x, y) => shades.some(shade => shade.every((value, channel) => Math.abs(data[at(x, y) + channel] - value) <= SHADE))
	let bottomY = -1
	for (let y = height - 1; y >= 0 && bottomY === -1; y--) {
		for (let x = 0; x < width; x++) {
			if (opaque(x, y)) {
				bottomY = y
				break
			}
		}
	}
	if (bottomY < 0 || shades.length === 0) {
		return
	}
	// The shadow lies under the feet: whole bottom rows, then its ends beside the shoes in the rows
	// above and any shadow patch between separated feet that rests on cleared shadow.
	const cleared = []
	const clearedSet = new Set()
	let floor
	const minY = Math.max(0, bottomY - 3)
	for (let y = bottomY; y >= minY; y--) {
		const row = [...Array.from({ length: width }).keys()].filter(x => opaque(x, y))
		const first = row.findIndex(x => !isShadow(x, y))
		let toClear
		if (first === -1) {
			toClear = row
			floor = y
		}
		else {
			const last = row.findLastIndex(x => !isShadow(x, y))
			const marked = new Set([
				...row.slice(0, first),
				...row.slice(last + 1),
				...row.filter(x => isShadow(x, y) && clearedSet.has(`${x},${y + 1}`)),
			])
			// Propagate horizontally across contiguous shadow spans resting on cleared shadow.
			for (let x = 0; x < width; x++) {
				if (opaque(x, y) && isShadow(x, y) && marked.has(x - 1)) {
					marked.add(x)
				}
			}
			for (let x = width - 1; x >= 0; x--) {
				if (opaque(x, y) && isShadow(x, y) && marked.has(x + 1)) {
					marked.add(x)
				}
			}
			toClear = row.filter(x => marked.has(x))
		}
		for (const x of toClear) {
			data[at(x, y) + 3] = 0
			cleared.push([x, y])
			clearedSet.add(`${x},${y}`)
		}
		if (first !== -1 && toClear.length === 0) {
			break
		}
	}
	// Some games draw shoes without a sole and let the shadow close them. There the shadow under an
	// open shoe takes the color of the shoe's outline, the darkest pixel of the row above. The top
	// whole shadow row closes every shoe standing on it, its outline included. An end mostly lies
	// beside a shoe that has a sole, so ends close only what is open right above them, and only as a
	// sole at least three pixels wide.
	const brightness = (x, y) => Math.max(...data.subarray(at(x, y), at(x, y) + 3))
	const span = (x, y, joins) => {
		let [start, end] = [x, x]
		while (joins(start - 1, y)) {
			start--
		}
		while (joins(end + 1, y)) {
			end++
		}
		return Array.from({ length: end - start + 1 }, (_, i) => start + i)
	}
	const under = cleared.filter(([x, y]) => y > 0 && opaque(x, y - 1))
	const openEnds = new Set(under.filter(([x, y]) => y !== floor && brightness(x, y - 1) >= 0x40 && !isShadow(x, y - 1)).map(String))
	const soles = under.map(([x, y]) => {
		const shoe = span(x, y - 1, opaque).toSorted((a, b) => brightness(a, y - 1) - brightness(b, y - 1))
		const open = y === floor
			? brightness(shoe.at(-1), y - 1) >= 0x40
			: openEnds.has(String([x, y])) && span(x, y, (x, y) => openEnds.has(String([x, y]))).length >= 3
		return open && [x, y, shoe[0]]
	})
	for (const [x, y, outline] of soles.filter(Boolean)) {
		data.copy(data, at(x, y), at(outline, y - 1), at(outline, y - 1) + 4)
	}
}

function gameShades(game) {
	return (SHADOWS[game] ?? []).map(hex => [0, 2, 4].map(at => Number.parseInt(hex.slice(at, at + 2), 16)))
}

/** Writes the cast sprite of a catalog picture to `dest`. */
export async function writeCastSprite(game, source, dest) {
	const { data, info: { height, width } } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
	clearShadow(data, width, height, gameShades(game))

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

/**
 * Writes a left-facing, shadowless horizontal walk strip to `dest`, preserving cross-frame alignment.
 * The strip ends at the feet of frame 0, the standing pose.
 */
export async function writeCastWalkStrip(game, source, dest, frames = 4) {
	const { data, info: { height, width } } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
	if (width % frames !== 0) {
		throw new Error(`Expected walk strip width multiple of ${frames}, got ${width}: ${source}`)
	}
	const cellWidth = width / frames
	const shades = gameShades(game)
	const cells = []
	let [left, top, right, bottom] = [cellWidth, height, -1, -1]

	for (let i = 0; i < frames; i++) {
		const cell = Buffer.alloc(cellWidth * height * 4)
		for (let y = 0; y < height; y++) {
			const srcStart = (y * width + i * cellWidth) * 4
			data.copy(cell, y * cellWidth * 4, srcStart, srcStart + cellWidth * 4)
		}
		clearShadow(cell, cellWidth, height, shades)
		cells.push(cell)
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < cellWidth; x++) {
				// Frame 0 stands still, so its feet are the ground. A later frame can reach a row lower,
				// with a staff or with the sole that closes an open shoe. Those rows are left out, or the
				// standing figure would hang in the air.
				if (cell[(y * cellWidth + x) * 4 + 3] > 0 && (i === 0 || y <= bottom)) {
					[left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)]
				}
			}
		}
	}

	const [outWidth, outHeight] = [right - left + 1, bottom - top + 1]
	const stripWidth = outWidth * frames
	const out = Buffer.alloc(stripWidth * outHeight * 4)
	const mirror = FACING_RIGHT.has(game)
	for (let i = 0; i < frames; i++) {
		const cell = cells[i]
		for (let y = 0; y < outHeight; y++) {
			for (let x = 0; x < outWidth; x++) {
				const from = ((top + y) * cellWidth + left + (mirror ? outWidth - 1 - x : x)) * 4
				cell.copy(out, (y * stripWidth + i * outWidth + x) * 4, from, from + 4)
			}
		}
	}
	await sharp(out, { raw: { channels: 4, height: outHeight, width: stripWidth } }).webp({ lossless: true }).toFile(dest)
}
