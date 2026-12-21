import type { AccentColor, ComboRating } from '@kairopedia/schema'
import type { BadgeProps } from '@kairopedia/ui'
import type { CSSProperties } from 'react'

import { ACCENT_STYLE, Badge, Button, Card, CardContent, cn } from '@kairopedia/ui'
import { useMemo, useState } from 'react'

export interface LayoutTileView {
	category?: string
	h: number
	href?: string
	/** `type:id` of the catalog entry, shared by every copy of the same piece. */
	key?: string
	label: string
	size?: string
	w: number
	x: number
	y: number
	zone?: string
}

export interface LayoutZoneView {
	floor?: string
	h: number
	id: string
	label: string
	w: number
	x: number
	y: number
}

export interface LayoutComboView {
	bonus?: string
	/** Indexes into the layout's tiles. */
	members: number[]
	name: string
	rating: ComboRating
	zone?: string
}

export interface LayoutView {
	combos: LayoutComboView[]
	credit: { author: string, note?: string, url?: string }
	demo: boolean
	grid: { h: number, w: number }
	id: string
	summary?: string
	tiles: LayoutTileView[]
	title: string
	zones: LayoutZoneView[]
}

interface Props {
	accent: AccentColor
	layouts: LayoutView[]
	ratingLabels: Record<ComboRating, string>
}

const RATING_BADGE: Record<ComboRating, NonNullable<BadgeProps['variant']>> = {
	bad: 'rose',
	creative: 'violet',
	good: 'emerald',
	great: 'amber',
	normal: 'sky',
	poor: 'rose',
}

const GOOD_RATINGS = new Set<ComboRating>(['creative', 'good', 'great', 'normal'])

/** A steady pastel per category, so the same kind of piece keeps its colour across layouts. */
function categoryHue(category = ''): number {
	let hash = 0
	for (const char of category) {
		hash = (hash * 31 + char.codePointAt(0)!) % 360
	}
	return hash
}

function place({ h, w, x, y }: { h: number, w: number, x: number, y: number }): CSSProperties {
	return { gridColumn: `${x + 1} / span ${w}`, gridRow: `${y + 1} / span ${h}` }
}

