import type { Look } from '@/lib/layout-drafts'
import type { PlannerGame } from '@/lib/layout-game'
import type { PlannerPiece, PlannerPlan } from '@/lib/layout-plan'

import { cn, Input } from '@kairopedia/ui'
import { useMemo, useState } from 'react'

import { PlannerSelect } from '@/components/layout-maps'
import { catalogSearch } from '@/lib/catalog-search'
import { isCastle, isStore, piecesOn, unitOf } from '@/lib/layout-game'
import { categoryColor } from '@/lib/layout-view'
import { formatNumber } from '@/lib/site'

const ALL = 'all'

interface PieceListProps {
	game: PlannerGame
	/** The piece in hand. */
	held?: string | undefined
	look: Look
	onHold: (key?: string) => void
	plan: PlannerPlan
}

function PieceButton({ count, game, held, look, onHold, piece }: { count: number, game: PlannerGame, held: boolean, look: Look, onHold: () => void, piece: PlannerPiece }) {
	const { category, h, image, label, price, size, w } = piece
	const facts = [w * h > 1 && size, price !== undefined && (isCastle(game, piece.key) && !count ? '首座 500' : formatNumber(price))].filter(Boolean).join(' · ')
	const drawn = look === 'image' && !!image
	return (
		<button
			className={cn(
				`
					relative flex min-h-19 w-full cursor-pointer flex-col items-center justify-between gap-1 rounded-[6px]
					border bg-kairo-paper p-1 text-center transition-colors
					focus-visible:outline-2 focus-visible:outline-offset-2
				`,
				held
					? 'border-kairo-sky-deep bg-kairo-sky-soft ring-1 ring-kairo-sky-deep'
					: `
						border-kairo-border-hairline
						hover:border-kairo-border-accent
					`,
			)}
			aria-pressed={held}
			onClick={onHold}
			title={label}
			type="button"
		>
			{drawn
				? (
						<>
							<span className="grid h-10 w-full place-items-center">
								<img
									className="
										max-h-10 max-w-full object-contain
										[@media(min-resolution:2dppx)]:pixel-art
									"
									alt=""
									decoding="async"
									loading="lazy"
									src={image.src}
								/>
							</span>
							<span className="line-clamp-2 text-[11px]/tight text-kairo-ink">{label}</span>
						</>
					)
				: (
						<span
							className="grid w-full grow place-items-center rounded-[4px] px-0.5 text-xs/tight wrap-anywhere text-stone-900"
							style={{ backgroundColor: categoryColor(category) }}
						>
							{label}
						</span>
					)}
			{facts && <span className="text-[10px]/3 text-kairo-ink-muted tabular-nums">{facts}</span>}
			{count > 0 && (
				<span className="absolute top-0.5 right-0.5 rounded-[3px] bg-kairo-ink px-1 text-[10px]/3.5 text-kairo-paper tabular-nums">{`×${count}`}</span>
			)}
		</button>
	)
}

/** Everything that can be put on this board, to take one in hand. */
export function PieceList({ game, held, look, onHold, plan }: PieceListProps) {
	const [query, setQuery] = useState('')
	const [category, setCategory] = useState(ALL)
	const known = piecesOn(game, plan)
	const pieces = useMemo(() => [...known.values()].filter(piece => !piece.skipped && !piece.referenceOnly), [known])
	const categories = useMemo(() => [...new Set(pieces.flatMap(piece => piece.category ?? []))], [pieces])
	const counts = useMemo(() => Map.groupBy(plan.tiles, tile => tile.key), [plan.tiles])
	const noun = unitOf(game, plan).slice(1)
	const match = catalogSearch(query)
	const shown = pieces.filter(piece => (category === ALL || piece.category === category) && match([piece.label, piece.category]))
	return (
		<div className="flex flex-col gap-2">
			{isStore(plan) && <p className="text-xs text-kairo-ink-muted">一个货柜在店里占一格。要排里面的商品，把地图换成「货柜」。</p>}
			<div className="flex gap-2">
				<Input
					aria-label={`搜索${noun}`}
					className="h-8 min-w-0 flex-1"
					data-search=""
					onChange={event => setQuery(event.target.value)}
					placeholder={`搜${noun}`}
					type="search"
					value={query}
				/>
				{categories.length > 1 && (
					<PlannerSelect
						className="w-30 shrink-0"
						items={[{ label: '全部', value: ALL }, ...categories.map(value => ({ label: value, value }))]}
						label="分类"
						onChange={setCategory}
						value={category}
					/>
				)}
			</div>
			{shown.length === 0 && <p className="py-4 text-center text-xs text-kairo-ink-muted" role="status">{`没有匹配的${noun}`}</p>}
			<ul className="grid grid-cols-[repeat(auto-fill,minmax(4.9rem,1fr))] gap-1.5">
				{shown.map(piece => (
					<li className="flex" key={piece.key}>
						<PieceButton
							count={counts.get(piece.key)?.length ?? 0}
							game={game}
							held={held === piece.key}
							look={look}
							onHold={() => onHold(held === piece.key ? undefined : piece.key)}
							piece={piece}
						/>
					</li>
				))}
			</ul>
		</div>
	)
}
