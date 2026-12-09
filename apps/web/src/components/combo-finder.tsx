import type { ComboRating } from '@kairopedia/schema'

import { useMemo, useState } from 'react'

import { CheckIcon, SearchIcon } from '@/components/pixel-icons'

export interface ComboItemRefView {
	id: string
	key: string
	label: string
	type: string
	typeLabel: string
}

export interface ComboEntryView {
	bonus: string
	id: string
	items: ComboItemRefView[]
	name: string
	rating: ComboRating
	source?: string
	verified: boolean
}

export interface ElementGroupView {
	items: ComboItemRefView[]
	type: string
	typeLabel: string
}

interface ComboFinderProps {
	combos: ComboEntryView[]
	elementGroups: ElementGroupView[]
	gameName: string
}

const RATING_META: Record<ComboRating, { badgeClass: string, label: string, symbol: string }> = {
	bad: {
		badgeClass: 'border-border bg-muted text-muted-foreground',
		label: '不佳',
		symbol: '×',
	},
	good: {
		badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700',
		label: '不错',
		symbol: '○',
	},
	great: {
		badgeClass: 'border-highlight-soft bg-highlight-soft/30 text-highlight-strong',
		label: '杰作',
		symbol: '◎',
	},
	normal: {
		badgeClass: 'border-sky-500/25 bg-sky-500/10 text-sky-700',
		label: '普通',
		symbol: '△',
	},
}

const RATING_FILTERS: ('all' | ComboRating)[] = ['all', 'great', 'good', 'normal', 'bad']

