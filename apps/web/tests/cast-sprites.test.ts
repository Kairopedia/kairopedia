import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import sharp from 'sharp'
import { it } from 'vitest'

import { writeCastSprite, writeCastWalkStrip } from '../scripts/cast-sprites.mjs'

const COLORS: Record<string, string> = {
	b: '2040c0', // body
	g: '4a3636', // shoe, close to the shadow
	m: '46413e', // slanted ground shadow
	o: '290e09', // outline
	r: 'e00000', // left cheek, to see the mirror
	s: '483434', // ground shadow
	w: '767676', // gray ground shadow
}
const dir = mkdtempSync(path.join(tmpdir(), 'cast-'))

async function draw(rows: string[], file: string) {
	const pixels = rows.flatMap(row => [...row].flatMap(char =>
		char === '.' ? [0, 0, 0, 0] : [0, 2, 4].map(at => Number.parseInt(COLORS[char]!.slice(at, at + 2), 16)).concat(255)))
	await sharp(Buffer.from(pixels), { raw: { channels: 4, height: rows.length, width: rows[0]!.length } }).png().toFile(file)
}

async function read(file: string) {
	const { data, info } = await sharp(file).raw().ensureAlpha().toBuffer({ resolveWithObject: true })
	const names = Object.fromEntries(Object.entries(COLORS).map(([char, hex]) => [hex, char]))
	return Array.from({ length: info.height }, (_, y) => Array.from({ length: info.width }, (_, x) => {
		const at = (y * info.width + x) * 4
		return data[at + 3] ? names[[...data.subarray(at, at + 3)].map(value => value.toString(16).padStart(2, '0')).join('')] : '.'
	}).join(''))
}

const FIGURE = [
	'..ooo..',
	'.orbbo.',
	'.obbbo.',
	'.obbbo.',
	'.obbbo.',
	'.obbbo.',
	'.obbbo.',
	'.obbbo.',
	'.ogogo.',
	'sooooos',
	'sssssss',
	'.sssss.',
]

it('stands every picture looking left on no shadow, keeping shoes that match the shadow', async () => {
	const source = path.join(dir, 'figure.png')
	await draw(FIGURE, source)

	// Cafe Master Story draws its people looking right, over a dark brown ellipse.
	await writeCastSprite('cafe-master-story', source, path.join(dir, 'cafe.webp'))
	assert.deepEqual(await read(path.join(dir, 'cafe.webp')), [
		'.ooo.',
		'obbro',
		'obbbo',
		'obbbo',
		'obbbo',
		'obbbo',
		'obbbo',
		'obbbo',
		'ogogo',
		'ooooo',
	])

	// A game with neither keeps the picture as it is.
	await writeCastSprite('the-pyraplex', source, path.join(dir, 'pyraplex.webp'))
	assert.deepEqual(await read(path.join(dir, 'pyraplex.webp')), FIGURE)

	// Dream Town Story draws no soles: the shadow closes the shoes, so its top row becomes the outline.
	const open = path.join(dir, 'open.png')
	await draw([...FIGURE.slice(0, 8), '.obbbo.', '.ogrgo.', 'wwwwwww', '.wwwww.'], open)
	await writeCastSprite('dream-town-story', open, path.join(dir, 'open.webp'))
	assert.deepEqual((await read(path.join(dir, 'open.webp'))).slice(-3), [
		'obbbo',
		'ogrgo',
		'ooooo',
	])

	// The Manga Works slants its shadow, so one foot stands a row higher, on the shadow's end. The end
	// closes that foot, and leaves the cane beside it alone.
	const slanted = path.join(dir, 'slanted.png')
	await draw([
		'...ooooooo.b',
		'...obbbbbo.b',
		'...obbobbbob',
		'..obbbommmmm',
		'.mmmmmmmmmmm',
		'mmmmmmmmmmm.',
	], slanted)
	await writeCastSprite('the-manga-works', slanted, path.join(dir, 'slanted.webp'))
	assert.deepEqual(await read(path.join(dir, 'slanted.webp')), [
		'b.ooooooo.',
		'b.obbbbbo.',
		'bobbbobbo.',
		'..oooobbbo',
		'.....ooooo',
	])

	// A portrait is no standing figure, and is still a member of the cast.
	const portrait = path.join(dir, 'portrait.png')
	await draw(['roo', 'obo', 'ooo'], portrait)
	await writeCastSprite('cafe-master-story', portrait, path.join(dir, 'portrait.webp'))
	assert.deepEqual(await read(path.join(dir, 'portrait.webp')), ['oor', 'obo', 'ooo'])
})

it('clears shadows, mirrors per cell, and keeps cross-frame vertical alignment in walk strips', async () => {
	// 2 cells of 7x13 (14px wide): cell 0 stands at y=9..12; cell 1 lifts its foot 1px higher (y=8..11).
	const cell0 = [
		'.......',
		'..ooo..',
		'.orbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.ogogo.',
		'sooooos',
		'sssssss',
		'.sssss.',
	]
	const cell1 = [
		'..ooo..',
		'.orbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.obbbo.',
		'.ogogo.',
		'sooooos',
		'sssssss',
		'.sssss.',
		'.......',
	]
	const strip = cell0.map((row, y) => row + cell1[y])
	const stripPath = path.join(dir, 'walk-strip.png')
	await draw(strip, stripPath)

	await writeCastWalkStrip('cafe-master-story', stripPath, path.join(dir, 'walk-cafe.webp'), 2)
	// Shared union height is 11 rows (cell 1 top at row 0..9 + cell 0 bottom at row 1..10); mirrored left within 5px cell.
	assert.deepEqual(await read(path.join(dir, 'walk-cafe.webp')), [
		'......ooo.',
		'.ooo.obbro',
		'obbroobbbo',
		'obbboobbbo',
		'obbboobbbo',
		'obbboobbbo',
		'obbboobbbo',
		'obbboobbbo',
		'obbboogogo',
		'ogogoooooo',
		'ooooo.....',
	])

	// Also clears shadow pixels sitting between separated stride feet without filling the gap as a sole.
	const stride = [
		'.ooo....ooo.',
		'obbbo..obbbo',
		'ogogo..ogogo',
		'sooossssooos',
		'.ssssssssss.',
	]
	const stridePath = path.join(dir, 'stride.png')
	await draw(stride, stridePath)
	await writeCastSprite('cafe-master-story', stridePath, path.join(dir, 'stride.webp'))
	assert.deepEqual(await read(path.join(dir, 'stride.webp')), [
		'.ooo....ooo.',
		'obbbo..obbbo',
		'ogogo..ogogo',
		'.ooo....ooo.',
	])

	// The standing frame's feet are the ground. The stepping frame reaches a row lower, with the sole
	// that closes its open shoe. That row is cut, or the standing frame would hang in the air.
	const step = path.join(dir, 'step.png')
	await draw([
		'.ooo..ooo.',
		'obbboobbbo',
		'oooooobrbo',
		'wwwwwwwwww',
		'.www..www.',
	], step)
	await writeCastWalkStrip('convenience-stories', step, path.join(dir, 'step.webp'), 2)
	assert.deepEqual(await read(path.join(dir, 'step.webp')), [
		'.ooo..ooo.',
		'obbboobbbo',
		'oooooobrbo',
	])
})
