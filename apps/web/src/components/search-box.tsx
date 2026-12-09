import { useEffect, useRef, useState } from 'react'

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

export function SearchBox() {
	const [query, setQuery] = useState('')
	const [results, setResults] = useState<PagefindResultData[]>([])
	const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle')
	const pagefindRef = useRef<null | PagefindModule>(null)

	const trimmedQuery = query.trim()

	useEffect(() => {
		if (!trimmedQuery) {
			return
		}

		let cancelled = false

		async function runSearch() {
			try {
				if (!pagefindRef.current) {
					setStatus('loading')
					const moduleUrl = '/pagefind/pagefind.js'
					const loaded = (await import(/* @vite-ignore */ moduleUrl)) as PagefindModule
					if (loaded.init) {
						await loaded.init()
					}
					pagefindRef.current = loaded
					setStatus('ready')
				}

				const search = await pagefindRef.current.search(trimmedQuery)
				const resolved = await Promise.all(
					search.results.slice(0, 6).map(async item => item.data()),
				)
				if (!cancelled) {
					setResults(resolved)
				}
			}
			catch {
				if (!cancelled) {
					setStatus('unavailable')
					setResults([])
				}
			}
		}

		void runSearch()

		return () => {
			cancelled = true
		}
	}, [trimmedQuery])

	const visibleResults = trimmedQuery ? results : []

	return (
		<div className="relative w-full max-w-md">
			<input
				className="
					w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm shadow-xs outline-none
					focus:border-amber-600
				"
				aria-label="全站搜索"
				onChange={event => setQuery(event.target.value)}
				placeholder="搜索游戏、组合或攻略..."
				type="search"
				value={query}
			/>
			{query.trim() && status === 'unavailable' && (
				<p className="mt-2 text-xs text-stone-500">
					开发模式下暂未生成 Pagefind 索引，执行
					{' '}
					<code>pnpm build</code>
					{' '}
					后即可启用全站搜索。
				</p>
			)}
			{visibleResults.length > 0 && (
				<ul className="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white shadow-sm">
					{visibleResults.map(item => (
						<li className="p-3" key={item.url}>
							<a className="block text-sm font-semibold text-stone-900" href={item.url}>
								{item.meta?.title ?? item.url}
							</a>
							<p className="mt-1 line-clamp-2 text-xs text-stone-500">
								{item.excerpt.replaceAll(/<[^>]+>/g, '')}
							</p>
						</li>
					))}
				</ul>
			)}
		</div>
	)
}
