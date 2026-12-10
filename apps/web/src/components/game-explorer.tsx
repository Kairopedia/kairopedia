import type { AccentColor, Platform } from '@kairopedia/schema'

import {
	Badge,
	Button,
	Card,
	CardContent,
	CardFooter,
	Empty,
	EmptyAction,
	EmptyDescription,
	EmptyTitle,
	GameIcon,
	Input,
	InputAddon,
	InputGroup,
	Pagination,
	PaginationContent,
	PaginationItem,
	PixelArrowUpRightIcon,
	PixelChevronLeftIcon,
	PixelChevronRightIcon,
	PixelSearchIcon,
	PixelSlidersIcon,
	PlatformIcon,
	Separator,
	Tabs,
	TabsList,
	TabsTab,
	Timeline,
	TimelineContent,
	TimelineDot,
	TimelineItem,
} from '@kairopedia/ui'
import { useMemo, useState } from 'react'

import { formatTag, PLATFORM_LABELS } from '@/lib/i18n'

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

const PAGE_SIZE = 16

const PLATFORM_ORDER: Platform[] = [
	'ios',
	'android',
	'switch',
	'switch2',
	'steam',
	'ps4',
	'xbox',
	'pc',
	'mobile-jp',
	'web',
]

export function GameExplorer({ games, yearRange }: GameExplorerProps) {
	const [order, setOrder] = useState<'asc' | 'desc'>('desc')
	const [view, setView] = useState<'grid' | 'timeline'>('timeline')
	const [showFilters, setShowFilters] = useState(false)
	const [query, setQuery] = useState('')
	const [selectedPlatform, setSelectedPlatform] = useState<'all' | Platform>('all')
	const [selectedTag, setSelectedTag] = useState<string>('all')
	const [selectedYear, setSelectedYear] = useState<string>('all')
	const [page, setPage] = useState(1)
	const [showAll, setShowAll] = useState(false)

	const availablePlatforms = useMemo(() => {
		const set = new Set<Platform>()
		for (const game of games) {
			for (const platform of game.platforms) {
				set.add(platform)
			}
		}
		return PLATFORM_ORDER.filter(platform => set.has(platform))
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

	const availableYears = useMemo(() => {
		const set = new Set<string>()
		for (const game of games) {
			set.add(game.releaseYear)
		}
		return [...set].toSorted((a, b) => {
			if (a === '即将发售')
				return -1
			if (b === '即将发售')
				return 1
			return b.localeCompare(a)
		})
	}, [games])

	const activeFilterCount = (query.trim() ? 1 : 0)
		+ (selectedPlatform !== 'all' ? 1 : 0)
		+ (selectedTag !== 'all' ? 1 : 0)
		+ (selectedYear !== 'all' ? 1 : 0)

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
				if (selectedYear !== 'all' && game.releaseYear !== selectedYear) {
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
				if (cmp !== 0) {
					return order === 'desc' ? -cmp : cmp
				}
				return a.name.localeCompare(b.name, 'zh-Hans-CN')
			})
	}, [games, order, query, selectedPlatform, selectedTag, selectedYear])

	const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE))
	const safePage = Math.min(page, totalPages)

	const visibleGames = useMemo(() => {
		if (showAll || filteredGames.length <= PAGE_SIZE) {
			return filteredGames
		}
		const start = (safePage - 1) * PAGE_SIZE
		return filteredGames.slice(start, start + PAGE_SIZE)
	}, [filteredGames, safePage, showAll])

	const yearGroups = useMemo(() => {
		const groups: { games: ExplorerGameItem[], year: string }[] = []
		for (const game of visibleGames) {
			const last = groups.at(-1)
			if (last && last.year === game.releaseYear) {
				last.games.push(game)
			}
			else {
				groups.push({ games: [game], year: game.releaseYear })
			}
		}
		return groups
	}, [visibleGames])

	function updateQuery(next: string) {
		setQuery(next)
		setPage(1)
	}

	function updatePlatform(next: 'all' | Platform) {
		setSelectedPlatform(next)
		setPage(1)
	}

	function updateTag(next: string) {
		setSelectedTag(next)
		setPage(1)
	}

	function updateYear(next: string) {
		setSelectedYear(next)
		setPage(1)
	}

	function clearFilters() {
		setQuery('')
		setSelectedPlatform('all')
		setSelectedTag('all')
		setSelectedYear('all')
		setPage(1)
	}

	function goToPage(nextPage: number) {
		setPage(nextPage)
		const el = document.getElementById('all-games')
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'start' })
		}
	}

	return (
		<section className="scroll-mt-20 space-y-4" id="all-games">
			<div className="flex flex-wrap items-end justify-between gap-3">
				<div>
					<p className="font-pixel-en text-[11px] text-kairo-amber-deep">
						ALL GAMES
						{yearRange ? ` · ${yearRange}` : ''}
					</p>
					<div className="mt-0.5 flex items-baseline gap-2">
						<h2 className="font-pixel text-lg/snug text-kairo-ink">
							全部作品
						</h2>
						<span className="font-pixel-en text-xs text-kairo-ink-muted">
							{filteredGames.length === games.length
								? games.length
								: `${filteredGames.length} / ${games.length}`}
						</span>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Button
						aria-expanded={showFilters}
						onClick={() => setShowFilters(prev => !prev)}
						size="sm"
						variant={showFilters || activeFilterCount > 0 ? 'primary' : 'outline'}
					>
						<PixelSlidersIcon className="size-3.5" />
						<span>
							筛选
							{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
						</span>
					</Button>

					<Tabs
						className="gap-0"
						onValueChange={value => setView(value as 'grid' | 'timeline')}
						value={view}
					>
						<TabsList variant="segmented">
							<TabsTab className="px-2.5 py-1" value="timeline" variant="segmented">
								时间线
							</TabsTab>
							<TabsTab className="px-2.5 py-1" value="grid" variant="segmented">
								卡片
							</TabsTab>
						</TabsList>
					</Tabs>

					<Tabs
						onValueChange={(value) => {
							setOrder(value as 'asc' | 'desc')
							setPage(1)
						}}
						className="gap-0"
						value={order}
					>
						<TabsList variant="segmented">
							<TabsTab className="px-2.5 py-1" value="desc" variant="segmented">
								最新 ↓
							</TabsTab>
							<TabsTab className="px-2.5 py-1" value="asc" variant="segmented">
								编年 ↑
							</TabsTab>
						</TabsList>
					</Tabs>
				</div>
			</div>

			{showFilters && (
				<Card>
					<CardContent className="space-y-3">
						<div className="flex flex-wrap items-center justify-between gap-2.5">
							<InputGroup className="
								h-8 w-full
								sm:max-w-xs
							"
							>
								<InputAddon>
									<PixelSearchIcon className="size-3.5" />
								</InputAddon>
								<Input
									aria-label="按名称或标签筛选作品"
									className="pl-0 text-xs"
									onChange={event => updateQuery(event.target.value)}
									placeholder="按中 / 日 / 英名称筛选..."
									type="search"
									value={query}
								/>
							</InputGroup>

							<div className="flex items-center gap-2.5">
								<span className="font-pixel-en text-[11px] text-kairo-ink-muted">
									{filteredGames.length}
									{' / '}
									{games.length}
								</span>
								{activeFilterCount > 0 && (
									<Button onClick={clearFilters} size="xs" variant="link">
										清空
									</Button>
								)}
							</div>
						</div>

						<Separator dashed />

						<div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
							<span className="mr-1 font-pixel text-xs text-kairo-ink-muted">年份</span>
							<Button
								onClick={() => updateYear('all')}
								size="xs"
								variant={selectedYear === 'all' ? 'primary' : 'outline'}
							>
								全部
							</Button>
							{availableYears.map(year => (
								<Button
									className={year === '即将发售' ? 'font-pixel text-xs' : 'font-pixel-en text-[11px]'}
									key={year}
									onClick={() => updateYear(year)}
									size="xs"
									variant={selectedYear === year ? 'primary' : 'outline'}
								>
									{year}
								</Button>
							))}
						</div>

						<div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
							<span className="mr-1 font-pixel text-xs text-kairo-ink-muted">平台</span>
							<Button
								onClick={() => updatePlatform('all')}
								size="xs"
								variant={selectedPlatform === 'all' ? 'primary' : 'outline'}
							>
								全部
							</Button>
							{availablePlatforms.map(platform => (
								<Button
									className={platform === 'mobile-jp' ? 'font-pixel text-[11px]' : 'font-pixel-en text-[11px]'}
									key={platform}
									onClick={() => updatePlatform(platform)}
									size="xs"
									variant={selectedPlatform === platform ? 'primary' : 'outline'}
								>
									<PlatformIcon
										className="size-3 shrink-0"
										platform={platform}
										tone={selectedPlatform === platform ? 'current' : 'brand'}
									/>
									<span>{PLATFORM_LABELS[platform]}</span>
								</Button>
							))}
						</div>

						{availableTags.length > 0 && (
							<div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
								<span className="mr-1 font-pixel text-xs text-kairo-ink-muted">题材</span>
								<Button
									onClick={() => updateTag('all')}
									size="xs"
									variant={selectedTag === 'all' ? 'primary' : 'outline'}
								>
									全部
								</Button>
								{availableTags.map(tag => (
									<Button
										key={tag}
										onClick={() => updateTag(tag)}
										size="xs"
										variant={selectedTag === tag ? 'primary' : 'outline'}
									>
										{formatTag(tag)}
									</Button>
								))}
							</div>
						)}
					</CardContent>
				</Card>
			)}

			{filteredGames.length === 0
				? (
						<Empty>
							<EmptyTitle>没有符合条件的作品</EmptyTitle>
							<EmptyDescription>尝试清空关键词或切换其他年份、平台与题材标签。</EmptyDescription>
							{activeFilterCount > 0 && (
								<EmptyAction>
									<Button onClick={clearFilters} size="sm" variant="primary">
										清空筛选
									</Button>
								</EmptyAction>
							)}
						</Empty>
					)
				: view === 'timeline'
					? (
							<Timeline className="space-y-5">
								{yearGroups.map(group => (
									<TimelineItem className="space-y-2.5" key={group.year}>
										<TimelineDot
											className="top-1.5"
											tone={group.games[0]?.accent ?? 'amber'}
										/>

										<div className="flex items-baseline justify-between gap-2">
											<span className={group.year === '即将发售'
												? 'font-pixel text-sm text-kairo-amber-deep'
												: 'font-pixel-en text-base leading-none text-kairo-ink'}
											>
												{group.year}
											</span>
											<span className="font-pixel-en text-[11px] text-kairo-ink-muted">
												{group.games.length}
												{' '}
												<span className="font-pixel">款</span>
											</span>
										</div>

										<div className="space-y-2.5">
											{group.games.map(game => (
												<TimelineContent className="group p-3.5" key={game.id}>
													<div className="flex items-center gap-3.5">
														<a className="shrink-0" href={`/games/${game.id}`}>
															<GameIcon
																alt={game.name}
																className="size-12"
																src={game.iconUrl}
															/>
														</a>

														<div className="min-w-0 flex-1 space-y-1.5">
															<div className="flex items-center justify-between gap-2">
																<div className="flex min-w-0 flex-1 items-baseline gap-2">
																	<a
																		className="
																			shrink-0 text-[15px] font-semibold text-kairo-ink no-underline transition-colors
																			group-hover:text-kairo-amber-deep
																			hover:no-underline
																		"
																		href={`/games/${game.id}`}
																	>
																		{game.name}
																	</a>
																	{game.jaName && (
																		<span className="
																			hidden min-w-0 truncate text-xs text-kairo-ink-muted
																			sm:inline
																		"
																		>
																			{game.jaName}
																		</span>
																	)}
																</div>

																<div className="flex shrink-0 items-center gap-1.5">
																	{game.isNew && (
																		<Badge className="font-pixel-en text-[10px]" variant="sky">
																			NEW
																		</Badge>
																	)}
																	{game.hasCombos
																		? (
																				<a
																					className="
																						no-underline
																						hover:no-underline
																					"
																					href={`/games/${game.id}/combos`}
																				>
																					<Badge variant={game.accent}>
																						◎
																						{' '}
																						{game.comboTitle ?? '相性'}
																						{' '}
																						{game.comboCount}
																					</Badge>
																				</a>
																			)
																		: game.catalogItemCount > 0
																			? (
																					<a
																						className="
																							no-underline
																							hover:no-underline
																						"
																						href={`/games/${game.id}`}
																					>
																						<Badge variant="default">
																							{game.catalogItemCount}
																							{' 词条'}
																						</Badge>
																					</a>
																				)
																			: (
																					<span className="font-pixel-en text-[11px] leading-none text-kairo-ink-muted">
																						{game.releaseMonth}
																					</span>
																				)}
																</div>
															</div>

															<div className="flex flex-wrap items-center justify-between gap-2">
																<div className="flex flex-wrap items-center gap-1.5">
																	{game.platforms.map(platform => (
																		<Badge
																			className={platform === 'mobile-jp'
																				? 'px-1.5 py-0.5 font-pixel text-[11px]'
																				: 'px-1.5 py-0.5 font-pixel-en text-[10px]'}
																			key={platform}
																			variant="default"
																		>
																			<PlatformIcon className="size-3 shrink-0" platform={platform} />
																			<span>{PLATFORM_LABELS[platform]}</span>
																		</Badge>
																	))}
																</div>

																{game.catalogSummary
																	? (
																			<span className="text-[11px] text-kairo-ink-muted">
																				{game.catalogSummary}
																			</span>
																		)
																	: (
																			<span className="flex items-center gap-1.5">
																				{game.tags.slice(0, 2).map(tag => (
																					<span className="text-[11px] text-kairo-ink-muted" key={tag}>
																						{formatTag(tag)}
																					</span>
																				))}
																			</span>
																		)}
															</div>
														</div>
													</div>
												</TimelineContent>
											))}
										</div>
									</TimelineItem>
								))}
							</Timeline>
						)
					: (
							<ul className="
								grid gap-3.5
								sm:grid-cols-2
							"
							>
								{visibleGames.map(game => (
									<li className="min-w-0" key={game.id}>
										<Card className="group h-full" interactive>
											<CardContent className="flex flex-1 flex-col">
												<div className="flex items-start justify-between gap-3">
													<a className="shrink-0" href={`/games/${game.id}`}>
														<GameIcon
															alt={game.name}
															className="size-13"
															src={game.iconUrl}
														/>
													</a>

													<div className="flex flex-col items-end gap-1.5">
														<div className="flex items-center gap-1.5">
															{game.isNew && (
																<Badge className="font-pixel-en text-[10px]" variant="sky">
																	NEW
																</Badge>
															)}
															<Badge
																className={game.releaseYear === '即将发售' ? 'font-pixel text-[11px]' : 'font-pixel-en text-[11px]'}
																variant={game.accent}
															>
																{game.releaseYear}
															</Badge>
														</div>
														<span className="font-pixel-en text-[11px] leading-none text-kairo-ink-muted">
															{game.releaseMonth}
														</span>
													</div>
												</div>

												<div className="mt-3 min-w-0 flex-1 space-y-0.5">
													<h3 className="truncate text-[15px] font-semibold text-kairo-ink">
														<a
															className="
																text-kairo-ink no-underline transition-colors
																group-hover:text-kairo-amber-deep
																hover:no-underline
															"
															href={`/games/${game.id}`}
														>
															{game.name}
														</a>
													</h3>
													{game.jaName && (
														<p className="truncate text-xs text-kairo-ink-muted">{game.jaName}</p>
													)}
												</div>

												<div className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-2">
													{game.platforms.map(platform => (
														<Badge
															className={platform === 'mobile-jp'
																? 'px-1.5 py-0.5 font-pixel text-[11px]'
																: 'px-1.5 py-0.5 font-pixel-en text-[10px]'}
															key={platform}
															variant="default"
														>
															<PlatformIcon className="size-3 shrink-0" platform={platform} />
															<span>{PLATFORM_LABELS[platform]}</span>
														</Badge>
													))}
												</div>
											</CardContent>

											<CardFooter className="text-xs">
												<span className="font-pixel text-xs text-kairo-ink-muted">
													{game.catalogItemCount > 0
														? `词条 ${game.catalogItemCount}`
														: game.tags.slice(0, 2).map(tag => formatTag(tag)).join(' · ')}
												</span>

												<div className="flex items-center gap-2">
													{game.hasCombos && (
														<a
															className="
																no-underline
																hover:no-underline
															"
															href={`/games/${game.id}/combos`}
														>
															<Badge variant={game.accent}>
																◎
																{' '}
																{game.comboTitle ?? '相性'}
																{' '}
																{game.comboCount}
															</Badge>
														</a>
													)}
													<a
														className="
															inline-flex items-center text-kairo-ink-muted no-underline transition-colors
															hover:text-kairo-amber-deep hover:no-underline
														"
														aria-label={`查看 ${game.name}`}
														href={`/games/${game.id}`}
													>
														<PixelArrowUpRightIcon className="size-3.5" />
													</a>
												</div>
											</CardFooter>
										</Card>
									</li>
								))}
							</ul>
						)}

			{/* Clean Kairo-UI Pagination + Show All toggle for large catalogs */}
			{filteredGames.length > PAGE_SIZE && (
				<div className="flex flex-wrap items-center justify-between gap-3 pt-2">
					{!showAll
						? (
								<Pagination className="mx-0 w-auto justify-start">
									<PaginationContent className="flex-wrap">
										<PaginationItem>
											<Button
												disabled={safePage <= 1}
												onClick={() => goToPage(safePage - 1)}
												size="sm"
												variant="outline"
											>
												<PixelChevronLeftIcon className="size-3.5" />
												<span>上一页</span>
											</Button>
										</PaginationItem>

										{Array.from({ length: totalPages }, (_, index) => index + 1).map(pageNumber => (
											<PaginationItem key={pageNumber}>
												<Button
													className="min-w-8 font-pixel-en text-[11px]"
													onClick={() => goToPage(pageNumber)}
													size="sm"
													variant={pageNumber === safePage ? 'primary' : 'outline'}
												>
													{pageNumber}
												</Button>
											</PaginationItem>
										))}

										<PaginationItem>
											<Button
												disabled={safePage >= totalPages}
												onClick={() => goToPage(safePage + 1)}
												size="sm"
												variant="outline"
											>
												<span>下一页</span>
												<PixelChevronRightIcon className="size-3.5" />
											</Button>
										</PaginationItem>
									</PaginationContent>
								</Pagination>
							)
						: (
								<span className="font-pixel text-xs text-kairo-ink-muted">
									已展开全部
									{' '}
									{filteredGames.length}
									{' '}
									款作品
								</span>
							)}

					<Button
						onClick={() => {
							setShowAll(prev => !prev)
							setPage(1)
						}}
						size="sm"
						variant="ghost"
					>
						{showAll ? '收起分页' : `展开全部 (${filteredGames.length})`}
					</Button>
				</div>
			)}
		</section>
	)
}
