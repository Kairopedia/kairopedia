import { Command } from 'cmdk'
import { useEffect, useRef, useState } from 'react'

import { ArrowRightIcon, GameIcon, SearchIcon } from '@/components/pixel-icons'

export interface SearchGameItem {
	comboTitle?: string
	hasCombos: boolean
	iconUrl?: string
	id: string
	keywords: string[]
	name: string
	subtitle?: string
}

interface PagefindResultData {
	excerpt: string
	meta?: {
		title?: string
	}
	url: string
}

interface PagefindSearchResult {
	data: () => Promise<PagefindResultData>
	id: string
}

interface PagefindModule {
	init?: () => Promise<void>
	search: (query: string) => Promise<{ results: PagefindSearchResult[] }>
}

interface SearchModalProps {
	games: SearchGameItem[]
}

const QUICK_LINKS = [
	{ href: '/', keywords: ['home', 'games', '全部作品', '作品', '图鉴', '编年'], label: '全部作品' },
	{ href: '/news', keywords: ['news', '资讯', '新作', '动态'], label: '资讯' },
	{ href: '/about', keywords: ['about', '关于', '许可', '版权'], label: '关于与许可' },
] as const

const GROUP_CLASS = `
	[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-pixel-en
	[&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted-foreground
	[&_[cmdk-group-heading]]:uppercase
`

const ITEM_CLASS = `
	group flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-foreground outline-none
	transition-colors
	data-[selected=true]:bg-muted data-[selected=true]:text-highlight-strong
`