export function ComboFinder({ combos, elementGroups, gameName }: ComboFinderProps) {
	const [query, setQuery] = useState('')
	const [rating, setRating] = useState<'all' | ComboRating>('all')
	const [selectedElementKey, setSelectedElementKey] = useState<null | string>(null)
	const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')

	const selectedElement = useMemo(() => {
		if (!selectedElementKey) {
			return null
		}
		for (const group of elementGroups) {
			const match = group.items.find(item => item.key === selectedElementKey)
			if (match) {
				return match
			}
		}
		return null
	}, [elementGroups, selectedElementKey])

	const filtered = useMemo(() => {
		const keyword = query.trim().toLowerCase()
		return combos.filter((combo) => {
			if (rating !== 'all' && combo.rating !== rating) {
				return false
			}
			if (selectedElementKey && !combo.items.some(item => item.key === selectedElementKey)) {
				return false
			}
			if (!keyword) {
				return true
			}
			const haystack = [
				combo.name,
				combo.bonus,
				...combo.items.flatMap(item => [item.label, item.id, item.typeLabel]),
			]
				.join(' ')
				.toLowerCase()
			return haystack.includes(keyword)
		})
	}, [combos, query, rating, selectedElementKey])

	return (
		<section className="space-y-6">
			{/* Minimal imi-style filter panel */}
			<div className="space-y-4 rounded-xl border border-border bg-popover p-4 shadow-halo">
				<div className="
					flex flex-col gap-3
					md:flex-row md:items-center md:justify-between
				"
				>
					<div className="
						flex w-full items-center gap-2 rounded-lg border border-border bg-background px-3 py-2
						transition-colors
						focus-within:border-highlight-soft
						md:max-w-xs
					"
					>
						<SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
						<input
							className="
								w-full bg-transparent text-sm text-foreground
								placeholder:text-muted-foreground
								focus:outline-none
							"
							aria-label={`搜索 ${gameName} 组合`}
							onChange={event => setQuery(event.target.value)}
							placeholder="搜索组合名、元素或效果..."
							type="search"
							value={query}
						/>
					</div>

					<div className="flex flex-wrap items-center gap-1.5">
						{RATING_FILTERS.map((option) => {
							const active = rating === option
							const label = option === 'all'
								? '全部'
								: `${RATING_META[option].symbol} ${RATING_META[option].label}`
							return (
								<button
									className={
										active
											? `
												shrink-0 cursor-pointer rounded-full border border-highlight-soft bg-highlight-soft/30 px-2.5 py-1 font-pixel text-[11px]
												whitespace-nowrap text-highlight-strong
											`
											: `
												shrink-0 cursor-pointer rounded-full border border-border bg-background px-2.5 py-1 font-pixel text-[11px]
												whitespace-nowrap text-muted-foreground transition-colors
												hover:border-highlight-soft hover:text-foreground
											`
									}
									key={option}
									onClick={() => setRating(option)}
									type="button"
								>
									{label}
								</button>
							)
						})}
					</div>
				</div>

				{elementGroups.length > 0 && (
					<div className="space-y-2.5 border-t border-border pt-3.5">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span className="text-xs text-muted-foreground">
								点选任意元素即可双向反查包含它的全部相性
							</span>
							{selectedElement && (
								<button
									className="
										cursor-pointer rounded-full border border-highlight-soft bg-highlight-soft/25 px-2.5 py-0.5 text-xs font-medium text-highlight-strong
										hover:bg-highlight-soft/40
									"
									onClick={() => setSelectedElementKey(null)}
									type="button"
								>
									反查中：
									{selectedElement.label}
									{' ×'}
								</button>
							)}
						</div>

						<div className="space-y-2">
							{elementGroups.map(group => (
								<div className="flex flex-wrap items-center gap-1.5" key={group.type}>
									<span className="mr-1 text-xs font-medium text-muted-foreground">
										{group.typeLabel}
									</span>
									{group.items.map((item) => {
										const active = selectedElementKey === item.key
										return (
											<button
												className={
													active
														? 'cursor-pointer rounded-md border border-highlight-soft bg-highlight-soft/30 px-2 py-0.5 text-xs font-medium text-highlight-strong'
														: `
															cursor-pointer rounded-md border border-border bg-muted/50 px-2 py-0.5 text-xs text-foreground transition-colors
															hover:border-highlight-soft hover:text-highlight-strong
														`
												}
												key={item.key}
												onClick={() => setSelectedElementKey(active ? null : item.key)}
												type="button"
											>
												{item.label}
											</button>
										)
									})}
								</div>
							))}
						</div>
					</div>
				)}
			</div>

			{/* Result count + View switch */}
			<div className="flex items-center justify-between gap-3">
				<p className="font-mono text-xs text-muted-foreground tabular-nums">
					{filtered.length}
					{' / '}
					{combos.length}
					{' '}
					条相性
				</p>

				<div className="inline-flex rounded-full border border-border bg-muted/60 p-0.5 text-xs">
					<button
						className={
							viewMode === 'cards'
								? 'cursor-pointer rounded-full bg-popover px-3 py-1 font-medium text-foreground shadow-xs'
								: `
									cursor-pointer rounded-full px-3 py-1 text-muted-foreground
									hover:text-foreground
								`
						}
						onClick={() => setViewMode('cards')}
						type="button"
					>
						卡片
					</button>
					<button
						className={
							viewMode === 'table'
								? 'cursor-pointer rounded-full bg-popover px-3 py-1 font-medium text-foreground shadow-xs'
								: `
									cursor-pointer rounded-full px-3 py-1 text-muted-foreground
									hover:text-foreground
								`
						}
						onClick={() => setViewMode('table')}
						type="button"
					>
						表格
					</button>
				</div>
			</div>

			{filtered.length === 0
				? (
						<div className="rounded-xl border border-border p-10 text-center text-sm text-muted-foreground">
							没有找到符合条件的相性组合。
						</div>
					)
				: viewMode === 'table'
					? (
							<div className="overflow-x-auto rounded-xl border border-border bg-popover">
								<table className="w-full border-collapse text-left text-sm">
									<thead>
										<tr className="border-b border-border bg-muted/50 text-xs font-medium text-muted-foreground">
											<th className="px-4 py-2.5">组合要素</th>
											<th className="px-4 py-2.5">评级</th>
											<th className="px-4 py-2.5">效果说明</th>
											<th className="px-4 py-2.5">验证</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{filtered.map((combo) => {
											const meta = RATING_META[combo.rating]
											return (
												<tr className="hover:bg-muted/35" key={combo.id}>
													<td className="px-4 py-3">
														<div className="flex flex-wrap items-center gap-1.5">
															{combo.items.map((item, index) => (
																<span
																	className="inline-flex items-center gap-1.5"
																	key={`${combo.id}-${item.key}`}
																>
																	{index > 0 && <span className="font-mono text-xs text-muted-foreground">+</span>}
																	<button
																		className={
																			selectedElementKey === item.key
																				? 'cursor-pointer rounded-md border border-highlight-soft bg-highlight-soft/30 px-2 py-0.5 text-xs font-medium text-highlight-strong'
																				: `
																					cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 text-xs text-foreground transition-colors
																					hover:border-highlight-soft hover:text-highlight-strong
																				`
																		}
																		onClick={() => setSelectedElementKey(selectedElementKey === item.key ? null : item.key)}
																		type="button"
																	>
																		{item.label}
																	</button>
																</span>
															))}
														</div>
													</td>
													<td className="px-4 py-3">
														<span className={`
															inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-pixel text-[11px] whitespace-nowrap
															${meta.badgeClass}
														`}
														>
															<span>{meta.symbol}</span>
															<span>{meta.label}</span>
														</span>
													</td>
													<td className="px-4 py-3 text-xs text-muted-foreground">
														{combo.bonus || '—'}
													</td>
													<td className="px-4 py-3 font-mono text-xs text-muted-foreground">
														{combo.verified ? '已实测' : '待验证'}
													</td>
												</tr>
											)
										})}
									</tbody>
								</table>
							</div>
						)
					: (
							<div className="
								grid gap-3.5
								sm:grid-cols-2
							"
							>
								{filtered.map((combo) => {
									const meta = RATING_META[combo.rating]
									return (
										<article
											className="flex flex-col rounded-xl border highlight-surface-hover border-border bg-popover p-4"
											key={combo.id}
										>
											<div className="flex items-start justify-between gap-2">
												<div className="space-y-2">
													{combo.name && (
														<p className="text-xs font-medium text-muted-foreground">{combo.name}</p>
													)}
													<div className="flex flex-wrap items-center gap-1.5">
														{combo.items.map((item, index) => (
															<span
																className="inline-flex items-center gap-1.5"
																key={`${combo.id}-${item.key}`}
															>
																{index > 0 && <span className="font-mono text-xs text-muted-foreground">+</span>}
																<button
																	className={
																		selectedElementKey === item.key
																			? 'cursor-pointer rounded-md border border-highlight-soft bg-highlight-soft/30 px-2 py-0.5 text-sm font-medium text-highlight-strong'
																			: `
																				cursor-pointer rounded-md border border-border bg-muted/45 px-2 py-0.5 text-sm font-medium text-foreground
																				transition-colors
																				hover:border-highlight-soft hover:text-highlight-strong
																			`
																	}
																	onClick={() => setSelectedElementKey(selectedElementKey === item.key ? null : item.key)}
																	title={`点击反查包含「${item.label}」的组合`}
																	type="button"
																>
																	{item.label}
																</button>
															</span>
														))}
													</div>
												</div>

												<span className={`
													inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-pixel text-[11px]
													whitespace-nowrap
													${meta.badgeClass}
												`}
												>
													<span>{meta.symbol}</span>
													<span>{meta.label}</span>
												</span>
											</div>

											{combo.bonus && (
												<p className="mt-3 flex-1 text-sm/6 text-muted-foreground">{combo.bonus}</p>
											)}

											<div className="mt-3.5 flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
												<span className="inline-flex items-center gap-1">
													{combo.verified && <CheckIcon className="size-3.5 text-emerald-600" />}
													{combo.verified ? '已实测验证' : '待实测验证'}
												</span>
												{combo.source && <span className="truncate text-[11px]">{combo.source}</span>}
											</div>
										</article>
									)
								})}
							</div>
						)}
		</section>
	)
}
