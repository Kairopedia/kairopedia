import type { AccentColor, Platform } from '@kairopedia/schema'

import { useMemo, useState } from 'react'

import { ArrowUpRightIcon, GameIcon, SearchIcon } from '@/components/pixel-icons'
import { ACCENT_THEME, formatTag, PLATFORM_LABELS } from '@/lib/i18n'

export interface ExplorerGameItem {
	accent: AccentColor
	catalogItemCount: number
	catalogSummary: string
	comboCount: number
	comboTitle?: string
	hasCombos: boolean
	iconUrl?: string
	id: string
	isNew: boolean
	jaName?: string
	name: string
	namesSearch: string
	platforms: Platform[]
	releaseMonth: string
	releaseYear: string
	sortKey: string
	tags: string[]
}

interface GameExplorerProps {
	games: ExplorerGameItem[]
	yearRange: string
}

export function GameExplorer({ games, yearRange }: GameExplorerProps) {
	const [order, setOrder] = useState<'asc' | 'desc'>('desc')
	const [view, setView] = useState<'grid' | 'timeline'>('timeline')
	const [showFilters, setShowFilters] = useState(false)
	const [query, setQuery] = useState('')
	const [selectedPlatform, setSelectedPlatform] = useState<'all' | Platform>('all')
	const [selectedTag, setSelectedTag] = useState<string>('all')

	const availablePlatforms = useMemo(() => {
		const set = new Set<Platform>()
		for (const game of games) {
			for (const platform of game.platforms) {
				set.add(platform)
			}
		}
		return [...set]
	}, [games])

	const availableTags = useMemo(() => {
		const set = new Set<string>()
		for (const game of games) {
			for (const tag of game.tags) {
				set.add(tag)
			}
		}
		return [...set]
	}, [games])

	const activeFilterCount = (query.trim() ? 1 : 0)
		+ (selectedPlatform !== 'all' ? 1 : 0)
		+ (selectedTag !== 'all' ? 1 : 0)

	const filteredGames = useMemo(() => {
		const keyword = query.trim().toLowerCase()
		return games
			.filter((game) => {
				if (selectedPlatform !== 'all' && !game.platforms.includes(selectedPlatform)) {
					return false
				}
				if (selectedTag !== 'all' && !game.tags.includes(selectedTag)) {
					return false
				}
				if (!keyword) {
					return true
				}
				return (
					game.namesSearch.toLowerCase().includes(keyword)
					|| game.tags.some(tag => formatTag(tag).toLowerCase().includes(keyword))
				)
			})
			.toSorted((a, b) => {
				const cmp = a.sortKey.localeCompare(b.sortKey)
				return order === 'desc' ? -cmp : cmp
			})
	}, [games, order, query, selectedPlatform, selectedTag])

	function clearFilters() {
		setQuery('')
		setSelectedPlatform('all')
		setSelectedTag('all')
	}

	return (
		<section className="space-y-4">
			<div className="flex flex-wrap items-end justify-between gap-3">
				<div>
					<p className="font-pixel-en text-[11px] text-highlight-strong">
						ALL GAMES
						{yearRange ? ` · ${yearRange}` : ''}
					</p>
					<h2 className="mt-0.5 font-pixel text-lg/snug text-foreground">
						全部作品
					</h2>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					{/* Collapsible filter toggle keeps landing view crisp & calm */}
					<button
						className={
							showFilters || activeFilterCount > 0
								? `
									cursor-pointer rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-pixel text-xs leading-none
									text-amber-800 shadow-halo transition-colors
								`
								: `
									cursor-pointer rounded-lg border border-border bg-popover px-2.5 py-1.5 font-pixel text-xs leading-none
									text-muted-foreground shadow-halo transition-colors
									hover:border-highlight-soft hover:text-foreground
								`
						}
						aria-expanded={showFilters}
						onClick={() => setShowFilters(prev => !prev)}
						type="button"
					>
						筛选
						{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
					</button>

					{/* View switch */}
					<div className="inline-flex rounded-lg border border-border bg-popover p-0.5 shadow-halo">
						<button
							className={
								view === 'timeline'
									? 'cursor-pointer rounded-md bg-foreground px-2 py-1 font-pixel text-xs leading-none text-popover'
									: `
										cursor-pointer rounded-md px-2 py-1 font-pixel text-xs leading-none text-muted-foreground transition-colors
										hover:text-foreground
									`
							}
							onClick={() => setView('timeline')}
							type="button"
						>
							时间线
						</button>
						<button
							className={
								view === 'grid'
									? 'cursor-pointer rounded-md bg-foreground px-2 py-1 font-pixel text-xs leading-none text-popover'
									: `
										cursor-pointer rounded-md px-2 py-1 font-pixel text-xs leading-none text-muted-foreground transition-colors
										hover:text-foreground
									`
							}
							onClick={() => setView('grid')}
							type="button"
						>
							卡片
						</button>
					</div>

					{/* Chronological order switch */}
					<div className="inline-flex rounded-lg border border-border bg-popover p-0.5 shadow-halo">
						<button
							className={
								order === 'desc'
									? 'cursor-pointer rounded-md bg-foreground px-2 py-1 font-pixel text-xs leading-none text-popover'
									: `
										cursor-pointer rounded-md px-2 py-1 font-pixel text-xs leading-none text-muted-foreground transition-colors
										hover:text-foreground
									`
							}
							onClick={() => setOrder('desc')}
							type="button"
						>
							最新 ↓
						</button>
						<button
							className={
								order === 'asc'
									? 'cursor-pointer rounded-md bg-foreground px-2 py-1 font-pixel text-xs leading-none text-popover'
									: `
										cursor-pointer rounded-md px-2 py-1 font-pixel text-xs leading-none text-muted-foreground transition-colors
										hover:text-foreground
									`
							}
							onClick={() => setOrder('asc')}
							type="button"
						>
							编年 ↑
						</button>
					</div>
				</div>
			</div>

			{/* Collapsible compact filter panel */}
			{showFilters && (
				<div className="space-y-3 rounded-xl border border-border bg-popover p-3.5 field-card">
					<div className="flex flex-wrap items-center justify-between gap-2.5">
						<div className="
							flex w-full items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5
							transition-colors
							focus-within:border-highlight-soft
							sm:max-w-xs
						"
						>
							<SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
							<input
								className="
									w-full bg-transparent text-xs text-foreground
									placeholder:text-muted-foreground
									focus:outline-none
								"
								aria-label="按名称或标签筛选作品"
								onChange={event => setQuery(event.target.value)}
								placeholder="按中 / 日 / 英名称筛选..."
								type="search"
								value={query}
							/>
						</div>

						<div className="flex items-center gap-2.5">
							<span className="font-pixel-en text-[11px] text-muted-foreground">
								{filteredGames.length}
								{' / '}
								{games.length}
							</span>
							{activeFilterCount > 0 && (
								<button
									className="
										cursor-pointer font-pixel text-xs text-highlight-strong
										hover:underline
									"
									onClick={clearFilters}
									type="button"
								>
									清空
								</button>
							)}
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-1.5">
						<span className="mr-1 font-pixel text-xs text-muted-foreground">平台</span>
						<button
							className={
								selectedPlatform === 'all'
									? `
										cursor-pointer rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-pixel text-xs leading-none
										text-amber-800
									`
									: `
										cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 font-pixel text-xs leading-none
										text-muted-foreground transition-colors
										hover:border-highlight-soft hover:text-foreground
									`
							}
							onClick={() => setSelectedPlatform('all')}
							type="button"
						>
							全部
						</button>
						{availablePlatforms.map(platform => (
							<button
								className={
									selectedPlatform === platform
										? `
											cursor-pointer rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-pixel-en text-[11px] leading-none
											text-amber-800
										`
										: `
											cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 font-pixel-en text-[11px] leading-none
											text-muted-foreground transition-colors
											hover:border-highlight-soft hover:text-foreground
										`
								}
								key={platform}
								onClick={() => setSelectedPlatform(platform)}
								type="button"
							>
								{PLATFORM_LABELS[platform]}
							</button>
						))}
					</div>

					{availableTags.length > 0 && (
						<div className="flex flex-wrap items-center gap-1.5">
							<span className="mr-1 font-pixel text-xs text-muted-foreground">标签</span>
							<button
								className={
									selectedTag === 'all'
										? `
											cursor-pointer rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-pixel text-xs leading-none
											text-amber-800
										`
										: `
											cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 font-pixel text-xs leading-none
											text-muted-foreground transition-colors
											hover:border-highlight-soft hover:text-foreground
										`
								}
								onClick={() => setSelectedTag('all')}
								type="button"
							>
								全部
							</button>
							{availableTags.map(tag => (
								<button
									className={
										selectedTag === tag
											? 'cursor-pointer rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800'
											: `
												cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground transition-colors
												hover:border-highlight-soft hover:text-foreground
											`
									}
									key={tag}
									onClick={() => setSelectedTag(tag)}
									type="button"
								>
									{formatTag(tag)}
								</button>
							))}
						</div>
					)}
				</div>
			)}

			{filteredGames.length === 0
				? (
						<div className="rounded-xl border border-border bg-popover p-10 text-center text-sm text-muted-foreground field-card">
							没有符合条件的作品。
						</div>
					)
				: view === 'timeline'
					? (
							<ol className="
								relative space-y-3.5 pl-5
								before:absolute before:inset-y-4 before:left-[7px] before:w-0.5 before:bg-border before:content-['']
							"
							>
								{filteredGames.map((game) => {
									const theme = ACCENT_THEME[game.accent]

									return (
										<li className="relative" key={game.id}>
											<span
												className={`
													absolute top-5 left-[-18px] size-3 rounded-full border-2 border-background
													${theme.dot}
												`}
												aria-hidden="true"
											/>

											<article className="group rounded-xl border field-card-hover border-border bg-popover p-4">
												<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
													<span className="font-pixel-en text-lg leading-none text-foreground">
														{game.releaseYear}
													</span>

													<div className="flex items-center gap-1.5">
														{game.isNew && (
															<span className="rounded-sm border border-sky-200 bg-sky-50 px-1.5 py-0.5 font-pixel-en text-[11px] leading-none text-sky-800">
																NEW
															</span>
														)}
														<span className="font-pixel-en text-[11px] leading-none text-muted-foreground">
															{game.releaseMonth}
														</span>
													</div>
												</div>

												<div className="flex items-center gap-3.5">
													<a className="shrink-0" href={`/games/${game.id}`}>
														<GameIcon
															className="
																size-12 transition-transform duration-150
																group-hover:scale-[1.03]
															"
															alt={game.name}
															src={game.iconUrl}
														/>
													</a>

													<div className="min-w-0 flex-1 space-y-1.5">
														<div className="flex flex-wrap items-center justify-between gap-2">
															<div className="min-w-0 truncate">
																<a
																	className="
																		text-[15px] font-semibold text-foreground no-underline transition-colors
																		group-hover:text-highlight-strong
																		hover:no-underline
																	"
																	href={`/games/${game.id}`}
																>
																	{game.name}
																</a>
																{game.jaName && (
																	<span className="ml-2 text-xs text-muted-foreground">
																		{game.jaName}
																	</span>
																)}
															</div>

															{game.hasCombos
																? (
																		<a
																			className={`
																				shrink-0 rounded-md border px-2 py-0.5 font-pixel text-xs leading-none no-underline transition-colors
																				hover:no-underline
																				${theme.badge}
																			`}
																			href={`/games/${game.id}/combos`}
																		>
																			◎
																			{' '}
																			{game.comboTitle ?? '相性'}
																			{' '}
																			{game.comboCount}
																		</a>
																	)
																: (
																		<a
																			className="
																				shrink-0 rounded-md border border-border bg-surface px-2 py-0.5 font-pixel text-xs leading-none
																				text-muted-foreground no-underline transition-colors
																				hover:border-highlight-soft hover:text-highlight-strong hover:no-underline
																			"
																			href={`/games/${game.id}`}
																		>
																			{game.catalogItemCount}
																			{' 词条'}
																		</a>
																	)}
														</div>

														<div className="flex flex-wrap items-center justify-between gap-2">
															<div className="flex flex-wrap items-center gap-1.5">
																{game.platforms.map(platform => (
																	<span
																		className="rounded-sm bg-surface px-1.5 py-0.5 font-pixel-en text-[11px] leading-none text-muted-foreground"
																		key={platform}
																	>
																		{PLATFORM_LABELS[platform]}
																	</span>
																))}
															</div>

															{game.catalogSummary && (
																<span className="text-[11px] text-muted-foreground">
																	{game.catalogSummary}
																</span>
															)}
														</div>
													</div>
												</div>
											</article>
										</li>
									)
								})}
							</ol>
						)
					: (
							<ul className="
								grid gap-3.5
								sm:grid-cols-2
							"
							>
								{filteredGames.map((game) => {
									const theme = ACCENT_THEME[game.accent]

									return (
										<li className="min-w-0" key={game.id}>
											<article className="group flex h-full flex-col rounded-xl border field-card-hover border-border bg-popover p-4">
												<div className="flex items-start justify-between gap-3">
													<a className="shrink-0" href={`/games/${game.id}`}>
														<GameIcon
															className="
																size-13 transition-transform duration-150
																group-hover:scale-[1.03]
															"
															alt={game.name}
															src={game.iconUrl}
														/>
													</a>

													<div className="flex flex-col items-end gap-1.5">
														<div className="flex items-center gap-1.5">
															{game.isNew && (
																<span className="rounded-sm border border-sky-200 bg-sky-50 px-1.5 py-0.5 font-pixel-en text-[11px] leading-none text-sky-800">
																	NEW
																</span>
															)}
															<span className={`
																rounded-sm border px-1.5 py-0.5 font-pixel-en text-[11px] leading-none
																${theme.badge}
															`}
															>
																{game.releaseYear}
															</span>
														</div>
														<span className="font-pixel-en text-[11px] leading-none text-muted-foreground">
															{game.releaseMonth}
														</span>
													</div>
												</div>

												<div className="mt-3 min-w-0 flex-1 space-y-0.5">
													<h3 className="truncate text-[15px] font-semibold text-foreground">
														<a
															className="
																text-foreground no-underline transition-colors
																group-hover:text-highlight-strong
																hover:no-underline
															"
															href={`/games/${game.id}`}
														>
															{game.name}
														</a>
													</h3>
													{game.jaName && (
														<p className="truncate text-xs text-muted-foreground">{game.jaName}</p>
													)}
												</div>

												<div className="mt-3 flex flex-wrap items-center gap-1">
													{game.platforms.map(platform => (
														<span
															className="rounded-sm bg-surface px-1.5 py-0.5 font-pixel-en text-[11px] leading-none text-muted-foreground"
															key={platform}
														>
															{PLATFORM_LABELS[platform]}
														</span>
													))}
												</div>

												<div className="mt-3.5 flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
													<span className="inline-flex items-center gap-1.5 text-muted-foreground">
														<span className={`
															size-1.5 shrink-0 rounded-full
															${theme.dot}
														`}
														/>
														<span className="font-pixel text-xs">
															词条
															{' '}
															{game.catalogItemCount}
														</span>
													</span>

													<div className="flex items-center gap-2">
														{game.hasCombos && (
															<a
																className={`
																	rounded-md border px-2 py-0.5 font-pixel text-xs leading-none no-underline transition-colors
																	hover:no-underline
																	${theme.badge}
																`}
																href={`/games/${game.id}/combos`}
															>
																◎
																{' '}
																{game.comboTitle ?? '相性'}
																{' '}
																{game.comboCount}
															</a>
														)}
														<a
															className="
																inline-flex items-center text-muted-foreground no-underline transition-colors
																hover:text-highlight-strong hover:no-underline
															"
															aria-label={`查看 ${game.name}`}
															href={`/games/${game.id}`}
														>
															<ArrowUpRightIcon className="size-3.5" />
														</a>
													</div>
												</div>
											</article>
										</li>
									)
								})}
							</ul>
						)}
		</section>
	)
}
