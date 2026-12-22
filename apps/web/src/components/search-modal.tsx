import type { Platform } from '@kairopedia/schema'

import {
	Badge,
	Button,
	CommandDialog,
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
	PlatformIcon,
} from '@kairopedia/ui'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { entryHref, findEntries, prepareEntries } from '@/lib/entry-search'
import { formatNumber } from '@/lib/site'

export interface SearchGameItem {
	comboTitle?: string
	hasCombos: boolean
	iconUrl?: string
	id: string
	keywords: string[]
	name: string
	primaryPlatform?: Platform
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
	hasNews: boolean
}

const QUICK_LINKS = [
	{ href: '/games', keywords: ['games', 'categories', '全部作品', '作品', '图鉴', '题材', '分类'], label: '全部作品' },
	{ href: '/unlocalized', keywords: ['unlocalized', 'non-zh', 'no-zh', '日文', '未汉化', '未汉化作品', '无简中', '暂无简中', '暂无简体中文'], label: '未汉化作品' },
	{ href: '/archive', keywords: ['archive', 'retro', 'pc', '功能机', '早期', '早期作品'], label: '早期作品' },
	{ href: '/maker', keywords: ['maker', '像素', '头像', '捏人'], label: '小人生成器' },
	{ href: '/news', keywords: ['news', '资讯', '游戏资讯', '新作', '动态'], label: '游戏资讯' },
	{ href: '/devlog', keywords: ['devlog', 'changelog', '开发日志', '站点动态', '更新日志'], label: '开发日志 (Devlog)' },
	{ href: '/about', keywords: ['about', 'contact', '关于', '许可', '版权', '联系', '邮箱', '撤下'], label: '关于与许可' },
] as const

const foldName = (text: string) => text.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '')

const ENTRY_BATCH = 20
const GAME_PREVIEW = 5
const subscribeHydration = () => () => {}

