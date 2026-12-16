// The site's figures: what one is made of, and how its parts are stacked into one picture.
//
// packages/pixel draws every part as a sheet of its own (`python3 -m kairopixel.maker`), all of one
// layout, and writes figure-parts.json: the layout and what there is to choose from. A sheet has a
// row for each act and a column for each beat of it, in cells of one size. This module only
// stacks the sheets of the parts chosen; it draws nothing itself.
import parts from '@/lib/figure-parts.json'

export const PARTS = parts

export type Act = keyof typeof parts.acts

/** What a figure wears, by the ids of figure-parts.json; null where it wears nothing. */
export interface Figure {
	glasses: null | string
	hair: string
	hat: null | string
	head: string
	item: null | string
	legs: string
	legsColour: string
	shoes: string
	top: string
	topColour: string
}

export const DEFAULT_FIGURE: Figure = {
	glasses: null,
	hair: 'chestnut',
	hat: null,
	head: 'tousled',
	item: null,
	legs: 'trousers',
	legsColour: 'khaki',
	shoes: 'brown',
	top: 'hoodie',
	topColour: 'sage',
}

const SHEETS = '/pixel/maker'
const ROWS = Object.keys(parts.acts).length

/** The size of a figure's whole sheet, in its own pixels. */
export const SHEET = { h: parts.cell.h * ROWS, rows: ROWS, w: parts.cell.w * parts.columns }

function pick<T>(from: readonly T[], random: () => number): T {
	return from[Math.floor(random() * from.length)]!
}

/** A figure put together by chance: now and then with glasses, a hat or something in its hand. */
export function randomFigure(random: () => number = Math.random): Figure {
	const legs = pick(parts.legs, random)
	return {
		glasses: random() < 0.2 ? pick(parts.glasses, random).id : null,
		hair: pick(parts.hairs, random).id,
		hat: random() < 0.25 ? pick(parts.hats, random).id : null,
		head: pick(parts.heads, random).id,
		item: random() < 0.3 ? pick(parts.items, random).id : null,
		legs: legs.id,
		legsColour: pick(legs.colours, random).id,
		shoes: pick(parts.shoes, random).id,
		top: pick(parts.tops, random).id,
		topColour: pick(parts.cloths, random).id,
	}
}

/** `figure` with every part that figure-parts.json does not offer replaced by the default one. */
export function validFigure(figure: Partial<Record<keyof Figure, null | string>>): Figure {
	const known = (from: readonly { id: string }[], id: null | string | undefined) => from.some(option => option.id === id)
	const legs = parts.legs.find(option => option.id === figure.legs) ?? parts.legs.find(option => option.id === DEFAULT_FIGURE.legs)!
	return {
		glasses: known(parts.glasses, figure.glasses) ? figure.glasses! : null,
		hair: known(parts.hairs, figure.hair) ? figure.hair! : DEFAULT_FIGURE.hair,
		hat: known(parts.hats, figure.hat) ? figure.hat! : null,
		head: known(parts.heads, figure.head) ? figure.head! : DEFAULT_FIGURE.head,
		item: known(parts.items, figure.item) ? figure.item! : null,
		legs: legs.id,
		legsColour: known(legs.colours, figure.legsColour) ? figure.legsColour! : legs.colours[0]!.id,
		shoes: known(parts.shoes, figure.shoes) ? figure.shoes! : DEFAULT_FIGURE.shoes,
		top: known(parts.tops, figure.top) ? figure.top! : DEFAULT_FIGURE.top,
		topColour: known(parts.cloths, figure.topColour) ? figure.topColour! : DEFAULT_FIGURE.topColour,
	}
}

/** A figure as the query of a link to it, and back. */
export function figureToQuery(figure: Figure): string {
	const query = new URLSearchParams()
	for (const [part, id] of Object.entries(figure)) {
		if (id)
			query.set(part, id)
	}
	return query.toString()
}

export function figureFromQuery(query: string): Figure {
	const given = new URLSearchParams(query)
	return validFigure(Object.fromEntries(Object.keys(DEFAULT_FIGURE).map(part => [part, given.get(part)])))
}

/** The sheets of a figure's parts, in the order they are drawn. */
function sheetsOf(figure: Figure): Record<string, string | undefined> {
	const top = parts.tops.find(option => option.id === figure.top)
	return {
		glasses: figure.glasses ?? undefined,
		hat: figure.hat ?? undefined,
		head: `${figure.head}-${figure.hair}`,
		item: figure.item ?? undefined,
		legs: `${figure.legs}-${figure.legsColour}`,
		shoes: `${figure.legs}-${figure.shoes}`,
		top: top?.coloured ? `${figure.top}-${figure.topColour}` : figure.top,
	}
}

const loading = new Map<string, Promise<HTMLImageElement>>()

function load(src: string): Promise<HTMLImageElement> {
	let image = loading.get(src)
	if (!image) {
		image = new Promise((resolve, reject) => {
			const element = new Image()
			element.onload = () => resolve(element)
			element.onerror = () => reject(new Error(`no sheet at ${src}`))
			element.src = src
		})
		loading.set(src, image)
	}
	return image
}

/**
 * A figure's whole sheet, its parts stacked: a row for each act, a column for each beat. Under a
 * hat the head's rows above its fringe are left out; they move with the head, so figure-parts.json
 * says for each beat how many rows that is.
 */
export async function drawFigure(figure: Figure): Promise<HTMLCanvasElement> {
	const sheets = sheetsOf(figure)
	const drawn = await Promise.all(parts.order.map(async (layer) => {
		const name = sheets[layer]
		return name ? { image: await load(`${SHEETS}/${layer}/${name}.png`), layer } : null
	}))
	const canvas = document.createElement('canvas')
	canvas.width = SHEET.w
	canvas.height = SHEET.h
	const context = canvas.getContext('2d')!
	for (const part of drawn) {
		if (!part)
			continue
		if (part.layer === 'head' && sheets.hat) {
			const head = document.createElement('canvas')
			head.width = SHEET.w
			head.height = SHEET.h
			const under = head.getContext('2d')!
			under.drawImage(part.image, 0, 0)
			const { tailRows } = parts.heads.find(option => option.id === figure.head)!
			for (const [act, { row }] of Object.entries(parts.acts)) {
				parts.hatLine[act as Act].forEach((rows, beat) => under.clearRect(beat * parts.cell.w, row * parts.cell.h, parts.cell.w, rows - tailRows))
			}
			context.drawImage(head, 0, 0)
		}
		else {
			context.drawImage(part.image, 0, 0)
		}
	}
	return canvas
}

/** The act a figure shows for what it is doing: one with its arm held out when it holds something. */
export function actOf(figure: Figure, doing: 'idle' | 'pace'): Act {
	if (!figure.item)
		return doing
	return doing === 'pace' ? 'carry' : 'hold'
}

/** The custom properties with which the `pixel-clip` utility (styles/global.css) plays an act of a sheet. */
export function clipProperties(act: Act, sheet?: string): Record<string, string> {
	const { beat, cells, row } = parts.acts[act]
	return {
		'--clip-beat': `${beat}ms`,
		'--clip-cells': String(cells),
		'--clip-columns': String(parts.columns),
		'--clip-h': String(parts.cell.h),
		'--clip-row': String(row),
		'--clip-rows': String(ROWS),
		'--clip-w': String(parts.cell.w),
		...(sheet ? { '--clip-src': `url(${sheet})` } : {}),
	}
}
