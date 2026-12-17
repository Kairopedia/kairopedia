import type { CSSProperties, ReactNode } from 'react'

import type { Figure } from '@/lib/figure'

import { Button, Card, CardContent, cn } from '@kairopedia/ui'
import { useEffect, useState } from 'react'

import {
	actOf,
	clipProperties,
	DEFAULT_FIGURE,
	drawFigure,
	figureFromQuery,
	figureToQuery,
	PARTS,
	randomFigure,
	SHEET,
} from '@/lib/figure'

type Doing = 'idle' | 'pace'

const DOINGS: { id: Doing, label: string }[] = [
	{ id: 'idle', label: '站立' },
	{ id: 'pace', label: '走路' },
]
// One pixel of the figure, in CSS pixels, in the picture that is saved. The preview sets its own
// --pixel-unit: 3px on narrow screens, where it stays in view above the options, and 6px from md up.
const SAVED_UNIT = 8

interface Option {
	id: string
	label: string
	swatch?: string
}

function Group({ children, label }: { children: ReactNode, label: string }) {
	return (
		<div className="
			flex flex-col gap-1.5
			sm:flex-row sm:items-start sm:gap-3
		"
		>
			<h2 className="
				w-14 shrink-0 font-pixel text-xs text-kairo-ink-muted
				sm:pt-2
			"
			>
				{label}
			</h2>
			<div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
		</div>
	)
}

function Choices({ chosen, none, onChoose, options }: {
	chosen: null | string
	none?: string
	onChoose: (id: null | string) => void
	options: readonly Option[]
}) {
	return (
		<div className="flex flex-wrap gap-1.5">
			{none !== undefined && (
				<Button aria-pressed={chosen === null} onClick={() => onChoose(null)} size="sm" variant={chosen === null ? 'primary' : 'outline'}>
					{none}
				</Button>
			)}
			{options.map(option => (
				<Button
					aria-pressed={chosen === option.id}
					key={option.id}
					onClick={() => onChoose(option.id)}
					size="sm"
					variant={chosen === option.id ? 'primary' : 'outline'}
				>
					{option.label}
				</Button>
			))}
		</div>
	)
}

function Swatches({ chosen, label, onChoose, options }: {
	chosen: string
	label: string
	onChoose: (id: string) => void
	options: readonly Option[]
}) {
	return (
		<div aria-label={label} className="flex flex-wrap gap-1.5" role="group">
			{options.map(option => (
				<button
					className={cn(
						`
							size-7 cursor-pointer rounded-[4px] border border-kairo-border-soft
							focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kairo-amber-deep
						`,
						chosen === option.id && 'ring-2 ring-kairo-ink ring-offset-2 ring-offset-kairo-canvas',
					)}
					aria-label={option.label}
					aria-pressed={chosen === option.id}
					key={option.id}
					onClick={() => onChoose(option.id)}
					style={{ backgroundColor: option.swatch }}
					title={option.label}
					type="button"
				/>
			))}
		</div>
	)
}

