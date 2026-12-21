import type { AccentColor, Platform } from '@kairopedia/schema'

import type { Preference } from '@/lib/play-filters'
import type { getPlayProfile } from '@/lib/play-styles'

import {
	Badge,
	Button,
	Card,
	CardContent,
	EditorSticker,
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
	PixelArrowRightIcon,
	PixelCheckIcon,
	PixelChevronLeftIcon,
	PixelChevronRightIcon,
	PixelCloseIcon,
	PixelSearchIcon,
	PixelSlidersIcon,
	PlatformIcon,
	Select,
	SelectItem,
	SelectPopup,
	SelectTrigger,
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
import { useMemo, useState, useSyncExternalStore } from 'react'

import { formatTag, getPrimaryGenre, PLATFORM_LABELS } from '@/lib/i18n'
import { matchesPreferences, playFilters, playGroups, preferences, togglePreference } from '@/lib/play-filters'
import { formatNumber } from '@/lib/site'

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
	name: string
	namesSearch: string
	platforms: Platform[]
	play?: ReturnType<typeof getPlayProfile>
	releaseMonth: string
	releaseYear: string
	sortKey: string
	tags: string[]
}

interface GameExplorerProps {
	games: ExplorerGameItem[]
	title: string
	yearRange: string
}

const PAGE_SIZE = 24
const NO_PREFERENCES: Preference[] = []
const subscribeHydration = () => () => {}

const filterLabels = { ...PLATFORM_LABELS, switch: 'Nintendo Switch' }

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

