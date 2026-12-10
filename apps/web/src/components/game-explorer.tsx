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
	PixelArrowUpRightIcon,
	PixelSearchIcon,
	PixelSlidersIcon,
	Separator,
	Tabs,
	TabsList,
	TabsTab,
	Timeline,
	TimelineContent,
	TimelineDot,
	TimelineHeader,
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
					<p className="font-pixel-en text-[11px] text-kairo-amber-deep">
						ALL GAMES
						{yearRange ? ` · ${yearRange}` : ''}
					</p>
					<h2 className="mt-0.5 font-pixel text-lg/snug text-kairo-ink">
						全部作品
					</h2>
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
						className="gap-0"
						onValueChange={value => setOrder(value as 'asc' | 'desc')}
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
									onChange={event => setQuery(event.target.value)}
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

						<div className="flex flex-wrap items-center gap-x-2 gap-y-2.5">
							<span className="mr-1 font-pixel text-xs text-kairo-ink-muted">平台</span>
							<Button
								onClick={() => setSelectedPlatform('all')}
								size="xs"
								variant={selectedPlatform === 'all' ? 'primary' : 'outline'}
							>
								全部
							</Button>
							{availablePlatforms.map(platform => (
								<Button
									className="font-pixel-en text-[11px]"
									key={platform}
									onClick={() => setSelectedPlatform(platform)}
									size="xs"
									variant={selectedPlatform === platform ? 'primary' : 'outline'}
								>
									{PLATFORM_LABELS[platform]}
								</Button>
							))}
						</div>

						{availableTags.length > 0 && (
							<div className="flex flex-wrap items-center gap-x-2 gap-y-2.5">
								<span className="mr-1 font-pixel text-xs text-kairo-ink-muted">标签</span>
								<Button
									onClick={() => setSelectedTag('all')}
									size="xs"
									variant={selectedTag === 'all' ? 'primary' : 'outline'}
								>
									全部
								</Button>
								{availableTags.map(tag => (
									<Button
										key={tag}
										onClick={() => setSelectedTag(tag)}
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
							<EmptyDescription>尝试清空关键词或切换其他平台与题材标签。</EmptyDescription>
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
							<Timeline>
								{filteredGames.map(game => (
									<TimelineItem key={game.id}>
										<TimelineDot tone={game.accent} />

										<TimelineContent className="group">
											<TimelineHeader className="mb-3">
												<span className="font-pixel-en text-lg leading-none text-kairo-ink">
													{game.releaseYear}
												</span>

												<div className="flex items-center gap-1.5">
													{game.isNew && (
														<Badge className="font-pixel-en text-[10px]" variant="sky">
															NEW
														</Badge>
													)}
													<span className="font-pixel-en text-[11px] leading-none text-kairo-ink-muted">
														{game.releaseMonth}
													</span>
												</div>
											</TimelineHeader>

											<div className="flex items-center gap-3.5">
												<a className="shrink-0" href={`/games/${game.id}`}>
													<GameIcon
														alt={game.name}
														className="size-12"
														src={game.iconUrl}
													/>
												</a>

												<div className="min-w-0 flex-1 space-y-2">
													<div className="flex flex-wrap items-center justify-between gap-2">
														<div className="min-w-0 truncate">
															<a
																className="
																	text-[15px] font-semibold text-kairo-ink no-underline transition-colors
																	group-hover:text-kairo-amber-deep
																	hover:no-underline
																"
																href={`/games/${game.id}`}
															>
																{game.name}
															</a>
															{game.jaName && (
																<span className="ml-2 text-xs text-kairo-ink-muted">
																	{game.jaName}
																</span>
															)}
														</div>

														{game.hasCombos
															? (
																	<a
																		className="
																			shrink-0 no-underline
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
															: (
																	<a
																		className="
																			shrink-0 no-underline
																			hover:no-underline
																		"
																		href={`/games/${game.id}`}
																	>
																		<Badge variant="default">
																			{game.catalogItemCount}
																			{' 词条'}
																		</Badge>
																	</a>
																)}
													</div>

													<div className="flex flex-wrap items-center justify-between gap-2">
														<div className="flex flex-wrap items-center gap-1.5">
															{game.platforms.map(platform => (
																<Badge
																	className="px-1.5 py-0.5 font-pixel-en text-[10px]"
																	key={platform}
																	variant="default"
																>
																	{PLATFORM_LABELS[platform]}
																</Badge>
															))}
														</div>

														{game.catalogSummary && (
															<span className="text-[11px] text-kairo-ink-muted">
																{game.catalogSummary}
															</span>
														)}
													</div>
												</div>
											</div>
										</TimelineContent>
									</TimelineItem>
								))}
							</Timeline>
						)
					: (
							<ul className="
								grid gap-4
								sm:grid-cols-2
							"
							>
								{filteredGames.map(game => (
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
															<Badge className="font-pixel-en text-[11px]" variant={game.accent}>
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
															className="px-1.5 py-0.5 font-pixel-en text-[10px]"
															key={platform}
															variant="default"
														>
															{PLATFORM_LABELS[platform]}
														</Badge>
													))}
												</div>
											</CardContent>

											<CardFooter className="text-xs">
												<span className="font-pixel text-xs text-kairo-ink-muted">
													词条
													{' '}
													{game.catalogItemCount}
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
		</section>
	)
}
