import type { Rect } from '@kairopedia/schema/grid'

import type { FoundCombo, Goal } from '@/lib/layout-combos'
import type { Look } from '@/lib/layout-drafts'
import type { BuildFloor, PlannerGame } from '@/lib/layout-game'
import type { PlannerPiece, Tile } from '@/lib/layout-plan'

import { overlaps } from '@kairopedia/schema/grid'
import { KAIRO_BOOK_LOGO_PATHS } from '@kairopedia/ui'

import { costOf, goalName, goalStates, groundTiles, isHarmful, piecesOn, titleOf, unitOf } from '@/lib/layout-game'
import { visibleTerrain } from '@/lib/layout-terrain'
import { BLOCKED, blockedName, categoryColor, constructionTiles, groundLegend, groundPatches, isMirrored, namesBlocked, orientationMark, partToShow, patches, zoneLabelRow } from '@/lib/layout-view'
import { formatNumber, SITE } from '@/lib/site'

// The sheet is laid out this wide, then enlarged until its pieces are sharp.
const SHEET = 900
const EDGE = 40
const WIDE = SHEET - EDGE * 2
const GAP = 28
const RULER = 28
// iPhones before iOS 18 leave a larger canvas blank.
const MOST_PIXELS = 4096 * 4096

interface Type {
	align?: CanvasTextAlign
	color?: string
	/** Set in the site's pixel font. */
	pixel?: boolean
	size: number
	weight?: number
}

const MUTED = 'text-kairo-ink-muted'
const HEADING: Type = { pixel: true, size: 24 }
const BODY: Type = { size: 21 }
const SMALL: Type = { color: MUTED, size: 18 }

/** Draws in the colors and fonts of the site's own classes. The probe is an element to read them from. */
function createPen(ctx: CanvasRenderingContext2D, probe: HTMLElement) {
	const seen = new Map<string, string>()
	const read = (className: string, property: 'backgroundColor' | 'color' | 'fontFamily') => {
		if (!seen.has(className)) {
			probe.className = className
			seen.set(className, getComputedStyle(probe)[property])
		}
		return seen.get(className)!
	}
	const set = ({ align = 'left', color = 'text-kairo-ink', pixel = false, size, weight = 400 }: Type) => {
		ctx.font = `${weight} ${size}px ${read(pixel ? 'font-pixel' : 'font-sans', 'fontFamily')}`
		ctx.fillStyle = read(color, 'color')
		ctx.textAlign = align
		ctx.textBaseline = 'middle'
	}
	return {
		box: (color: string, { h, w, x, y }: Rect, radius = 0) => {
			ctx.fillStyle = color.startsWith('bg-') ? read(color, 'backgroundColor') : color
			ctx.beginPath()
			ctx.roundRect(x, y, w, h, radius)
			ctx.fill()
		},
		ctx,
		outline: (color: string, { h, w, x, y }: Rect, line: number, radius = 0) => {
			ctx.strokeStyle = read(color, 'backgroundColor')
			ctx.lineWidth = line
			ctx.beginPath()
			ctx.roundRect(x + line / 2, y + line / 2, w - line, h - line, radius)
			ctx.stroke()
		},
		width: (text: string, type: Type) => {
			set(type)
			return ctx.measureText(text).width
		},
		/** Writes one line around the height `y`. */
		write: (text: string, x: number, y: number, type: Type) => {
			set(type)
			ctx.fillText(text, x, y)
		},
	}
}
type Pen = ReturnType<typeof createPen>

/** Breaks a name into the lines that let it be largest in a box. */
function fitName({ width }: Pen, name: string, { h, w }: Pick<Rect, 'h' | 'w'>, most: number, rows: number) {
	const letters = [...name]
	return Array.from({ length: rows }, (_, i) => {
		const each = Math.ceil(letters.length / (i + 1))
		const lines = Array.from({ length: Math.ceil(letters.length / each) }, (_, n) => letters.slice(n * each, (n + 1) * each).join(''))
		const widest = Math.max(...lines.map(line => width(line, { size: 100, weight: 600 })))
		return { lines, size: Math.min(most, w / widest * 100, h / lines.length / 1.2) }
	}).reduce((a, b) => b.size > a.size ? b : a)
}