export function LayoutMap({ accent, layouts, ratingLabels }: Props) {
	const accentStyle = ACCENT_STYLE[accent]
	const [layoutId, setLayoutId] = useState(layouts[0]?.id)
	const [selected, setSelected] = useState<null | number>(null)
	const [comboIndex, setComboIndex] = useState<null | number>(null)
	const layout = layouts.find(item => item.id === layoutId) ?? layouts[0]

	const comboMembers = useMemo(() => new Set(comboIndex === null ? [] : layout?.combos[comboIndex]?.members ?? []), [comboIndex, layout])
	const selectedCombos = useMemo(
		() => selected === null ? [] : (layout?.combos ?? []).flatMap((combo, index) => combo.members.includes(selected) ? [index] : []),
		[layout, selected],
	)
	const partners = useMemo(
		() => new Set(selectedCombos.flatMap(index => layout?.combos[index]?.members ?? [])),
		[layout, selectedCombos],
	)

	if (!layout) {
		return null
	}

	const tile = selected === null ? undefined : layout.tiles[selected]
	const zoneLabel = (id?: string) => layout.zones.find(zone => zone.id === id)?.label

	const chooseLayout = (id: string) => {
		setLayoutId(id)
		setSelected(null)
		setComboIndex(null)
	}

	return (
		<div className="flex flex-col gap-4 py-4">
			{layouts.length > 1 && (
				<div className="flex flex-wrap gap-2">
					{layouts.map(item => (
						<Button
							key={item.id}
							onClick={() => chooseLayout(item.id)}
							size="sm"
							variant={item.id === layout.id ? accentStyle.buttonVariant : 'outline'}
						>
							{item.title}
						</Button>
					))}
				</div>
			)}

			<div>
				<h2 className="font-pixel text-base text-kairo-ink">{layout.title}</h2>
				{layout.summary && <p className="mt-1 text-sm text-kairo-ink-muted">{layout.summary}</p>}
				{layout.demo && <p className="mt-1 text-xs text-kairo-ink-muted">示例布局，只演示布局图怎么用，不是实机通关布局。</p>}
			</div>

			<div className="overflow-x-auto">
				<div
					style={{
						gridTemplateColumns: `repeat(${layout.grid.w}, minmax(2.25rem, 1fr))`,
						gridTemplateRows: `repeat(${layout.grid.h}, 2.25rem)`,
						minWidth: `${layout.grid.w * 2.25}rem`,
					}}
					aria-label={`${layout.title}，${layout.grid.w}×${layout.grid.h} 格`}
					className="relative grid gap-px rounded-md bg-kairo-border-hairline p-px"
					role="group"
				>
					{Array.from({ length: layout.grid.w * layout.grid.h }, (_, cell) => (
						<div
							aria-hidden="true"
							className="bg-kairo-paper"
							key={`cell-${cell}`}
							style={place({ h: 1, w: 1, x: cell % layout.grid.w, y: Math.floor(cell / layout.grid.w) })}
						/>
					))}
					{layout.zones.map(zone => (
						<div
							aria-hidden="true"
							className="pointer-events-none z-10 rounded-sm border-2 border-kairo-ink/40 bg-kairo-surface/60"
							key={zone.id}
							style={place(zone)}
						>
							<span className="px-1 font-pixel text-[10px] text-kairo-ink-muted">
								{zone.label}
								{zone.floor && ` · ${zone.floor}`}
							</span>
						</div>
					))}
					{layout.tiles.map((item, index) => {
						const hue = categoryHue(item.category)
						const dim = (comboIndex !== null && !comboMembers.has(index)) || (selected !== null && selected !== index && !partners.has(index))
						return (
							<button
								className={cn(
									'z-20 m-0.5 flex items-center justify-center overflow-hidden rounded-sm',
									'border border-kairo-ink/30 p-0.5 text-center text-[11px]/tight text-kairo-ink',
									'transition-opacity',
									selected === index && 'ring-2 ring-kairo-ink',
									dim && 'opacity-35',
								)}
								onClick={() => {
									setComboIndex(null)
									setSelected(selected === index ? null : index)
								}}
								aria-pressed={selected === index}
								key={`${item.key ?? item.label}-${item.x}-${item.y}`}
								style={{ ...place(item), backgroundColor: `oklch(0.9 0.06 ${hue})` }}
								title={item.size ? `${item.label}（${item.size}）` : item.label}
								type="button"
							>
								{item.label}
							</button>
						)
					})}
				</div>
			</div>

			{tile && (
				<Card>
					<CardContent className="flex flex-col gap-2 py-3">
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-pixel text-sm text-kairo-ink">{tile.label}</span>
							{tile.category && <Badge variant="outline">{tile.category}</Badge>}
							{tile.size && <Badge variant="outline">{`占地 ${tile.size}`}</Badge>}
							{tile.zone && <Badge variant="default">{zoneLabel(tile.zone)}</Badge>}
						</div>
						{selectedCombos.length > 0
							? (
									<ul className="flex flex-col gap-1 text-sm text-kairo-ink">
										{selectedCombos.map((index) => {
											const combo = layout.combos[index]!
											const others = combo.members.filter(member => member !== selected).map(member => layout.tiles[member]?.label).join('、')
											return (
												<li className="flex flex-wrap items-center gap-2" key={`${combo.name}-${index}`}>
													<Badge variant={RATING_BADGE[combo.rating]}>{ratingLabels[combo.rating]}</Badge>
													<span>{`${combo.name}：和${others}`}</span>
												</li>
											)
										})}
									</ul>
								)
							: <p className="text-sm text-kairo-ink-muted">在这个区域里没有凑成组合。</p>}
						{tile.href && (
							<a className={cn('text-sm underline underline-offset-2', accentStyle.text)} href={tile.href}>
								查看词条
							</a>
						)}
					</CardContent>
				</Card>
			)}

			{layout.combos.length > 0 && (
				<section aria-labelledby="layout-combos" className="flex flex-col gap-2">
					<h2 className="font-pixel text-sm text-kairo-ink" id="layout-combos">{`本布局凑成的组合（${layout.combos.length}）`}</h2>
					<ul className="flex flex-col gap-1.5">
						{layout.combos.map((combo, index) => (
							<li key={`${combo.zone ?? 'all'}-${combo.members.join('-')}-${combo.name}`}>
								<button
									className={cn(
										'flex w-full flex-wrap items-center gap-2 rounded-md border border-kairo-border-hairline',
										'px-3 py-2 text-left text-sm text-kairo-ink',
										comboIndex === index && 'bg-kairo-surface',
									)}
									onClick={() => {
										setSelected(null)
										setComboIndex(comboIndex === index ? null : index)
									}}
									aria-pressed={comboIndex === index}
									type="button"
								>
									<Badge variant={RATING_BADGE[combo.rating]}>{ratingLabels[combo.rating]}</Badge>
									<span className={cn(!GOOD_RATINGS.has(combo.rating) && 'text-kairo-ink-muted')}>{combo.name}</span>
									<span className="text-kairo-ink-muted">{combo.members.map(member => layout.tiles[member]?.label).join(' + ')}</span>
									{combo.zone && <span className="text-xs text-kairo-ink-muted">{zoneLabel(combo.zone)}</span>}
									{combo.bonus && <span className="basis-full text-xs text-kairo-ink-muted">{combo.bonus}</span>}
								</button>
							</li>
						))}
					</ul>
				</section>
			)}

			<p className="text-xs text-kairo-ink-muted">
				布局：
				{layout.credit.url
					? <a className="underline underline-offset-2" href={layout.credit.url} rel="noopener" target="_blank">{layout.credit.author}</a>
					: layout.credit.author}
				{layout.credit.note && `。${layout.credit.note}`}
			</p>
		</div>
	)
}