export function FigureMaker() {
	// Drawn in the browser only (the page mounts it with client:only), so the figure a link names is there from the start.
	const [figure, setFigure] = useState<Figure>(() => window.location.search ? figureFromQuery(window.location.search) : DEFAULT_FIGURE)
	const [doing, setDoing] = useState<Doing>('idle')
	const [sheet, setSheet] = useState<HTMLCanvasElement | null>(null)

	useEffect(() => {
		let current = true
		drawFigure(figure).then((canvas) => {
			if (current)
				setSheet(canvas)
		})
		return () => {
			current = false
		}
	}, [figure])

	// The address is a link to the figure shown, from the first change on.
	const show = (next: Figure) => {
		setFigure(next)
		window.history.replaceState(null, '', `?${figureToQuery(next)}`)
	}
	const change = (part: Partial<Figure>) => show({ ...figure, ...part })
	const top = PARTS.tops.find(option => option.id === figure.top)
	const legs = PARTS.legs.find(option => option.id === figure.legs) ?? PARTS.legs[0]!
	const act = actOf(figure, doing)

	const save = () => {
		if (!sheet)
			return
		// The first beat of standing, or of holding: the figure at rest.
		const { h, w } = PARTS.cell
		const picture = document.createElement('canvas')
		picture.width = w * SAVED_UNIT
		picture.height = h * SAVED_UNIT
		const context = picture.getContext('2d')!
		context.imageSmoothingEnabled = false
		context.drawImage(sheet, 0, PARTS.acts[actOf(figure, 'idle')].row * h, w, h, 0, 0, picture.width, picture.height)
		const link = document.createElement('a')
		link.download = 'kairopedia-figure.png'
		link.href = picture.toDataURL('image/png')
		link.click()
	}

	return (
		<div className="
			grid gap-5
			md:grid-cols-[15rem_1fr] md:items-start
		"
		>
			{/* Below md the options run long, so the preview rides in a strip under the top bar. */}
			<div className="
				sticky top-13 z-20 -mx-4 bg-kairo-canvas px-4 pt-2 pb-3
				sm:top-14 sm:-mx-6 sm:px-6
				md:top-20 md:mx-0 md:bg-transparent md:p-0
			"
			>
				<Card>
					<CardContent className="
						flex items-center gap-3 p-3
						md:flex-col md:gap-4 md:p-4
					"
					>
						<div
							className="
								box-content flex shrink-0 items-end justify-center pixel-dot-grid px-2 pt-2 [--pixel-unit:3px]
								md:w-full md:border-b md:border-kairo-border-hairline md:px-0 md:pt-6 md:[--pixel-unit:6px]
							"
							style={{ minHeight: `calc(${PARTS.cell.h} * var(--pixel-unit))`, minWidth: `calc(${PARTS.cell.w} * var(--pixel-unit))` }}
						>
							{sheet && (
								<div
									aria-label="小人预览"
									className="pixel-clip"
									key={act}
									role="img"
									style={clipProperties(act, sheet.toDataURL()) as CSSProperties}
								/>
							)}
						</div>

						<div className="
							flex min-w-0 flex-1 flex-col gap-2
							md:items-center md:gap-4
						"
						>
							<Choices chosen={doing} onChoose={id => setDoing(id as Doing)} options={DOINGS} />

							<div className="
								flex flex-wrap gap-2
								md:justify-center
							"
							>
								<Button onClick={() => show(randomFigure())} size="sm" variant="primary">
									随机一个
								</Button>
								<Button disabled={!sheet} onClick={save} size="sm" variant="outline">
									保存图片
								</Button>
							</div>
						</div>

						<p className="
							hidden text-center text-[11px]/relaxed text-kairo-ink-muted
							md:block
						"
						>
							{`原图 ${PARTS.cell.w}×${PARTS.cell.h} 像素，整张动作表 ${SHEET.w}×${SHEET.h}。地址栏里的链接就是这个小人。`}
						</p>
					</CardContent>
				</Card>
			</div>

			<div className="flex flex-col gap-4">
				<Group label="发型">
					<Choices chosen={figure.head} onChoose={id => change({ head: id! })} options={PARTS.heads} />
					<Swatches chosen={figure.hair} label="发色" onChoose={id => change({ hair: id })} options={PARTS.hairs} />
				</Group>
				<Group label="帽子">
					<Choices chosen={figure.hat} none="不戴" onChoose={id => change({ hat: id })} options={PARTS.hats} />
				</Group>
				<Group label="眼镜">
					<Choices chosen={figure.glasses} none="不戴" onChoose={id => change({ glasses: id })} options={PARTS.glasses} />
				</Group>
				<Group label="上衣">
					<Choices chosen={figure.top} onChoose={id => change({ top: id! })} options={PARTS.tops} />
					{top?.coloured && (
						<Swatches chosen={figure.topColour} label="上衣颜色" onChoose={id => change({ topColour: id })} options={PARTS.cloths} />
					)}
				</Group>
				<Group label="下装">
					<Choices
						onChoose={(id) => {
							const next = PARTS.legs.find(option => option.id === id)!
							change({ legs: next.id, legsColour: next.colours.some(colour => colour.id === figure.legsColour) ? figure.legsColour : next.colours[0]!.id })
						}}
						chosen={figure.legs}
						options={PARTS.legs}
					/>
					<Swatches chosen={figure.legsColour} label="下装颜色" onChoose={id => change({ legsColour: id })} options={legs.colours} />
				</Group>
				<Group label="鞋">
					<Swatches chosen={figure.shoes} label="鞋的颜色" onChoose={id => change({ shoes: id })} options={PARTS.shoes} />
				</Group>
				<Group label="手上">
					<Choices chosen={figure.item} none="空手" onChoose={id => change({ item: id })} options={PARTS.items} />
				</Group>
			</div>
		</div>
	)
}