export function SearchModal({ games }: SearchModalProps) {
	const [open, setOpen] = useState(false)
	const [query, setQuery] = useState('')
	const [pagefindResults, setPagefindResults] = useState<PagefindResultData[]>([])
	const [pagefindStatus, setPagefindStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle')
	const pagefindRef = useRef<null | PagefindModule>(null)

	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault()
				setOpen(prev => !prev)
				return
			}
			if (event.key === '/' && !open) {
				const target = event.target as HTMLElement | null
				const tagName = target?.tagName.toLowerCase()
				if (tagName !== 'input' && tagName !== 'textarea' && !target?.isContentEditable) {
					event.preventDefault()
					setOpen(true)
				}
			}
		}

		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	}, [open])

	const trimmedQuery = query.trim()

	useEffect(() => {
		if (!open || !trimmedQuery) {
			return
		}

		let cancelled = false

		async function runSearch() {
			try {
				if (!pagefindRef.current) {
					setPagefindStatus('loading')
					const moduleUrl = '/pagefind/pagefind.js'
					const loaded = (await import(/* @vite-ignore */ moduleUrl)) as PagefindModule
					if (loaded.init) {
						await loaded.init()
					}
					pagefindRef.current = loaded
					setPagefindStatus('ready')
				}

				const search = await pagefindRef.current.search(trimmedQuery)
				const resolved = await Promise.all(
					search.results.slice(0, 6).map(async item => item.data()),
				)
				if (!cancelled) {
					setPagefindResults(resolved)
				}
			}
			catch {
				if (!cancelled) {
					setPagefindStatus('unavailable')
					setPagefindResults([])
				}
			}
		}

		void runSearch()

		return () => {
			cancelled = true
		}
	}, [open, trimmedQuery])

	function navigate(href: string) {
		setOpen(false)
		window.location.href = href
	}

	const visiblePagefindResults = trimmedQuery ? pagefindResults : []

	return (
		<>
			<button
				className="
					inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-border bg-popover px-2.5
					py-1.5 text-xs text-muted-foreground shadow-halo transition-colors duration-150
					hover:border-highlight-soft hover:text-foreground
					sm:px-3
				"
				aria-label="打开全站命令搜索"
				onClick={() => setOpen(true)}
				type="button"
			>
				<SearchIcon className="size-3.5 shrink-0" />
				<span className="
					hidden
					md:inline
				"
				>
					搜索作品、词条或攻略...
				</span>
				<span className="
					hidden
					sm:inline
					md:hidden
				"
				>
					搜索
				</span>
				<kbd className="rounded-sm bg-surface px-1.5 py-0.5 font-pixel-en text-[10px] leading-none text-muted-foreground">
					⌘K
				</kbd>
			</button>

			<Command.Dialog
				contentClassName="
					fixed top-[14vh] left-1/2 z-50 w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl
					border border-border bg-popover shadow-xl outline-none
				"
				label="全站命令搜索"
				onOpenChange={setOpen}
				open={open}
				overlayClassName="fixed inset-0 z-50 bg-foreground/20 backdrop-blur-[2px]"
			>
				<div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
					<SearchIcon className="size-4 shrink-0 text-muted-foreground" />
					<Command.Input
						className="
							w-full bg-transparent text-sm text-foreground
							placeholder:text-muted-foreground
							focus:outline-none
						"
						onValueChange={setQuery}
						placeholder="搜索作品、词条、相性或攻略..."
						value={query}
					/>
					<button
						className="
							shrink-0 cursor-pointer rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px]
							text-muted-foreground transition-colors
							hover:text-foreground
						"
						onClick={() => setOpen(false)}
						type="button"
					>
						ESC
					</button>
				</div>

				<Command.List className="max-h-96 overflow-y-auto p-2">
					<Command.Empty className="py-8 text-center text-sm text-muted-foreground">
						没有找到与“
						{trimmedQuery}
						”匹配的条目。
					</Command.Empty>

					<Command.Group className={GROUP_CLASS} heading="Games · 作品直达">
						{games.map(game => (
							<Command.Item
								className={ITEM_CLASS}
								key={game.id}
								keywords={game.keywords}
								onSelect={() => navigate(`/games/${game.id}`)}
								value={`${game.name} ${game.id}`}
							>
								<span className="flex min-w-0 items-center gap-2.5">
									<GameIcon alt="" className="size-7 rounded-md" src={game.iconUrl} />
									<span className="min-w-0">
										<span className="block truncate font-medium">{game.name}</span>
										{game.subtitle && (
											<span className="block truncate text-xs text-muted-foreground">{game.subtitle}</span>
										)}
									</span>
								</span>
								<span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
									<ArrowRightIcon className="size-3" />
								</span>
							</Command.Item>
						))}

						{games
							.filter(game => game.hasCombos)
							.map((game) => {
								const tabLabel = game.comboTitle ?? '相性辞典'
								return (
									<Command.Item
										className={ITEM_CLASS}
										key={`${game.id}-combos`}
										keywords={[...game.keywords, tabLabel, '相性', '组合', 'combos']}
										onSelect={() => navigate(`/games/${game.id}/combos`)}
										value={`${game.name} ${tabLabel} ${game.id}`}
									>
										<span className="flex min-w-0 items-center gap-2.5">
											<span className="
												inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-highlight-soft/70 bg-highlight-soft/20 font-pixel
												text-xs text-highlight-strong
											"
											>
												◎
											</span>
											<span className="truncate font-medium">
												{game.name}
												{' · '}
												{tabLabel}
											</span>
										</span>
										<span className="shrink-0 font-pixel text-xs text-highlight-strong">
											反查
										</span>
									</Command.Item>
								)
							})}
					</Command.Group>

					{visiblePagefindResults.length > 0 && (
						<Command.Group className={GROUP_CLASS} heading="Full-Text · 全站正文" forceMount>
							{visiblePagefindResults.map(item => (
								<Command.Item
									className="
										flex cursor-pointer flex-col items-start gap-1 rounded-lg px-2.5 py-2 text-left transition-colors
										outline-none
										data-[selected=true]:bg-muted data-[selected=true]:text-highlight-strong
									"
									key={item.url}
									onSelect={() => navigate(item.url)}
									value={`pagefind:${item.url}`}
									forceMount
								>
									<span className="text-sm font-medium">
										{item.meta?.title ?? item.url}
									</span>
									<span className="line-clamp-1 text-xs text-muted-foreground">
										{item.excerpt.replaceAll(/<[^>]+>/g, '')}
									</span>
								</Command.Item>
							))}
						</Command.Group>
					)}

					<Command.Group className={GROUP_CLASS} heading="Navigate · 页面">
						{QUICK_LINKS.map(item => (
							<Command.Item
								className={ITEM_CLASS}
								key={item.href}
								keywords={[...item.keywords]}
								onSelect={() => navigate(item.href)}
								value={item.label}
							>
								<span className="font-medium">{item.label}</span>
								<ArrowRightIcon className="size-3 text-muted-foreground" />
							</Command.Item>
						))}
					</Command.Group>
				</Command.List>

				<div className="flex items-center justify-between border-t border-border bg-muted/35 px-3.5 py-2 text-[11px] text-muted-foreground">
					<span className="inline-flex items-center gap-2">
						<span>↑↓</span>
						<span>↵ 打开</span>
						<span>ESC</span>
					</span>
					<span className="font-mono">
						{pagefindStatus === 'loading' ? '检索中...' : '⌘K'}
					</span>
				</div>
			</Command.Dialog>
		</>
	)
}