export function SearchModal({ games, hasNews }: SearchModalProps) {
	const ready = useSyncExternalStore(subscribeHydration, () => true, () => false)
	const [open, setOpen] = useState(false)
	const [entries, setEntries] = useState<ReturnType<typeof prepareEntries>>()
	const [entriesFailed, setEntriesFailed] = useState(false)
	const [attempt, setAttempt] = useState(0)
	const [limit, setLimit] = useState(ENTRY_BATCH)
	const [showAllGames, setShowAllGames] = useState(false)
	const [query, setQuery] = useState('')
	const [fullText, setFullText] = useState<{ query: string, results: null | PagefindResultData[] }>()
	const pagefindRef = useRef<null | PagefindModule>(null)

	useEffect(() => {
		const trigger = document.querySelector<HTMLButtonElement>('[data-open-search]')
		if (!trigger) {
			return
		}
		const show = () => setOpen(true)
		trigger.hidden = false
		trigger.addEventListener('click', show)
		return () => trigger.removeEventListener('click', show)
	}, [])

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
	const terms = useMemo(() => trimmedQuery.toLowerCase().split(/\s+/), [trimmedQuery])
	// Players type titles without their ☆, ！ or ~, so game and page matches ignore spaces, punctuation and symbols.
	const nameTerms = useMemo(() => terms.map(foldName).filter(Boolean), [terms])
	function matches(words: readonly string[]) {
		const text = words.map(foldName).join(' ')
		return nameTerms.every(term => text.includes(term))
	}
	const matchedGames = games.filter(game => matches([game.name, ...game.keywords]))
	const comboGames = games.filter(game => game.hasCombos && matches([game.name, ...game.keywords, game.comboTitle ?? '相性辞典', '相性 组合 combos']))
	const preview = !trimmedQuery && !showAllGames && matchedGames.length > GAME_PREVIEW
	const links = QUICK_LINKS.filter(item => (hasNews || item.href !== '/news') && matches([item.label, ...item.keywords]))
	// Filter before mounting command items: each mounted item registers with cmdk.
	const matchedEntries = useMemo(() => {
		if (!entries || !trimmedQuery) {
			return []
		}
		return findEntries(entries, terms)
	}, [entries, terms, trimmedQuery])

	const needsEntries = open && Boolean(trimmedQuery) && !entries
	useEffect(() => {
		if (!needsEntries) {
			return
		}
		const controller = new AbortController()
		async function loadEntries() {
			try {
				const response = await fetch('/catalog-search-v2.json', { signal: controller.signal })
				if (!response.ok) {
					throw new Error(response.statusText)
				}
				setEntries(prepareEntries(await response.json()))
			}
			catch {
				if (!controller.signal.aborted) {
					setEntriesFailed(true)
				}
			}
		}
		void loadEntries()
		return () => {
			controller.abort()
			setEntriesFailed(false)
		}
	}, [needsEntries, attempt])

	useEffect(() => {
		if (!open || !trimmedQuery) {
			return
		}

		let cancelled = false

		async function runSearch() {
			try {
				if (!pagefindRef.current) {
					const moduleUrl = attempt ? `/pagefind/pagefind.js?retry=${attempt}` : '/pagefind/pagefind.js'
					const loaded = (await import(/* @vite-ignore */ moduleUrl)) as PagefindModule
					if (loaded.init) {
						await loaded.init()
					}
					pagefindRef.current = loaded
				}

				const search = await pagefindRef.current.search(trimmedQuery)
				const resolved = await Promise.all(
					search.results.slice(0, 6).map(async item => item.data()),
				)
				if (!cancelled) {
					setFullText({ query: trimmedQuery, results: resolved })
				}
			}
			catch {
				if (!cancelled) {
					setFullText({ query: trimmedQuery, results: null })
				}
			}
		}

		void runSearch()

		return () => {
			cancelled = true
		}
	}, [open, trimmedQuery, attempt])

	function navigate(href: string) {
		setOpen(false)
		window.location.href = href
	}

	const fullTextResults = fullText?.query === trimmedQuery ? fullText.results : undefined
	const results = fullTextResults?.filter(item => !links.some(link => link.href === item.url.replace(/\/$/, '') || link.href === item.url)) ?? fullTextResults
	const failed = entriesFailed || results === null
	const loading = !failed && (!entries || results === undefined)
	const empty = !matchedGames.length && !comboGames.length && !matchedEntries.length && !links.length && !results?.length

	return (
		<>
			<Button
				className="
					size-8 px-0 text-kairo-ink-muted
					hover:text-kairo-ink
					sm:h-8 sm:w-auto sm:gap-2.5 sm:px-2.5
				"
				aria-label={ready ? '打开全站命令搜索' : '正在加载搜索'}
				disabled={!ready}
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

			<CommandDialog onOpenChange={setOpen} open={open} shouldFilter={false} title="全站命令搜索">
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
					onValueChange={(value) => {
						setQuery(value)
						setShowAllGames(false)
						setLimit(ENTRY_BATCH)
					}}
					placeholder="搜索作品、词条、相性或攻略..."
					value={query}
				/>

				<CommandList className="max-h-96">
					{(matchedGames.length > 0 || comboGames.length > 0) && (
						<CommandGroup heading="GAMES · 作品直达">
							{matchedGames.slice(0, preview ? GAME_PREVIEW : undefined).map(game => (
								<CommandItem
									key={game.id}
									onSelect={() => navigate(`/games/${game.id}`)}
									value={`${game.name} ${game.id}`}
								>
									<span className="flex min-w-0 items-center gap-2.5">
										{game.iconUrl
											? <GameIcon alt="" className="size-7" src={game.iconUrl} />
											: (
													<span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-kairo-border-hairline bg-kairo-surface">
														<PlatformIcon className="size-4 shrink-0" platform={game.primaryPlatform ?? 'pc'} />
													</span>
												)}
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

							{preview && (
								<CommandItem onSelect={() => setShowAllGames(true)} value="more-games">
									展开全部
									{' '}
									{matchedGames.length}
									{' '}
									款作品和反查入口
								</CommandItem>
							)}
							{!preview && comboGames.map((game) => {
								const tabLabel = game.comboTitle ?? '相性辞典'
								return (
									<CommandItem
										key={`${game.id}-combos`}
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
					)}
					{matchedEntries.length > 0 && (
						<CommandGroup heading="ENTRIES · 词条直达">
							{matchedEntries.slice(0, limit).map(entry => (
								<CommandItem
									key={entry.key}
									onSelect={() => navigate(entryHref(entry))}
									value={`${entry.name} ${entry.key}`}
								>
									<span className="min-w-0 flex-1">
										<span className="block truncate font-medium text-kairo-ink">{entry.name}</span>
										<span className="block truncate text-[11px] text-kairo-ink-muted">
											{`${entry.gameName} · ${entry.typeLabel}`}
											{entry.count > 1 && ` · ${entry.count} 条同名`}
										</span>
									</span>
									<PixelArrowRightIcon className="size-3.5 shrink-0 text-kairo-ink-muted" />
								</CommandItem>
							))}
							{matchedEntries.length > limit && (
								<CommandItem onSelect={() => setLimit(limit + ENTRY_BATCH)} value="more-entries">
									查看更多词条（已显示
									{' '}
									{formatNumber(limit)}
									{' '}
									/
									{' '}
									{formatNumber(matchedEntries.length)}
									）
								</CommandItem>
							)}
						</CommandGroup>
					)}

					{results && results.length > 0 && (
						<>
							<CommandSeparator />
							<CommandGroup heading="FULL-TEXT · 全站正文">
								{results.map(item => (
									<CommandItem
										className="flex-col items-start gap-1 text-left"
										key={item.url}
										onSelect={() => navigate(item.url)}
										value={`pagefind:${item.url}`}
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

					{links.length > 0 && (
						<CommandGroup heading="NAVIGATE · 页面">
							{links.map(item => (
								<CommandItem
									key={item.href}
									onSelect={() => navigate(item.href)}
									value={item.label}
								>
									<span className="font-medium text-kairo-ink">{item.label}</span>
									<PixelArrowRightIcon className="size-3.5 text-kairo-ink-muted" />
								</CommandItem>
							))}
						</CommandGroup>
					)}
					{trimmedQuery && (loading || failed || empty) && (
						<div className="px-3 py-4 text-sm text-kairo-ink-muted" role="status">
							{failed
								? (
										<>
											{entriesFailed ? '词条索引加载失败。' : '全文搜索暂不可用。'}
											<Button
												onClick={() => {
													setEntriesFailed(false)
													setFullText(undefined)
													setAttempt(attempt + 1)
												}}
												size="sm"
												variant="outline"
											>
												重试
											</Button>
										</>
									)
								: loading ? '正在搜索…' : `没有找到与“${trimmedQuery}”匹配的条目。`}
						</div>
					)}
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
						{trimmedQuery && loading ? 'SEARCHING...' : 'KAIROPEDIA · ⌘K'}
					</span>
				</CommandFooter>
			</CommandDialog>
		</>
	)
}
