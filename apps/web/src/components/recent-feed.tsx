import { useState } from 'react'

export interface FeedItem {
	category: 'news' | 'update'
	dateLabel: string
	href: string
	kind: string
	kindClass: string
	subject: string
	summary?: string
	title: string
}

interface RecentFeedProps {
	items: FeedItem[]
	totalNewsCount: number
}

export function RecentFeed({ items, totalNewsCount }: RecentFeedProps) {
	const [tab, setTab] = useState<'all' | 'news'>('all')

	const visibleItems = tab === 'news'
		? items.filter(item => item.category === 'news')
		: items.slice(0, 6)

	return (
		<section className="rounded-xl border border-border bg-popover p-4 field-card">
			<div className="flex items-end justify-between gap-2 pb-2">
				<div>
					<p className="font-pixel-en text-[11px] text-highlight-strong">
						UPDATES &amp; NEWS
					</p>
					<h2 className="mt-0.5 font-pixel text-lg/snug text-foreground">
						资讯与更新
					</h2>
				</div>

				<div className="inline-flex rounded-lg border border-border bg-background p-0.5">
					<button
						className={
							tab === 'all'
								? 'cursor-pointer rounded-md bg-foreground px-2 py-0.5 font-pixel text-xs leading-none text-popover'
								: `
									cursor-pointer rounded-md px-2 py-0.5 font-pixel text-xs leading-none text-muted-foreground transition-colors
									hover:text-foreground
								`
						}
						onClick={() => setTab('all')}
						type="button"
					>
						全部
					</button>
					<button
						className={
							tab === 'news'
								? 'cursor-pointer rounded-md bg-foreground px-2 py-0.5 font-pixel text-xs leading-none text-popover'
								: `
									cursor-pointer rounded-md px-2 py-0.5 font-pixel text-xs leading-none text-muted-foreground transition-colors
									hover:text-foreground
								`
						}
						onClick={() => setTab('news')}
						type="button"
					>
						资讯
					</button>
				</div>
			</div>

			{visibleItems.length === 0
				? (
						<p className="py-6 text-center text-xs text-muted-foreground">暂无资讯。</p>
					)
				: (
						<ul className="divide-y divide-border">
							{visibleItems.map(item => (
								<li key={`${item.category}:${item.href}:${item.kind}`}>
									<a
										className="
											group block space-y-1.5 py-2.5 no-underline transition-colors
											hover:no-underline
										"
										href={item.href}
									>
										<div className="flex items-center justify-between gap-2">
											<div className="flex min-w-0 items-center gap-1.5">
												<span className={`
													shrink-0 rounded-sm border px-1.5 py-0.5 font-pixel text-xs leading-none
													${item.kindClass}
												`}
												>
													{item.kind}
												</span>
												<span className="
													truncate text-xs font-medium text-foreground transition-colors
													group-hover:text-highlight-strong
												"
												>
													{item.subject}
												</span>
											</div>
											<span className="shrink-0 font-pixel-en text-[11px] leading-none text-muted-foreground">
												{item.dateLabel}
											</span>
										</div>
										<p className="line-clamp-1 text-xs/snug text-muted-foreground">
											{item.title}
										</p>
										{tab === 'news' && item.summary && (
											<p className="line-clamp-2 text-[11px]/relaxed text-muted-foreground/85">
												{item.summary}
											</p>
										)}
									</a>
								</li>
							))}
						</ul>
					)}

			{totalNewsCount > 0 && (
				<div className="mt-2 flex justify-end border-t border-border pt-2.5">
					<a
						className="
							font-pixel text-xs text-highlight-strong no-underline
							hover:underline
						"
						href="/news"
					>
						全部资讯 →
					</a>
				</div>
			)}
		</section>
	)
}
