import type { AccentColor, ComboRating } from '@kairopedia/schema'

import { useMemo, useState, useSyncExternalStore } from 'react'

import { CheckIcon, SearchIcon } from '@/components/pixel-icons'
import { ACCENT_THEME } from '@/lib/i18n'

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
	accent?: AccentColor
	combos: ComboEntryView[]
	elementGroups: ElementGroupView[]
	gameName: string
}

const RATING_META: Record<ComboRating, { badgeClass: string, label: string, symbol: string }> = {
	bad: {
		badgeClass: 'border-border bg-surface text-muted-foreground',
		label: '不佳',
		symbol: '×',
	},
	good: {
		badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
		label: '不错',
		symbol: '○',
	},
	great: {
		badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
		label: '杰作',
		symbol: '◎',
	},
	normal: {
		badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
		label: '普通',
		symbol: '△',
	},
}

const RATING_FILTERS: ('all' | ComboRating)[] = ['all', 'great', 'good', 'normal', 'bad']

function subscribeElementParam(onStoreChange: () => void) {
	window.addEventListener('popstate', onStoreChange)
	return () => window.removeEventListener('popstate', onStoreChange)
}

function getElementParamSnapshot(): null | string {
	return new URLSearchParams(window.location.search).get('element')
}

function getServerElementParamSnapshot(): null {
	return null
}