function writeName({ write }: Pen, { lines, size }: ReturnType<typeof fitName>, x: number, y: number, type?: Partial<Type>) {
	for (const [i, line] of lines.entries()) {
		write(line, x, y + (i - (lines.length - 1) / 2) * size * 1.2, { size, ...type })
	}
}

interface Part {
	/** A color to explain, drawn as a square in front of the text. */
	swatch?: string | undefined
	text: string
	type: Type
}

/** Runs texts on, each on a new line when it does not fit on the current one. */
function runOn({ width }: Pen, parts: Part[], room: number) {
	const placed: (Part & { line: number, x: number })[] = []
	let [line, x] = [0, 0]
	for (const { swatch, text, type } of parts) {
		const lead = swatch ? 26 : 0
		if (x > 0 && x + lead + width(text, type) > room) {
			[line, x] = [line + 1, 0]
		}
		let last = { line, swatch, text: '', type, x }
		placed.push(last)
		// A long text breaks between clauses, or else between words, never in front of a comma or behind a ©.
		const clauses = text.match(/[^，。；]+[，。；]*/g) ?? []
		for (const piece of clauses.flatMap(clause => width(clause, type) > room ? clause.match(/(?:© ?)?[\w+%.]+[，。、；：）」]?|.[，。、；：）」]?/gu)! : clause)) {
			if (last.text && x + lead + width(last.text + piece, type) > room) {
				last.text = last.text.trimEnd();
				[line, x] = [line + 1, 0]
				last = { line, swatch: undefined, text: '', type, x }
				placed.push(last)
			}
			last.text += last.text ? piece : piece.trimStart()
		}
		x += lead + width(last.text, type) + 20
	}
	return { lines: placed.length > 0 ? line + 1 : 0, placed }
}

function drawRun({ box, write }: Pen, { placed }: ReturnType<typeof runOn>, x: number, y: number, leading: number) {
	for (const { line, swatch, text, type, ...item } of placed) {
		const middle = y + (line + 0.5) * leading
		if (swatch) {
			box(swatch, { h: 18, w: 18, x: x + item.x, y: middle - 9 }, 3)
		}
		write(text, x + item.x + (swatch ? 26 : 0), middle, type)
	}
}

/** One board, and the part of it to show. */
interface Frame {
	board: BuildFloor
	/** What lies under the pieces, in the order it is painted. `name` is written on it, `kind` is explained beside the board. */
	ground: (Rect & { color: string, kind?: string | undefined, name?: string | undefined })[]
	items: ReturnType<typeof constructionTiles>
	pieces: Map<string, PlannerPiece>
	title: string
	view: Rect
}

function frameOf(game: PlannerGame, board: BuildFloor, view: Rect): Frame {
	const terrain = visibleTerrain(board)
	const colors = groundLegend(terrain)
	const named = !!terrain && namesBlocked(terrain)
	const ground: Frame['ground'] = terrain
		? [
				...groundPatches(terrain, colors).map(({ label, ...box }) => ({ ...box, color: colors.get(label) ?? 'bg-kairo-ink/5', ...(colors.has(label) ? { kind: label } : { name: label }) })),
				...terrain.areas?.filter(({ id }) => !board.open?.includes(id)).flatMap(({ rects }) => rects.map(box => ({ ...box, color: 'bg-kairo-ink/20', kind: '未开放' }))) ?? [],
				...patches(terrain.blocked).map(({ label, ...box }) => ({ ...box, color: BLOCKED, kind: named ? undefined : '不能放', name: blockedName(label, named) })),
			]
		: []
	return {
		board,
		ground: [...ground, ...board.clearance.map(rect => ({ ...rect, color: 'bg-kairo-amber/25', kind: '梯位，要空着' }))].filter(box => overlaps(box, view)),
		items: constructionTiles(board, groundTiles(board)),
		pieces: piecesOn(game, board),
		title: board.preset ? titleOf(game, board) : '',
		view,
	}
}

