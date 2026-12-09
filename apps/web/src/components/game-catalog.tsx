import type { AccentColor, Platform } from '@kairopedia/schema'

import { useMemo, useState } from 'react'

import { ArrowUpRightIcon, GameIcon, SearchIcon } from '@/components/pixel-icons'
import { formatTag, PLATFORM_LABELS } from '@/lib/i18n'

export interface GameCardView {
	accent: AccentColor
	catalogItemCount: number
	comboCount: number
	hasCombos: boolean
	iconUrl?: string
	id: string
	name: string
	namesSearch: string
	platforms: Platform[]
	subtitle: string
	summary: string
	tags: string[]
	verified: boolean
}

interface GameCatalogProps {
	games: GameCardView[]
}

export function GameCatalog({ games }: GameCatalogProps) {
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

	const filtered = useMemo(() => {
		const keyword = query.trim().toLowerCase()
		return games.filter((game) => {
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
				|| game.summary.toLowerCase().includes(keyword)
				|| game.tags.some(tag => formatTag(tag).toLowerCase().includes(keyword))
			)
		})
	}, [games, query, selectedPlatform, selectedTag])

	return (
		<section className="space-y-8">
			{/* Minimal imi-style filter controls */}
			<div className="space-y-3.5 rounded-xl border border-border bg-popover p-4 shadow-halo">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="
						flex w-full items-center gap-2 rounded-lg border border-border bg-background px-3 py-2
						transition-colors
						focus-within:border-highlight-soft
						sm:max-w-sm
					"
					>
						<SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
						<input
							className="
								w-full bg-transparent text-sm text-foreground
								placeholder:text-muted-foreground
								focus:outline-none
							"
							aria-label="筛选开罗作品"
							onChange={event => setQuery(event.target.value)}
							placeholder="按中 / 日 / 英名称或标签筛选..."
							type="search"
							value={query}
						/>
					</div>
					<span className="font-mono text-xs text-muted-foreground tabular-nums">
						{filtered.length}
						{' / '}
						{games.length}
						{' '}
						部作品
					</span>
				</div>

				<div className="flex flex-wrap items-center gap-1.5">
					<span className="mr-1 text-xs text-muted-foreground">平台</span>
					<button
						className={
							selectedPlatform === 'all'
								? 'cursor-pointer rounded-full border border-highlight-soft bg-highlight-soft/25 px-2.5 py-0.5 text-xs font-medium text-highlight-strong'
								: `
									cursor-pointer rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-muted-foreground transition-colors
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
									? 'cursor-pointer rounded-full border border-highlight-soft bg-highlight-soft/25 px-2.5 py-0.5 text-xs font-medium text-highlight-strong'
									: `
										cursor-pointer rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-muted-foreground transition-colors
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
						<span className="mr-1 text-xs text-muted-foreground">标签</span>
						<button
							className={
								selectedTag === 'all'
									? 'cursor-pointer rounded-full border border-highlight-soft bg-highlight-soft/25 px-2.5 py-0.5 text-xs font-medium text-highlight-strong'
									: `
										cursor-pointer rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-muted-foreground transition-colors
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
										? 'cursor-pointer rounded-full border border-highlight-soft bg-highlight-soft/25 px-2.5 py-0.5 text-xs font-medium text-highlight-strong'
										: `
											cursor-pointer rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-muted-foreground transition-colors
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

			{filtered.length === 0
				? (
						<div className="rounded-xl border border-border p-10 text-center text-sm text-muted-foreground">
							没有找到符合当前筛选条件的作品。
						</div>
					)
				: (
						<ul className="divide-y divide-border border-y border-border">
							{filtered.map((game) => {
								const isNewRelease = game.tags.includes('new-release')
								return (
									<li
										className="
											group flex flex-col gap-4 py-5
											sm:flex-row sm:items-start sm:justify-between
										"
										key={game.id}
									>
										<div className="flex min-w-0 flex-1 items-start gap-4">
											<a
												className="shrink-0"
												href={`/games/${game.id}`}
											>
												<GameIcon
													className="
														size-14 transition-transform duration-150
														group-hover:scale-[1.03]
													"
													alt={game.name}
													src={game.iconUrl}
												/>
											</a>
											<div className="min-w-0 flex-1 space-y-1.5">
												<div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
													<h2 className="text-base font-medium text-foreground">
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
													</h2>
													{isNewRelease && (
														<span className="rounded-sm bg-highlight-soft/35 px-1.5 py-0.5 font-pixel-en text-[10px] text-highlight-strong">
															NEW
														</span>
													)}
													{game.subtitle && (
														<span className="truncate text-xs text-muted-foreground">{game.subtitle}</span>
													)}
												</div>

												{game.summary && (
													<p className="line-clamp-2 text-sm/6 text-muted-foreground">
														{game.summary}
													</p>
												)}

												<div className="flex flex-wrap items-center gap-1.5 pt-0.5">
													{game.platforms.map(platform => (
														<span
															className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
															key={platform}
														>
															{PLATFORM_LABELS[platform]}
														</span>
													))}
													<span className="text-muted-foreground/40">·</span>
													<span className="font-mono text-xs text-muted-foreground tabular-nums">
														词条
														{' '}
														{game.catalogItemCount}
														{game.hasCombos ? ` · 相性 ${game.comboCount}` : ''}
													</span>
												</div>
											</div>
										</div>

										<div className="
											flex shrink-0 items-center gap-2 self-end
											sm:self-start sm:pt-0.5
										"
										>
											{game.hasCombos && (
												<a
													className="
														inline-flex items-center gap-1 rounded-full border border-highlight-soft/80 bg-highlight-soft/20 px-3 py-1 font-pixel
														text-[11px] text-highlight-strong no-underline transition-colors
														hover:border-highlight-soft hover:bg-highlight-soft/35 hover:no-underline
													"
													href={`/games/${game.id}/combos`}
												>
													◎ 相性
												</a>
											)}
											<a
												className="
													inline-flex items-center gap-1 rounded-full border border-border bg-popover px-3 py-1 text-xs
													text-muted-foreground no-underline transition-colors
													hover:border-highlight-soft hover:text-highlight-strong hover:no-underline
												"
												href={`/games/${game.id}`}
											>
												<span>详情</span>
												<ArrowUpRightIcon className="size-3" />
											</a>
										</div>
									</li>
								)
							})}
						</ul>
					)}
		</section>
	)
}