export function ComboFinder({ accent = 'amber', combos, elementGroups, gameName }: ComboFinderProps) {
	const [query, setQuery] = useState('')
	const [rating, setRating] = useState<'all' | ComboRating>('all')
	const urlElementKey = useSyncExternalStore(
		subscribeElementParam,
		getElementParamSnapshot,
		getServerElementParamSnapshot,
	)
	const [overrideElementKey, setOverrideElementKey] = useState<null | string | undefined>(undefined)
	const selectedElementKey = overrideElementKey === undefined ? urlElementKey : overrideElementKey
	const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')

	const theme = ACCENT_THEME[accent]

	function selectElement(nextKey: null | string) {
		setOverrideElementKey(nextKey)
		const url = new URL(window.location.href)
		if (nextKey) {
			url.searchParams.set('element', nextKey)
		}
		else {
			url.searchParams.delete('element')
		}
		window.history.replaceState(null, '', url)
	}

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
		<section className="space-y-5">
			{/* Field-guide filter panel */}
			<div className="space-y-4 rounded-xl border border-border bg-popover p-4 field-card">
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
							placeholder="筛要素、组合或效果..."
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
												shrink-0 cursor-pointer rounded-md border px-2.5 py-1 font-pixel text-xs leading-none whitespace-nowrap
												${theme.badge}
											`
											: `
												shrink-0 cursor-pointer rounded-md border border-border bg-background px-2.5 py-1 font-pixel text-xs
												leading-none whitespace-nowrap text-muted-foreground transition-colors
												hover:text-foreground
												${theme.chipHover}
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
							<span className="font-pixel text-xs text-foreground">
								按元素反查
							</span>
							{selectedElement && (
								<button
									className={`
										cursor-pointer rounded-md border px-2.5 py-0.5 font-pixel text-xs leading-none
										${theme.badge}
									`}
									onClick={() => selectElement(null)}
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
									<span className="mr-1 font-pixel text-xs text-muted-foreground">
										{group.typeLabel}
									</span>
									{group.items.map((item) => {
										const active = selectedElementKey === item.key
										return (
											<button
												className={
													active
														? `
															cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors
															${theme.chipActive}
														`
														: `
															cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1 text-xs text-foreground transition-colors
															${theme.chipHover}
														`
												}
												key={item.key}
												onClick={() => selectElement(active ? null : item.key)}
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
				<p className="font-pixel-en text-xs text-muted-foreground">
					{filtered.length}
					{' / '}
					{combos.length}
					<span className="ml-1 font-pixel">条相性</span>
				</p>

				<div className="inline-flex rounded-lg border border-border bg-popover p-0.5 shadow-halo">
					<button
						className={
							viewMode === 'cards'
								? 'cursor-pointer rounded-md bg-foreground px-2.5 py-1 font-pixel text-xs leading-none text-popover'
								: `
									cursor-pointer rounded-md px-2.5 py-1 font-pixel text-xs leading-none text-muted-foreground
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
								? 'cursor-pointer rounded-md bg-foreground px-2.5 py-1 font-pixel text-xs leading-none text-popover'
								: `
									cursor-pointer rounded-md px-2.5 py-1 font-pixel text-xs leading-none text-muted-foreground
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
						<div className="rounded-xl border border-border bg-popover p-10 text-center text-sm text-muted-foreground field-card">
							没有找到符合条件的相性组合。
						</div>
					)
				: viewMode === 'table'
					? (
							<div className="overflow-x-auto rounded-xl border border-border bg-popover field-card">
								<table className="w-full border-collapse text-left text-sm">
									<thead>
										<tr className="border-b border-border bg-surface/75 font-pixel text-xs text-muted-foreground">
											<th className="px-4 py-2.5">组合要素</th>
											<th className="px-4 py-2.5">评级</th>
											<th className="px-4 py-2.5">效果说明</th>
											<th className="px-4 py-2.5">状态</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{filtered.map((combo) => {
											const meta = RATING_META[combo.rating]
											return (
												<tr className="hover:bg-background/70" key={combo.id}>
													<td className="px-4 py-3">
														<div className="flex flex-wrap items-center gap-1.5">
															{combo.items.map((item, index) => (
																<span
																	className="inline-flex items-center gap-1.5"
																	key={`${combo.id}-${item.key}`}
																>
																	{index > 0 && <span className="font-pixel-en text-[11px] text-muted-foreground">+</span>}
																	<button
																		className={
																			selectedElementKey === item.key
																				? `
																					cursor-pointer rounded-md border px-2 py-0.5 text-xs font-medium
																					${theme.chipSoft}
																				`
																				: `
																					cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 text-xs text-foreground transition-colors
																					${theme.chipHover}
																				`
																		}
																		onClick={() => selectElement(selectedElementKey === item.key ? null : item.key)}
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
															inline-flex items-center gap-1 rounded-md border px-2 py-1 font-pixel text-xs leading-none
															whitespace-nowrap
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
													<td className="px-4 py-3 font-pixel text-xs text-muted-foreground">
														{combo.verified ? '✓ 已实测' : '○ 待核对'}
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
											className="flex flex-col rounded-xl border field-card-hover border-border bg-popover p-4"
											key={combo.id}
										>
											<div className="flex items-start justify-between gap-2">
												<div className="space-y-2">
													{combo.name && (
														<h2 className="text-sm font-semibold text-foreground">{combo.name}</h2>
													)}
													<div className="flex flex-wrap items-center gap-1.5">
														{combo.items.map((item, index) => (
															<span
																className="inline-flex items-center gap-1.5"
																key={`${combo.id}-${item.key}`}
															>
																{index > 0 && <span className="font-pixel-en text-[11px] text-muted-foreground">+</span>}
																<button
																	className={
																		selectedElementKey === item.key
																			? `
																				cursor-pointer rounded-md border px-2 py-0.5 text-xs font-medium
																				${theme.chipSoft}
																			`
																			: `
																				cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 text-xs text-foreground transition-colors
																				${theme.chipHover}
																			`
																	}
																	onClick={() => selectElement(selectedElementKey === item.key ? null : item.key)}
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
													inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 font-pixel text-xs
													leading-none whitespace-nowrap
													${meta.badgeClass}
												`}
												>
													<span>{meta.symbol}</span>
													<span>{meta.label}</span>
												</span>
											</div>

											{combo.bonus && (
												<p className="mt-3 flex-1 text-xs/5 text-muted-foreground">{combo.bonus}</p>
											)}

											<div className="
												mt-3.5 flex items-center justify-between gap-2 border-t border-border pt-2.5 font-pixel text-xs
												text-muted-foreground
											"
											>
												<span className={`
													inline-flex items-center gap-1
													${combo.verified ? 'text-emerald-700' : ''}
												`}
												>
													{combo.verified && <CheckIcon className="size-3.5 text-emerald-600" />}
													{combo.verified ? '已实测' : '○ 待核对'}
												</span>
												<span className="text-muted-foreground/80">
													{combo.items.length}
													{' 要素'}
												</span>
											</div>
										</article>
									)
								})}
							</div>
						)}
		</section>
	)
}