/** What the colors and marks on a board stand for. */
function legendOf({ ground, items: { covered, visible: tiles }, pieces }: Frame): Part[] {
	const parts: Part[] = [
		...new Map(ground.flatMap(({ color, kind }) => kind ? [[kind, color] as const] : [])),
		...tiles.some(({ plot }) => plot) ? [['出入口', 'bg-amber-200'] as const] : [],
		...tiles.some(({ turned }) => turned) ? [['↻ 旋转 90°'] as const] : [],
		...tiles.some(({ direction }) => direction !== undefined) ? [['箭头是朝向'] as const] : [],
		...tiles.some(({ variant }) => variant !== undefined) ? [['角标数字是切换序号'] as const] : [],
	].map(([text, swatch]) => ({ swatch, text, type: SMALL }))
	// Label hidden flooring here instead of drawing over the building that stands on it.
	const span = (start: number, length: number) => length === 1 ? String(start + 1) : `${start + 1}–${start + length}`
	for (const { h, label, w, x, y } of patches(covered.map(({ key, x, y }) => ({ label: key, x, y })))) {
		parts.push({ text: `建筑下：${pieces.get(label)?.label ?? label} · ${span(x, w)} 列 ${span(y, h)} 行`, type: SMALL })
	}
	return parts
}

type Art = Map<string, HTMLCanvasElement>

/** Loads the pictures of the pieces, enlarged in whole steps, so their pixels stay even at any smaller size. */
async function loadArt(frames: Frame[]): Promise<Art> {
	const sources = new Map(frames.flatMap(({ items, pieces }) => items.all.flatMap(({ key }) => {
		const image = pieces.get(key)?.image
		return image ? [[key, image.src] as const] : []
	})))
	const loaded = await Promise.allSettled([...sources].map(async ([key, src]) => {
		const image = new Image()
		image.src = src
		await image.decode()
		const large = document.createElement('canvas')
		large.width = image.naturalWidth * 4
		large.height = image.naturalHeight * 4
		const ctx = large.getContext('2d')!
		ctx.imageSmoothingEnabled = false
		ctx.drawImage(image, 0, 0, large.width, large.height)
		return [key, large] as const
	}))
	// A piece whose picture can't be loaded shows its name instead.
	return new Map(loaded.flatMap(result => result.status === 'fulfilled' ? [result.value] : []))
}

/** Fits a picture into the middle of a box. */
function drawArt({ ctx }: Pen, art: HTMLCanvasElement, { h, w, x, y }: Rect, mirrored = false) {
	const scale = Math.min(w / art.width, h / art.height)
	ctx.save()
	ctx.translate(x + w / 2, y + h / 2)
	ctx.scale(mirrored ? -scale : scale, scale)
	ctx.drawImage(art, -art.width / 2, -art.height / 2)
	ctx.restore()
}

