import type { BadgeProps } from '@kairopedia/ui'

import { Badge, PixelArrowRightIcon } from '@kairopedia/ui'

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
	const visibleItems = items.slice(0, 3)
	if (visibleItems.length === 0) {
		return null
	}

	return (
		<section aria-label="最新动态" className="space-y-2">
			<div className="flex items-center justify-between gap-2">
				<div className="inline-flex items-center gap-1.5">
					<span aria-hidden="true" className="size-1.5 bg-kairo-amber" />
					<h2 className="font-pixel text-xs text-kairo-ink-muted">最新动态</h2>
				</div>

				{totalNewsCount > 0 && (
					<a
						className="
							inline-flex items-center gap-1 font-pixel text-xs text-kairo-amber-deep no-underline transition-colors
							hover:text-kairo-ink hover:underline
						"
						href="/news"
					>
						<span>全部资讯</span>
						<PixelArrowRightIcon className="size-3" />
					</a>
				)}
			</div>

			<div className="
				-mx-4 no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1
				sm:mx-0 sm:px-0
				md:grid md:grid-cols-3 md:overflow-visible md:pb-0
			"
			>
				{visibleItems.map(item => (
					<a
						className="
							group flex w-[252px] shrink-0 pixel-window-hover snap-start flex-col gap-1 bg-kairo-paper px-3
							py-2.5 no-underline
							hover:no-underline
							md:w-auto
						"
						href={item.href}
						key={`${item.category}:${item.href}:${item.kind}`}
					>
						<div className="flex items-center justify-between gap-2">
							<div className="flex min-w-0 items-center gap-1.5">
								<Badge className="px-1.5 py-0.5 text-[10px]" variant={item.badgeVariant}>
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
						<p className="truncate text-[11px] text-kairo-ink-muted">
							{item.title}
						</p>
					</a>
				))}
			</div>
		</section>
	)
}
