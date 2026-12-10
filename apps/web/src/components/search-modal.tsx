import {
	Badge,
	Button,
	CommandDialog,
	CommandEmpty,
	CommandFooter,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
	GameIcon,
	Kbd,
	KbdGroup,
	PixelArrowRightIcon,
	PixelCloseIcon,
	PixelSearchIcon,
} from '@kairopedia/ui'
import { useEffect, useRef, useState } from 'react'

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
			<Button
				className="
					size-8 px-0 text-kairo-ink-muted
					hover:text-kairo-ink
					sm:h-8 sm:w-auto sm:gap-2.5 sm:px-2.5
				"
				aria-label="打开全站命令搜索"
				onClick={() => setOpen(true)}
				size="sm"
				variant="outline"
			>
				<PixelSearchIcon className="
					size-4
					sm:size-3.5
				"
				/>
				<span className="
					hidden font-sans text-xs
					md:inline
				"
				>
					搜索作品、词条或攻略...
				</span>
				<span className="
					hidden font-pixel text-xs
					sm:inline
					md:hidden
				"
				>
					搜索
				</span>
				<Kbd className="
					hidden
					sm:inline-flex
				"
				>
					⌘K
				</Kbd>
			</Button>

			<CommandDialog onOpenChange={setOpen} open={open} title="全站命令搜索">
				<CommandInput
					endAddon={(
						<Button
							className="
								size-7 rounded-full px-0
								sm:h-6 sm:w-auto sm:rounded-[4px] sm:px-2
							"
							aria-label="关闭搜索"
							onClick={() => setOpen(false)}
							size="xs"
							variant="secondary"
						>
							<PixelCloseIcon className="
								size-3.5
								sm:hidden
							"
							/>
							<span className="
								hidden
								sm:inline
							"
							>
								ESC
							</span>
						</Button>
					)}
					onValueChange={setQuery}
					placeholder="搜索作品、词条、相性或攻略..."
					value={query}
				/>

				<CommandList className="max-h-96">
					<CommandEmpty>
						没有找到与“
						{trimmedQuery}
						”匹配的条目。
					</CommandEmpty>

					<CommandGroup heading="GAMES · 作品直达">
						{games.map(game => (
							<CommandItem
								key={game.id}
								keywords={game.keywords}
								onSelect={() => navigate(`/games/${game.id}`)}
								value={`${game.name} ${game.id}`}
							>
								<span className="flex min-w-0 items-center gap-2.5">
									<GameIcon alt="" className="size-7" src={game.iconUrl} />
									<span className="min-w-0">
										<span className="block truncate font-medium text-kairo-ink">{game.name}</span>
										{game.subtitle && (
											<span className="block truncate text-[11px] text-kairo-ink-muted">{game.subtitle}</span>
										)}
									</span>
								</span>
								<PixelArrowRightIcon className="size-3.5 shrink-0 text-kairo-ink-muted" />
							</CommandItem>
						))}

						{games
							.filter(game => game.hasCombos)
							.map((game) => {
								const tabLabel = game.comboTitle ?? '相性辞典'
								return (
									<CommandItem
										key={`${game.id}-combos`}
										keywords={[...game.keywords, tabLabel, '相性', '组合', 'combos']}
										onSelect={() => navigate(`/games/${game.id}/combos`)}
										value={`${game.name} ${tabLabel} ${game.id}`}
									>
										<span className="flex min-w-0 items-center gap-2.5">
											<span className="inline-flex size-7 shrink-0 items-center justify-center pixel-chip-ink bg-kairo-amber-soft font-pixel text-xs text-kairo-amber-ink">
												◎
											</span>
											<span className="truncate font-medium text-kairo-ink">
												{game.name}
												{' · '}
												{tabLabel}
											</span>
										</span>
										<Badge variant="amber">反查</Badge>
									</CommandItem>
								)
							})}
					</CommandGroup>

					{visiblePagefindResults.length > 0 && (
						<>
							<CommandSeparator />
							<CommandGroup heading="FULL-TEXT · 全站正文" forceMount>
								{visiblePagefindResults.map(item => (
									<CommandItem
										className="flex-col items-start gap-1 text-left"
										key={item.url}
										onSelect={() => navigate(item.url)}
										value={`pagefind:${item.url}`}
										forceMount
									>
										<span className="text-xs font-medium text-kairo-ink">
											{item.meta?.title ?? item.url}
										</span>
										<span className="line-clamp-1 text-[11px] text-kairo-ink-muted">
											{item.excerpt.replaceAll(/<[^>]+>/g, '')}
										</span>
									</CommandItem>
								))}
							</CommandGroup>
						</>
					)}

					<CommandSeparator />

					<CommandGroup heading="NAVIGATE · 页面">
						{QUICK_LINKS.map(item => (
							<CommandItem
								key={item.href}
								keywords={[...item.keywords]}
								onSelect={() => navigate(item.href)}
								value={item.label}
							>
								<span className="font-medium text-kairo-ink">{item.label}</span>
								<PixelArrowRightIcon className="size-3.5 text-kairo-ink-muted" />
							</CommandItem>
						))}
					</CommandGroup>
				</CommandList>

				<CommandFooter className="
					hidden
					sm:flex
				"
				>
					<KbdGroup>
						<Kbd>↑↓</Kbd>
						<Kbd>↵</Kbd>
						<Kbd>ESC</Kbd>
					</KbdGroup>
					<span>
						{pagefindStatus === 'loading' ? 'SEARCHING...' : 'KAIROPEDIA · ⌘K'}
					</span>
				</CommandFooter>
			</CommandDialog>
		</>
	)
}