/** Draws a piece from its own corner: its picture over its name, or its name on the color of its kind. */
function drawTile(pen: Pen, tile: Tile, piece: PlannerPiece | undefined, cell: number, art: HTMLCanvasElement | undefined) {
	const { box, outline, write } = pen
	const [w, h] = [tile.w * cell, tile.h * cell]
	const line = Math.min(1.5, cell / 60)
	if (tile.plot) {
		for (const [cells, color] of [[tile.plot.body, 'bg-emerald-200'], [tile.plot.gate, 'bg-amber-200']] as const) {
			for (const i of cells) {
				box(color, { h: cell, w: cell, x: i % tile.w * cell, y: Math.floor(i / tile.w) * cell })
			}
		}
	}
	else {
		const card = { h: h - line * 2, w: w - line * 2, x: line, y: line }
		box(art ? 'bg-kairo-surface/70' : categoryColor(piece?.category), card, cell * 0.06)
		outline('bg-kairo-ink/20', card, line, cell * 0.06)
	}

	const most = art ? Math.min(24, cell * Math.min(0.32, 0.15 + 0.05 * Math.min(tile.w, tile.h))) : cell * 0.3
	const name = fitName(pen, piece?.label ?? tile.key, { h: art ? cell * 0.36 : h * 0.9, w: w - cell * 0.12 }, most, art ? 2 : 3)
	const caption = name.lines.length * name.size * 1.2
	if (art) {
		drawArt(pen, art, { h: h - caption - line * 4, w: w - line * 4, x: line * 2, y: line * 2 }, !!piece && isMirrored(tile, piece))
	}
	writeName(pen, name, w / 2, art ? h - line * 2 - caption / 2 : h / 2, { align: 'center', weight: 600 })

	const mark = orientationMark(tile)
	if (mark) {
		box('bg-kairo-ink', { h: cell * 0.24, w: cell * 0.24, x: line, y: line }, cell * 0.04)
		write(mark, line + cell * 0.12, line + cell * 0.12, { align: 'center', color: 'text-kairo-paper', size: cell * 0.2 })
	}
}

/** Draws the part of a board in view, with its row and column numbers, from the corner the pen stands on. */
function drawBoard(pen: Pen, { board, ground, items, pieces, view }: Frame, cell: number, art: Art) {
	const { box, ctx, outline, width, write } = pen
	const line = Math.min(1.5, cell / 60)
	const at = ({ h, w, x, y }: Rect) => ({ h: h * cell, w: w * cell, x: (x - view.x) * cell, y: (y - view.y) * cell })
	const sheet = at(view)

	const step = cell >= 18 ? 1 : 5
	const number: Type = { align: 'center', color: MUTED, size: Math.min(16, cell * 0.6) }
	for (const [count, first, across] of [[view.w, view.x, true], [view.h, view.y, false]] as const) {
		for (let i = 0; i < count; i++) {
			if (first + i === 0 || (first + i + 1) % step === 0) {
				write(String(first + i + 1), across ? (i + 0.5) * cell : -RULER / 2, across ? -RULER / 2 : (i + 0.5) * cell, number)
			}
		}
	}

	ctx.save()
	ctx.beginPath()
	ctx.rect(0, 0, sheet.w, sheet.h)
	ctx.clip()
	box('bg-kairo-paper', sheet)
	for (let i = 1; i < view.w; i++) {
		box('bg-kairo-border-hairline', { h: sheet.h, w: line, x: i * cell - line / 2, y: 0 })
	}
	for (let i = 1; i < view.h; i++) {
		box('bg-kairo-border-hairline', { h: line, w: sheet.w, x: 0, y: i * cell - line / 2 })
	}
	for (const { color, name, ...rect } of ground) {
		const { h, w, x, y } = at(rect)
		box(color, { h, w, x, y })
		// Between two pieces, a name would show through as a speck.
		if (name && !items.visible.some(tile => overlaps(tile, rect))) {
			writeName(pen, fitName(pen, name, { h: h * 0.9, w: w * 0.9 }, cell * 0.24, 3), x + w / 2, y + h / 2, { align: 'center', color: MUTED, weight: 600 })
		}
	}
	for (const zone of board.zones) {
		box('bg-kairo-violet/10', at(zone))
		ctx.setLineDash([cell * 0.14, cell * 0.1])
		outline('bg-kairo-violet', at(zone), line * 2.5)
		ctx.setLineDash([])
	}
	for (const tile of items.visible) {
		ctx.save()
		ctx.translate(at(tile).x, at(tile).y)
		drawTile(pen, tile, pieces.get(tile.key), cell, art.get(tile.key))
		ctx.restore()
	}
	for (const zone of board.zones) {
		const text = [zone.label, zone.floorKey && pieces.get(zone.floorKey)?.label].filter(Boolean).join(' · ')
		const type: Type = { color: 'text-kairo-violet-deep', size: cell * 0.2, weight: 600 }
		if (text) {
			const { w, x, y } = at(zoneLabelRow(zone, board.zones, view.y))
			const top = y + cell * 0.72
			type.size *= Math.min(1, (w - cell * 0.32) / width(text, type))
			box('bg-kairo-violet-soft', { h: cell * 0.28, w: width(text, type) + cell * 0.16, x: x + cell * 0.08, y: top }, cell * 0.04)
			write(text, x + cell * 0.16, top + cell * 0.14, type)
		}
	}
	ctx.restore()
	outline('bg-kairo-border-soft', sheet, 2)
}

