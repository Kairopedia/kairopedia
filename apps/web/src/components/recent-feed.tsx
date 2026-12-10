import type { BadgeProps } from '@kairopedia/ui'

import {
	Badge,
	Card,
	CardContent,
	CardFooter,
	PixelArrowRightIcon,
	Tabs,
	TabsList,
	TabsTab,
} from '@kairopedia/ui'
import { useState } from 'react'

export interface FeedItem {
	badgeVariant: NonNullable<BadgeProps['variant']>
	category: 'news' | 'update'
	dateLabel: string
	href: string
	kind: string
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
		<Card>
			<CardContent className="space-y-2 pb-2">
				<div className="flex items-end justify-between gap-2 pb-1">
					<div>
						<p className="font-pixel-en text-[11px] text-kairo-amber-deep">
							UPDATES &amp; NEWS
						</p>
						<h2 className="mt-0.5 font-pixel text-lg/snug text-kairo-ink">
							资讯与更新
						</h2>
					</div>

					<Tabs
						className="gap-0"
						onValueChange={value => setTab(value as 'all' | 'news')}
						value={tab}
					>
						<TabsList variant="segmented">
							<TabsTab className="px-2 py-1" value="all" variant="segmented">
								全部
							</TabsTab>
							<TabsTab className="px-2 py-1" value="news" variant="segmented">
								资讯
							</TabsTab>
						</TabsList>
					</Tabs>
				</div>

				{visibleItems.length === 0
					? (
							<p className="py-6 text-center font-pixel text-xs text-kairo-ink-muted">
								暂无资讯。
							</p>
						)
					: (
							<ul className="divide-y divide-kairo-border-hairline/80">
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
													<Badge className="px-1.5 py-0.5" variant={item.badgeVariant}>
														{item.kind}
													</Badge>
													<span className="
														truncate text-xs font-medium text-kairo-ink transition-colors
														group-hover:text-kairo-amber-deep
													"
													>
														{item.subject}
													</span>
												</div>
												<span className="shrink-0 font-pixel-en text-[10px] leading-none text-kairo-ink-muted">
													{item.dateLabel}
												</span>
											</div>
											<p className="line-clamp-1 text-xs/snug text-kairo-ink-muted">
												{item.title}
											</p>
											{tab === 'news' && item.summary && (
												<p className="line-clamp-2 text-[11px]/relaxed text-kairo-ink-muted/90">
													{item.summary}
												</p>
											)}
										</a>
									</li>
								))}
							</ul>
						)}
			</CardContent>

			{totalNewsCount > 0 && (
				<CardFooter className="justify-end">
					<a
						className="
							inline-flex items-center gap-1 font-pixel text-xs text-kairo-amber-deep no-underline
							hover:text-kairo-ink hover:underline
						"
						href="/news"
					>
						<span>全部资讯</span>
						<PixelArrowRightIcon className="size-3.5" />
					</a>
				</CardFooter>
			)}
		</Card>
	)
}
