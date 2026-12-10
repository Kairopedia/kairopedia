import type { AccentColor, Platform } from '@kairopedia/schema'

import {
	Badge,
	Button,
	Card,
	CardContent,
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
	PixelChevronLeftIcon,
	PixelChevronRightIcon,
	PixelCloseIcon,
	PixelSearchIcon,
	PixelSlidersIcon,
	PlatformIcon,
	Separator,
	Sheet,
	SheetBody,
	SheetClose,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetPopup,
	SheetTitle,
	SheetTrigger,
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

const PAGE_SIZE = 24
const MAX_CARD_PLATFORM_ICONS = 5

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
	const [filterOpen, setFilterOpen] = useState(false)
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

	const sheetFilterCount = (query.trim() ? 1 : 0)
		+ (selectedTag !== 'all' && selectedTag !== 'new-release' ? 1 : 0)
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

	function selectQuickChip(mode: 'all' | 'new' | Platform) {
		if (mode === 'all') {
			setSelectedPlatform('all')
			if (selectedTag === 'new-release') {
				setSelectedTag('all')
			}
			setPage(1)
			return
		}
		if (mode === 'new') {
			setSelectedPlatform('all')
			setSelectedTag(prev => (prev === 'new-release' ? 'all' : 'new-release'))
			setPage(1)
			return
		}
		if (selectedTag === 'new-release') {
			setSelectedTag('all')
		}
		setSelectedPlatform(prev => (prev === mode ? 'all' : mode))
		setPage(1)
	}

	function goToPage(nextPage: number) {
		setPage(nextPage)
		const el = document.getElementById('all-games')
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'start' })
		}
	}

	const isQuickAll = selectedPlatform === 'all' && selectedTag !== 'new-release'
	const isQuickNew = selectedPlatform === 'all' && selectedTag === 'new-release'

	return (
		<section className="scroll-mt-20 space-y-4" id="all-games">
			{/* Row 1: Clean Section Title + Single Sort Toggle + Filter Sheet */}
			<div className="flex items-center justify-between gap-3">
				<div className="flex min-w-0 items-baseline gap-2">
					<h2 className="
						font-pixel text-base/snug text-kairo-ink
						sm:text-lg
					"
					>
						全部作品
					</h2>
					<span className="font-pixel-en text-xs text-kairo-ink-muted">
						{filteredGames.length === games.length
							? games.length
							: `${filteredGames.length} / ${games.length}`}
					</span>
					{yearRange && (
						<span className="
							hidden font-pixel-en text-[11px] text-kairo-ink-muted/75
							sm:inline
						"
						>
							·
							{' '}
							{yearRange}
						</span>
					)}
				</div>

				<div className="flex shrink-0 items-center gap-1.5">
					<Button
						onClick={() => {
							setOrder(prev => (prev === 'desc' ? 'asc' : 'desc'))
							setPage(1)
						}}
						aria-label={order === 'desc' ? '当前按发售最新排序，点击切换为最早优先' : '当前按发售最早排序，点击切换为最新优先'}
						size="sm"
						variant="outline"
					>
						{order === 'desc' ? '最新 ↓' : '最早 ↑'}
					</Button>

					<Sheet onOpenChange={setFilterOpen} open={filterOpen} mobileDrawer>
						<SheetTrigger
							render={props => (
								<Button
									{...props}
									size="sm"
									variant={sheetFilterCount > 0 ? 'primary' : 'outline'}
								>
									<PixelSlidersIcon className="size-3.5" />
									<span>
										筛选
										{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
									</span>
								</Button>
							)}
						/>
						<SheetPopup
							className="mx-auto max-w-2xl"
							side="bottom"
						>
							<SheetHeader>
								<SheetTitle>筛选开罗作品</SheetTitle>
								<SheetDescription>
									按名称关键词、题材分类、发售年份或支持平台快速收敛 101 款全系列档案。
								</SheetDescription>
							</SheetHeader>

							<SheetBody className="space-y-4">
								<div className="space-y-1.5">
									<p className="font-pixel text-xs text-kairo-ink-muted">关键词</p>
									<InputGroup className="h-9 w-full">
										<InputAddon>
											<PixelSearchIcon className="size-3.5" />
										</InputAddon>
										<Input
											aria-label="按名称或标签筛选作品"
											className="pl-0 text-xs"
											onChange={event => updateQuery(event.target.value)}
											placeholder="按中 / 日 / 英名称或题材筛选..."
											type="search"
											value={query}
										/>
									</InputGroup>
								</div>

								<Separator dashed />

								{availableTags.length > 0 && (
									<div className="space-y-2">
										<p className="font-pixel text-xs text-kairo-ink-muted">题材分类</p>
										<div className="flex flex-wrap gap-1.5">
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
									</div>
								)}

								<div className="space-y-2">
									<p className="font-pixel text-xs text-kairo-ink-muted">支持平台</p>
									<div className="flex flex-wrap gap-1.5">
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
								</div>

								<div className="space-y-2">
									<p className="font-pixel text-xs text-kairo-ink-muted">发售年份</p>
									<div className="flex flex-wrap gap-1.5">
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
								</div>
							</SheetBody>

							<SheetFooter className="justify-between">
								<Button
									disabled={activeFilterCount === 0}
									onClick={clearFilters}
									size="sm"
									variant="ghost"
								>
									清空筛选
								</Button>
								<SheetClose
									render={props => (
										<Button {...props} size="sm" variant="primary">
											查看
											{' '}
											{filteredGames.length}
											{' '}
											款作品
										</Button>
									)}
								/>
							</SheetFooter>
						</SheetPopup>
					</Sheet>
				</div>
			</div>

			{/* Row 2: Mobbin-style Horizontal Scrollable Quick Platform & New Chips */}
			<div className="
				-mx-4 no-scrollbar flex items-center gap-1.5 overflow-x-auto px-4 pb-1
				sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0
			"
			>
				<Button
					onClick={() => selectQuickChip('all')}
					size="sm"
					variant={isQuickAll ? 'primary' : 'outline'}
				>
					全部
				</Button>
				<Button
					onClick={() => selectQuickChip('new')}
					size="sm"
					variant={isQuickNew ? 'primary' : 'outline'}
				>
					近期新作
				</Button>
				{availablePlatforms.map(platform => (
					<Button
						className={platform === 'mobile-jp' ? 'font-pixel text-xs' : 'font-pixel-en text-[11px]'}
						key={platform}
						onClick={() => selectQuickChip(platform)}
						size="sm"
						variant={selectedPlatform === platform ? 'primary' : 'outline'}
					>
						<PlatformIcon
							className="size-3.5 shrink-0"
							platform={platform}
							tone={selectedPlatform === platform ? 'current' : 'brand'}
						/>
						<span>{PLATFORM_LABELS[platform]}</span>
					</Button>
				))}
			</div>

			{/* Active secondary filter summary pills (query / year / tag) */}
			{sheetFilterCount > 0 && (
				<div className="flex flex-wrap items-center gap-1.5">
					{query.trim() && (
						<button
							className="
								inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-kairo-amber/35 bg-kairo-amber-soft/75 px-2 py-0.5
								font-pixel text-xs text-kairo-amber-deep
							"
							onClick={() => updateQuery('')}
							type="button"
						>
							<span>
								“
								{query.trim()}
								”
							</span>
							<PixelCloseIcon className="size-3" />
						</button>
					)}
					{selectedTag !== 'all' && selectedTag !== 'new-release' && (
						<button
							className="
								inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-kairo-amber/35 bg-kairo-amber-soft/75 px-2 py-0.5
								font-pixel text-xs text-kairo-amber-deep
							"
							onClick={() => updateTag('all')}
							type="button"
						>
							<span>{formatTag(selectedTag)}</span>
							<PixelCloseIcon className="size-3" />
						</button>
					)}
					{selectedYear !== 'all' && (
						<button
							className="
								inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-kairo-amber/35 bg-kairo-amber-soft/75 px-2 py-0.5
								font-pixel-en text-[11px] text-kairo-amber-deep
							"
							onClick={() => updateYear('all')}
							type="button"
						>
							<span>{selectedYear}</span>
							<PixelCloseIcon className="size-3" />
						</button>
					)}
					<Button onClick={clearFilters} size="xs" variant="link">
						清空
					</Button>
				</div>
			)}

			{/* Full-Width Adaptive Catalog Grid: 2 cols (mobile) -> 3 cols (sm) -> 4 cols (lg) */}
			{filteredGames.length === 0
				? (
						<Empty>
							<EmptyTitle>没有符合条件的作品</EmptyTitle>
							<EmptyDescription>尝试清空关键词或切换其他平台、年份与题材标签。</EmptyDescription>
							{activeFilterCount > 0 && (
								<EmptyAction>
									<Button onClick={clearFilters} size="sm" variant="primary">
										清空筛选
									</Button>
								</EmptyAction>
							)}
						</Empty>
					)
				: (
						<ul className="
							grid grid-cols-2 gap-3
							sm:grid-cols-3 sm:gap-3.5
							lg:grid-cols-4
						"
						>
							{visibleGames.map((game) => {
								const primaryTag = game.tags.find(tag => tag !== 'new-release' && tag !== 'classic')
									?? game.tags[0]
								const shownPlatforms = game.platforms.slice(0, MAX_CARD_PLATFORM_ICONS)
								const hiddenPlatformCount = Math.max(0, game.platforms.length - MAX_CARD_PLATFORM_ICONS)

								return (
									<li className="min-w-0" key={game.id}>
										<a
											className="
												group block h-full no-underline
												hover:no-underline
											"
											href={`/games/${game.id}`}
										>
											<Card className="h-full" interactive>
												<CardContent className="
													flex h-full flex-col p-3
													sm:p-3.5
												"
												>
													<div className="flex items-start justify-between gap-2">
														<GameIcon
															className="
																size-12
																sm:size-13
															"
															alt={game.name}
															src={game.iconUrl}
														/>

														<div className="flex flex-col items-end gap-1">
															{game.releaseYear === '即将发售'
																? (
																		<Badge className="px-1.5 py-0.5 text-[10px]" variant="amber">
																			即将发售
																		</Badge>
																	)
																: (
																		<span className="font-pixel-en text-[11px] leading-none text-kairo-ink-muted">
																			{game.releaseYear}
																		</span>
																	)}

															{game.hasCombos
																? (
																		<Badge className="px-1.5 py-0.5 text-[10px]" variant={game.accent}>
																			◎
																			{' '}
																			{game.comboCount}
																		</Badge>
																	)
																: game.isNew
																	? (
																			<Badge className="px-1.5 py-0.5 font-pixel-en text-[9px]" variant="sky">
																				NEW
																			</Badge>
																		)
																	: game.catalogItemCount > 0
																		? (
																				<Badge className="px-1.5 py-0.5 text-[10px]" variant="default">
																					{game.catalogItemCount}
																					{' 词条'}
																				</Badge>
																			)
																		: null}
														</div>
													</div>

													<div className="mt-2.5 min-w-0 flex-1 space-y-0.5">
														<h3 className="
															line-clamp-2 text-[13.5px]/snug font-semibold text-kairo-ink transition-colors
															group-hover:text-kairo-amber-deep
															sm:text-[14.5px]
														"
														>
															{game.name}
														</h3>
														{game.jaName && (
															<p className="truncate text-[11px] text-kairo-ink-muted">
																{game.jaName}
															</p>
														)}
													</div>

													<div className="mt-3 flex items-center justify-between gap-2 border-t border-kairo-border-hairline/70 pt-2.5">
														<div className="flex min-w-0 items-center gap-1.5">
															{shownPlatforms.map(platform => (
																<span
																	className="inline-flex shrink-0"
																	key={platform}
																	title={PLATFORM_LABELS[platform]}
																>
																	<PlatformIcon className="size-3.5" platform={platform} />
																</span>
															))}
															{hiddenPlatformCount > 0 && (
																<span className="font-pixel-en text-[10px] leading-none text-kairo-ink-muted">
																	+
																	{hiddenPlatformCount}
																</span>
															)}
														</div>

														{primaryTag && (
															<span className="
																hidden truncate font-pixel text-[10px] text-kairo-ink-muted
																sm:inline
															"
															>
																{formatTag(primaryTag)}
															</span>
														)}
													</div>
												</CardContent>
											</Card>
										</a>
									</li>
								)
							})}
						</ul>
					)}

			{/* Responsive Pagination + Show All toggle */}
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

										<PaginationItem className="sm:hidden">
											<span className="px-2 font-pixel-en text-xs text-kairo-ink-muted">
												{safePage}
												{' / '}
												{totalPages}
											</span>
										</PaginationItem>

										{Array.from({ length: totalPages }, (_, index) => index + 1).map(pageNumber => (
											<PaginationItem
												className="
													hidden
													sm:inline-flex
												"
												key={pageNumber}
											>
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