/** Draws the whole map small, up to the right edge, and frames the part that the board shows. */
function drawLocator({ box, outline }: Pen, { board: { grid }, ground, items, view }: Frame, part: Rect, y: number) {
	const cell = Math.min(190 / grid.w, 116 / grid.h)
	const at = (rect: Rect) => ({ h: rect.h * cell, w: rect.w * cell, x: SHEET - EDGE - (grid.w - rect.x) * cell, y: y + rect.y * cell })
	box('bg-kairo-paper', at(view))
	for (const { color, ...rect } of ground) {
		box(color, at(rect))
	}
	for (const tile of items.visible) {
		box('bg-kairo-ink-muted', at(tile))
	}
	outline('bg-kairo-border-soft', at(view), 1)
	outline('bg-kairo-amber-deep', at(part), 3)
}

/** Sets boards side by side while they fit, in rows. A single one stands in the middle. */
function setBoards(pen: Pen, frames: Frame[], cell: number) {
	const single = frames.length === 1
	let [x, y, row] = [0, 0, 0]
	const blocks = frames.map((frame) => {
		const w = RULER + frame.view.w * cell
		if (x > 0 && x + w > WIDE) {
			[x, y, row] = [0, y + row + GAP, 0]
		}
		const left = single ? (WIDE - w) / 2 + RULER : x + RULER
		const legend = runOn(pen, legendOf(frame), single ? WIDE - left : Math.max(200, w - RULER))
		const top = y + (single ? 0 : 40) + RULER
		x += w + GAP
		row = Math.max(row, top - y + frame.view.h * cell + legend.lines * 28)
		return { frame, left, legend, top }
	})
	return { blocks, cell, height: y + row }
}

/** Finds the largest cells that keep the boards from stretching the sheet too long. */
function arrangeBoards(pen: Pen, frames: Frame[]) {
	const largest = Math.min(130, ...frames.map(({ view }) => (WIDE - RULER) / view.w))
	const limit = Math.min(2800, 700 + 500 * frames.length)
	for (let cell = largest; cell > 12; cell *= 0.96) {
		const set = setBoards(pen, frames, cell)
		if (set.height <= limit) {
			return set
		}
	}
	return setBoards(pen, frames, largest)
}

interface Sheet {
	art: Art
	done: [Goal, FoundCombo[]][]
	frames: Frame[]
	game: PlannerGame
	/** The whole map around a single board that shows only a part of it. */
	whole?: Frame | undefined
}

function drawCombos(pen: Pen, { done, game }: Sheet, top: number) {
	const { box, width, write } = pen
	let y = top
	for (const [goal, found] of done) {
		const name = goalName(game, goal)
		const badge = width(name, HEADING) + 20
		box('bg-kairo-emerald-soft', { h: 34, w: badge, x: EDGE, y }, 5)
		write(name, EDGE + 10, y + 17, { ...HEADING, color: 'text-kairo-emerald-deep' })
		// Without a name of its own, a combo goes by its members already.
		const recipes = goal.name ? new Set(found.map(({ combo }) => combo.keys.map(key => game.catalog.get(key)?.label).join('＋'))) : []
		const run = runOn(pen, [
			...[...recipes].map(text => ({ text, type: BODY })),
			...goal.bonus ? [{ text: goal.bonus, type: { ...BODY, color: MUTED } }] : [],
		], WIDE - badge - 16)
		drawRun(pen, run, EDGE + badge + 16, y + 2, 30)
		y += Math.max(34, 4 + run.lines * 30) + 10
	}
	return y
}