export function GameExplorer({ games, title, yearRange }: GameExplorerProps) {
	const [order, setOrder] = useState<'asc' | 'desc'>('desc')
	const [filterOpen, setFilterOpen] = useState(false)
	const [query, setQuery] = useState('')
	const [selectedPlatform, setSelectedPlatform] = useState<'all' | Platform>('all')
	const [selectedTag, setSelectedTag] = useState<string>('all')
	const [selectedYear, setSelectedYear] = useState<string>('all')
	const [page, setPage] = useState(1)
	const [showAll, setShowAll] = useState(false)
	const available = preferences.filter(key => games.some(game => game.play?.styles.includes(key)))
	const ready = useSyncExternalStore(subscribeHydration, () => true, () => false)
	const [choices, setChoices] = useState<Preference[]>(() => {
		const params = new URLSearchParams(import.meta.env.SSR ? '' : window.location.search).getAll('play')
		return available.filter(key => params.includes(key)).reduce<Preference[]>(togglePreference, [])
	})
	const selected = ready ? choices : NO_PREFERENCES
	const price = selected.find(key => key === 'paid' || key === 'free')
	const hasPreferences = selected.length > (price ? 1 : 0)

	function updatePreferences(next: Preference[]) {
		setChoices(next)
		setPage(1)
		const url = new URL(window.location.href)
		url.searchParams.delete('play')
		for (const key of next) url.searchParams.append('play', key)
		window.history.replaceState(window.history.state, '', url)
	}

	const availablePlatforms = useMemo(() => {
		const set = new Set<Platform>()
		for (const game of games) {
			for (const platform of game.platforms) {
				set.add(platform)
			}
		}
		return PLATFORM_ORDER.filter(platform => set.has(platform))
	}, [games])

	// A tag every game has, such as the genre of a category page, would filter nothing.
	const availableTags = useMemo(() => {
		const counts = new Map<string, number>()
		for (const game of games) {
			for (const tag of game.tags) {
				counts.set(tag, (counts.get(tag) ?? 0) + 1)
			}
		}
		return [...counts.keys()].filter(tag => counts.get(tag)! < games.length)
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
		+ selected.length
		+ (selectedPlatform !== 'all' ? 1 : 0)
		+ (selectedTag !== 'all' ? 1 : 0)
		+ (selectedYear !== 'all' ? 1 : 0)

	const candidates = useMemo(() => {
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

	const filteredGames = useMemo(() => candidates.filter(game => matchesPreferences(game.play?.styles, selected)), [candidates, selected])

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
		if (price && next !== 'ios' && next !== 'all')
			updatePreferences(togglePreference(selected, price))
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
		updatePreferences([])
		setQuery('')
		setSelectedPlatform('all')
		setSelectedTag('all')
		setSelectedYear('all')
	}

	function goToPage(nextPage: number) {
		setPage(nextPage)
		const el = document.getElementById('all-games')
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'start' })
		}
	}

	function preferenceButton(key: Preference) {
		const active = selected.includes(key)
		const next = togglePreference(selected, key)
		const count = active ? filteredGames.length : candidates.filter(game => matchesPreferences(game.play?.styles, next)).length
		return (
			<Button
				aria-pressed={active}
				className="h-10 min-w-0 justify-between gap-1 px-2.5"
				disabled={!active && count === 0}
				key={key}
				onClick={() => updatePreferences(next)}
				variant={active ? 'primary' : 'outline'}
			>
				{playFilters[key]}
				{active ? <PixelCheckIcon className="size-3" /> : <span className="font-pixel-en text-[10px] text-kairo-ink-muted">{count}</span>}
			</Button>
		)
	}

	const preferenceButtons = playGroups.map(({ keys, label, multiple }) => {
		const options = keys.filter(key => available.includes(key))
		if (!options.length)
			return null
		return (
			<div
				className="
					space-y-1.5
					@3xl:flex @3xl:items-center @3xl:gap-4 @3xl:space-y-0
				"
				aria-label={label}
				key={label}
				role="group"
			>
				<div className="
					flex items-center gap-2
					@3xl:w-24 @3xl:shrink-0
				"
				>
					<span className="font-pixel text-sm">{label}</span>
					<span className="text-xs text-kairo-ink-muted">{multiple ? '多选' : '单选'}</span>
				</div>
				<div className="
					flex flex-wrap gap-1.5
					@sm:gap-2
				"
				>
					{options.map(preferenceButton)}
				</div>
			</div>
		)
	})

	return (
		<section className="scroll-mt-20 space-y-4" id="all-games" data-pagefind-ignore>
			{available.length > 0 && (
				<Card className="@container overflow-hidden">
					<CardContent className="p-0">
						<div className="
							flex items-center gap-2 border-b border-kairo-border-hairline bg-kairo-amber-soft/45 px-3 py-2
							sm:px-4
						"
						>
							<EditorSticker className="size-7" name="magnifier" />
							<h2 className="font-pixel text-base text-kairo-ink">帮我选</h2>
							<span aria-live="polite" className="ml-auto text-xs text-kairo-ink-muted">{hasPreferences ? `符合条件的 ${filteredGames.length} 款` : '玩法满足任一项，其他条件同时满足'}</span>
							{hasPreferences && <Button onClick={() => updatePreferences(price ? [price] : [])} size="xs" variant="link">重置</Button>}
						</div>
						<div className="
							space-y-3.5 p-3
							sm:p-4
						"
						>
							{preferenceButtons}
							<p className="text-xs/relaxed text-kairo-ink-muted">
								数字表示选择该项后的匹配数量。「布局要求低」包含「基本无需布局」。
								{hasPreferences && '布局或难度评价不一的作品，仅在未限定该项时显示。'}
							</p>
						</div>
					</CardContent>
				</Card>
			)}
			<div className="flex flex-wrap items-center justify-between gap-2.5">
				<div className="flex min-w-0 items-baseline gap-2">
					<h1 className="
						font-pixel text-xl/tight text-kairo-ink
						sm:text-2xl
					"
					>
						{hasPreferences && title === '全部作品' ? '推荐作品' : title}
					</h1>
					<span className="font-pixel-en text-xs text-kairo-ink-muted">
						{filteredGames.length === games.length
							? games.length
							: `${filteredGames.length} / ${games.length}`}
					</span>
					{yearRange && !hasPreferences && (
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
					{availableTags.length > 0 && (
						<Select
							onValueChange={value => updateTag(value ?? 'all')}
							value={selectedTag}
						>
							<SelectTrigger
								className={selectedTag !== 'all'
									? `
										hidden h-7 w-auto min-w-26 border-kairo-amber/50 bg-kairo-amber-soft/55 px-2.5 py-1 text-kairo-amber-deep
										md:inline-flex
									`
									: `
										hidden h-7 w-auto min-w-26 px-2.5 py-1
										md:inline-flex
									`}
								aria-label="按题材筛选"
							>
								<span className="truncate">
									{selectedTag === 'all' ? '全部题材' : formatTag(selectedTag)}
								</span>
							</SelectTrigger>
							<SelectPopup align="end" className="min-w-36">
								<SelectItem value="all">全部题材</SelectItem>
								{availableTags.map(tag => (
									<SelectItem key={tag} value={tag}>
										{formatTag(tag)}
									</SelectItem>
								))}
							</SelectPopup>
						</Select>
					)}

					<Select
						onValueChange={value => updatePlatform((value as 'all' | null | Platform) ?? 'all')}
						value={selectedPlatform}
					>
						<SelectTrigger
							className={selectedPlatform !== 'all'
								? `
									hidden h-7 w-auto min-w-26 border-kairo-amber/50 bg-kairo-amber-soft/55 px-2.5 py-1 text-kairo-amber-deep
									md:inline-flex
								`
								: `
									hidden h-7 w-auto min-w-26 px-2.5 py-1
									md:inline-flex
								`}
							aria-label="按平台筛选"
						>
							{selectedPlatform === 'all'
								? <span>全部平台</span>
								: (
										<span className="inline-flex items-center gap-1.5 truncate">
											<PlatformIcon className="size-3.5 shrink-0" platform={selectedPlatform} />
											<span className={selectedPlatform === 'mobile-jp' ? 'font-pixel text-xs' : 'font-pixel-en text-[11px]'}>
												{filterLabels[selectedPlatform]}
											</span>
										</span>
									)}
						</SelectTrigger>
						<SelectPopup align="end" className="min-w-40">
							<SelectItem value="all">全部平台</SelectItem>
							{availablePlatforms.map(platform => (
								<SelectItem key={platform} value={platform}>
									<span className="inline-flex items-center gap-1.5">
										<PlatformIcon className="size-3.5 shrink-0" platform={platform} />
										<span className={platform === 'mobile-jp' ? 'font-pixel text-xs' : 'font-pixel-en text-[11px]'}>
											{filterLabels[platform]}
										</span>
									</span>
								</SelectItem>
							))}
						</SelectPopup>
					</Select>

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
									variant={activeFilterCount > 0 ? 'primary' : 'outline'}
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
									按名称、题材、平台和年份缩小范围。
								</SheetDescription>
							</SheetHeader>

							<SheetBody className="space-y-4">
								{hasPreferences && (
									<div className="flex flex-wrap gap-2">
										{selected.filter(key => key !== price).map(key => (
											<Button aria-label={`移除${playFilters[key]}`} key={key} onClick={() => updatePreferences(togglePreference(selected, key))} variant="outline">
												{playFilters[key]}
												<PixelCloseIcon className="size-3" />
											</Button>
										))}
									</div>
								)}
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
												className={platform === 'mobile-jp' ? 'font-pixel text-xs' : 'font-pixel-en text-[11px]'}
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
												<span>{filterLabels[platform]}</span>
											</Button>
										))}
									</div>
								</div>

								{(selectedPlatform === 'all' || selectedPlatform === 'ios') && availablePlatforms.includes('ios') && (
									<div className="space-y-2">
										<p className="font-pixel text-xs text-kairo-ink-muted">iOS 简中普通版（不含 DX、SP 和订阅版）</p>
										<div className="flex flex-wrap gap-2">
											{preferenceButton('free')}
											{preferenceButton('paid')}
										</div>
										<p className="text-xs/relaxed text-kairo-ink-muted">
											iOS 免费版通常需联网，付费版购买后一般可离线玩。
											<a className="underline" href="https://wikiwiki.jp/kairoparknew/others/ja-faqs#QA040500" rel="noreferrer" target="_blank">联网说明</a>
										</p>
									</div>
								)}
								{selectedPlatform === 'android' && (
									<p className="text-xs/relaxed text-kairo-ink-muted">
										Android 免费版通常需联网，付费版首次启动及后续部分启动也需
										<a className="underline" href="https://kairopark.jp/android/faq.html#licence" rel="noreferrer" target="_blank">联网验证</a>
										。
									</p>
								)}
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

			{/* Active filter summary pills (query / tag / platform / year) */}
			{(price || activeFilterCount > selected.length) && (
				<div className="flex flex-wrap items-center gap-1.5">
					{price && (
						<Button onClick={() => updatePreferences(togglePreference(selected, price))} size="xs" variant="outline">
							{playFilters[price]}
							{' '}
							<PixelCloseIcon className="size-3" />
						</Button>
					)}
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
					{selectedTag !== 'all' && (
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
					{selectedPlatform !== 'all' && (
						<button
							className="
								inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-kairo-amber/35 bg-kairo-amber-soft/75 px-2 py-0.5
								font-pixel text-xs text-kairo-amber-deep
							"
							onClick={() => updatePlatform('all')}
							type="button"
						>
							<PlatformIcon className="size-3 shrink-0" platform={selectedPlatform} />
							<span className={selectedPlatform === 'mobile-jp' ? 'font-pixel text-xs' : 'font-pixel-en text-[11px]'}>
								{filterLabels[selectedPlatform]}
							</span>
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
							<EmptyDescription>试试取消一项偏好，或放宽平台、年份和题材限制。</EmptyDescription>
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
						<ul className={hasPreferences
							? `
								grid gap-3
								md:grid-cols-2
							`
							: `
								grid grid-cols-2 gap-3
								sm:grid-cols-3 sm:gap-3.5
								lg:grid-cols-4
							`}
						>
							{visibleGames.map(game => (
								<li className="min-w-0" key={game.id}>
									{hasPreferences && game.play ? <Recommendation game={game} play={game.play} selected={selected} /> : <GameCard game={game} />}
								</li>
							))}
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

function Recommendation({ game, play, selected }: { game: ExplorerGameItem, play: NonNullable<ExplorerGameItem['play']>, selected: Preference[] }) {
	const layout = play.layout === 'mixed' ? '布局评价不一' : playFilters[play.layout]
	const difficulty = play.difficulty === 'mixed' ? '难度评价不一' : playFilters[play.difficulty]
	return (
		<Card className="h-full">
			<CardContent className="space-y-2 p-3.5">
				<a
					className="
						group flex gap-3 no-underline
						hover:no-underline
					"
					href={`/games/${game.id}`}
				>
					<GameIcon alt="" className="size-13 shrink-0" src={game.iconUrl} />
					<div className="min-w-0 flex-1 space-y-1.5">
						<div className="flex items-center justify-between gap-2">
							<h3 className="
								text-sm font-semibold
								group-hover:text-kairo-amber-deep
							"
							>
								{game.name}
							</h3>
							<PixelArrowRightIcon className="size-3.5 shrink-0 text-kairo-amber-deep" />
						</div>
						<p className="text-[13px]/relaxed text-kairo-ink-muted">{play.reason}</p>
						<div className="flex flex-wrap gap-1 pt-1">
							{play.modes.map(key => <Badge key={key} size="sm" variant={selected.includes(key) ? 'amber' : 'default'}>{playFilters[key]}</Badge>)}
							<Badge size="sm" variant={selected.some(key => key === play.layout || key === 'light') ? 'amber' : 'default'}>{layout}</Badge>
							<Badge size="sm" variant={play.difficulty !== 'mixed' && selected.includes(play.difficulty) ? 'amber' : 'default'}>{difficulty}</Badge>
						</div>
					</div>
				</a>
				<details className="border-t border-kairo-border-hairline text-xs/relaxed text-kairo-ink-muted">
					<summary className="cursor-pointer py-2 font-pixel text-kairo-amber-deep">
						推荐依据
						<span className="sr-only">
							：
							{game.name}
						</span>
					</summary>
					<p>{play.evidence}</p>
				</details>
			</CardContent>
		</Card>
	)
}

/** One game as a card, linking to its page. Also rendered without the explorer, such as on the homepage. */
export function GameCard({ game }: { game: ExplorerGameItem }) {
	const primaryTag = getPrimaryGenre(game.tags) ?? game.tags[0]
	const maxVisiblePlatforms = game.platforms.length <= 5 ? 5 : 4
	const shownPlatforms = game.platforms.slice(0, maxVisiblePlatforms)
	const hiddenPlatformCount = Math.max(0, game.platforms.length - shownPlatforms.length)

	return (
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
										<Badge size="sm" variant="amber">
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
										<Badge size="sm" variant={game.accent}>
											◎
											{' '}
											{formatNumber(game.comboCount)}
										</Badge>
									)
								: game.isNew && game.releaseYear !== '即将发售'
									? (
											<Badge className="px-1.5 py-0.5 font-pixel-en text-[9px]" variant="sky">
												NEW
											</Badge>
										)
									: game.catalogItemCount > 0
										? (
												<Badge size="sm" variant="default">
													{formatNumber(game.catalogItemCount)}
													{' 词条'}
												</Badge>
											)
										: null}
						</div>
					</div>

					<div className="mt-2.5 min-w-0 flex-1 space-y-1">
						<h3 className="
							line-clamp-2 text-[13.5px]/snug font-semibold text-balance text-kairo-ink transition-colors
							group-hover:text-kairo-amber-deep
							sm:text-[14.5px]
						"
						>
							{game.name}
						</h3>
						{(game.tags.includes('online') || game.tags.includes('f2p')) && (
							<div className="flex flex-wrap items-center gap-1">
								{game.tags.includes('online') && (
									<Badge className="py-0" size="sm" variant="violet">
										联网网游
									</Badge>
								)}
								{game.tags.includes('f2p') && (
									<Badge className="py-0" size="sm" variant="sky">
										免费内购
									</Badge>
								)}
							</div>
						)}
					</div>

					<div className="mt-3 flex items-center justify-between gap-2 border-t border-kairo-border-hairline/70 pt-2.5">
						<div className="
							flex min-w-0 flex-1 items-center gap-1 overflow-hidden
							sm:gap-1.5
						"
						>
							{shownPlatforms.map(platform => (
								<span
									className="inline-flex shrink-0"
									key={platform}
									title={PLATFORM_LABELS[platform]}
								>
									<PlatformIcon
										className="
											size-3
											sm:size-3.5
										"
										platform={platform}
									/>
								</span>
							))}
							{hiddenPlatformCount > 0 && (
								<span className="shrink-0 font-pixel-en text-[10px] leading-none text-kairo-ink-muted">
									+
									{hiddenPlatformCount}
								</span>
							)}
						</div>

						{primaryTag && (
							<span className="shrink-0 font-label text-[11px] whitespace-nowrap text-kairo-ink-muted">
								{formatTag(primaryTag)}
							</span>
						)}
					</div>
				</CardContent>
			</Card>
		</a>
	)
}