/** Lists what to build, in the order it is met on the boards, with how many and what they cost. */
function drawList(pen: Pen, { art, frames }: Sheet, top: number, amounts: Map<string, number>) {
	const { box, width, write } = pen
	const kinds = [...Map.groupBy(frames.flatMap(({ items, pieces }) => items.all
		.toSorted((a, b) => a.y - b.y || a.x - b.x)
		.map(({ key }) => pieces.get(key) ?? { key, label: key })), ({ key }) => key).values()]
	const [lead, leading] = art.size > 0 ? [52, 50] : [kinds.some(([piece]) => 'category' in piece!) ? 34 : 0, 40]
	const column = (WIDE - GAP * 2) / 3
	for (const [index, copies] of kinds.entries()) {
		const piece: Partial<PlannerPiece> & Pick<PlannerPiece, 'key' | 'label'> = copies[0]!
		const x = EDGE + index % 3 * (column + GAP)
		const y = top + (Math.floor(index / 3) + 0.5) * leading
		const picture = art.get(piece.key)
		if (picture) {
			drawArt(pen, picture, { h: 42, w: 42, x, y: y - 21 })
		}
		else if (lead > 0) {
			box(categoryColor(piece.category), { h: 22, w: 22, x: x + (lead - 34) / 2, y: y - 11 }, 4)
		}
		const count = copies.length > 1 ? `×${copies.length}` : ''
		const price = amounts.has(piece.key) ? formatNumber(amounts.get(piece.key)!) : ''
		const taken = [count, price].filter(Boolean).reduce((sum, text) => sum + width(text, SMALL) + 10, 0)
		const name = fitName(pen, piece.label, { h: 46, w: column - lead - taken }, BODY.size, 2)
		writeName(pen, name, x + lead, y)
		write(count, x + lead + 10 + Math.max(...name.lines.map(line => width(line, { size: name.size }))), y, SMALL)
		write(price, x + column, y, { ...SMALL, align: 'right' })
	}
	return top + Math.ceil(kinds.length / 3) * leading
}

/** Lays the sheet out from top to bottom. Tells how tall it gets and how large its cells are. */
function drawSheet(pen: Pen, sheet: Sheet) {
	const { box, ctx, write } = pen
	const { art, done, frames, game, whole } = sheet
	const boards = frames.map(({ board }) => board)
	const { amounts, summary } = costOf(game, boards)
	const price = amounts.size ? game.price : undefined

	let y = EDGE
	write(game.name, EDGE, y + 24, { pixel: true, size: 48 })
	if (whole) {
		drawLocator(pen, whole, frames[0]!.view, y)
	}
	y += 62
	if (frames.length === 1 && frames[0]!.title) {
		write(frames[0]!.title, EDGE, y + 14, { ...HEADING, color: MUTED })
		y += 38
	}
	const facts = runOn(pen, [
		...[...Map.groupBy(frames, ({ board }) => unitOf(game, board))].map(([unit, group]) => `${group.reduce((sum, { items }) => sum + items.all.length, 0)} ${unit}`),
		summary,
		done.length > 0 && `成立组合 ${done.length} 组`,
	].flatMap(text => text ? [{ text, type: { ...BODY, color: MUTED } }] : []), WIDE - (whole ? 210 : 0))
	drawRun(pen, facts, EDGE, y, 30)
	y += facts.lines * 30 + 14

	const { blocks, cell, height } = arrangeBoards(pen, frames)
	for (const { frame, left, legend, top } of blocks) {
		if (frames.length > 1) {
			write(frame.title, EDGE + left - RULER, y + top - RULER - 24, HEADING)
		}
		ctx.save()
		ctx.translate(EDGE + left, y + top)
		drawBoard(pen, frame, cell, art)
		ctx.restore()
		drawRun(pen, legend, EDGE + left, y + top + frame.view.h * cell + 6, 28)
	}
	y += height + 36

	if (done.length > 0) {
		write('成立的组合', EDGE, y + 14, HEADING)
		y = drawCombos(pen, sheet, y + 42) + 22
	}
	if (frames.some(({ items }) => items.all.length > 0)) {
		write('清单', EDGE, y + 14, HEADING)
		if (price) {
			write([price.label, price.unit].filter(Boolean).join(' · '), SHEET - EDGE, y + 14, { ...SMALL, align: 'right' })
		}
		y = drawList(pen, sheet, y + 42, amounts) + 24
	}

	box('bg-kairo-border-hairline', { h: 1.5, w: WIDE, x: EDGE, y })
	y += 18
	ctx.save()
	ctx.translate(EDGE, y)
	ctx.scale(2, 2)
	for (const { d, fill } of KAIRO_BOOK_LOGO_PATHS) {
		ctx.fillStyle = fill
		ctx.fill(new Path2D(d))
	}
	ctx.restore()
	write(new URL(SITE.url).host, EDGE + 42, y + 17, HEADING)
	const credit = runOn(pen, [{ text: `游戏素材 ${game.copyright}`, type: { ...SMALL, align: 'right', size: 16 } }], WIDE - 280)
	for (const { line, text, type } of credit.placed) {
		write(text, SHEET - EDGE, y + 17 + line * 22, type)
	}
	return { cell, height: y + 12 + credit.lines * 22 + EDGE - 8 }
}

/** Draws boards on a sheet that explains itself: where each piece stands, what it is called, and what they add up to. */
export async function drawPicture(game: PlannerGame, boards: BuildFloor[], look: Look): Promise<HTMLCanvasElement> {
	// Floors of one building show the same part, so what stands above what can be read off.
	const frames = boards.map(board => frameOf(game, board, partToShow(boards.filter(({ grid }) => grid.w === board.grid.w && grid.h === board.grid.h))))
	const [{ board, view }] = frames as [Frame]
	const done = boards.flatMap(item => goalStates(game, item.source, item.conflicts).flatMap(({ found }, index) =>
		isHarmful(game.goals[index]!) ? [] : found.map(combo => ({ combo, goal: game.goals[index]! }))))
	const sheet: Sheet = {
		art: look === 'image' ? await loadArt(frames) : new Map(),
		done: [...Map.groupBy(done, ({ goal }) => goal)].map(([goal, items]) => [goal, items.map(({ combo }) => combo)]),
		frames,
		game,
		whole: frames.length === 1 && (view.w < board.grid.w || view.h < board.grid.h) ? frameOf(game, board, { ...board.grid, x: 0, y: 0 }) : undefined,
	}

	const probe = document.createElement('div')
	// Always on light paper, whatever theme the page is in.
	probe.dataset.theme = 'light'
	probe.hidden = true
	document.body.append(probe)
	try {
		probe.className = 'font-pixel'
		const written = [game.name, SITE.url, '成立的组合清单', ...frames.map(({ title }) => title), ...sheet.done.map(([goal]) => goalName(game, goal))]
		// Without the pixel font, the sheet still reads in the next one of the stack.
		await document.fonts.load(`24px ${getComputedStyle(probe).fontFamily}`, written.join('')).catch(() => {})

		const canvas = document.createElement('canvas')
		// In the page, it draws Chinese the way the page's language does. On its own, it would follow the device's.
		probe.append(canvas)
		const ctx = canvas.getContext('2d')!
		const pen = createPen(ctx, probe)
		// The first run only finds out how tall the sheet gets.
		const { cell, height } = drawSheet(pen, sheet)
		const scale = Math.min(Math.max(2, 120 / cell), Math.sqrt(MOST_PIXELS / (SHEET * height)))
		canvas.width = Math.floor(SHEET * scale)
		canvas.height = Math.floor(height * scale)
		ctx.scale(scale, scale)
		ctx.imageSmoothingQuality = 'high'
		pen.box('bg-kairo-canvas', { h: height, w: SHEET, x: 0, y: 0 })
		drawSheet(pen, sheet)
		return canvas
	}
	finally {
		probe.remove()
	}
}
