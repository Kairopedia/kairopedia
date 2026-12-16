import type { BadgeProps } from '@kairopedia/ui'

import { Badge, PixelArrowRightIcon } from '@kairopedia/ui'

export interface FeedItem {
	badgeVariant: NonNullable<BadgeProps['variant']>
	category: 'devlog' | 'news' | 'update'
	dateLabel: string
	href: string
	kind: string
	subject: string
	summary?: string
	title: string
}

interface RecentFeedProps {
	items: FeedItem[]
	totalDevlogCount: number
	totalNewsCount: number
}

export function RecentFeed({ items, totalDevlogCount, totalNewsCount }: RecentFeedProps) {
	const latest = items[0]
	if (!latest) {
		return null
	}

	const headline = latest.subject === 'Kairopedia'
		? latest.title
		: `${latest.subject} · ${latest.title}`

	return (
		<section
			className="
				flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-[6px] border border-kairo-border-hairline bg-kairo-paper/85
				px-3 py-2
			"
			aria-label="最新动态"
		>
			<a
				className="
					group flex min-w-0 flex-1 items-center gap-2 text-kairo-ink no-underline
					hover:no-underline
				"
				href={latest.href}
			>
				<Badge className="shrink-0 px-1.5 py-0.5 text-[10px]" variant={latest.badgeVariant}>
					{latest.kind}
				</Badge>
				<span className="
					truncate text-xs font-medium text-kairo-ink transition-colors
					group-hover:text-kairo-amber-deep
				"
				>
					{headline}
				</span>
				<span className="
					hidden shrink-0 font-pixel-en text-[10px] leading-none text-kairo-ink-muted
					sm:inline
				"
				>
					{latest.dateLabel}
				</span>
			</a>

			{(totalNewsCount > 0 || totalDevlogCount > 0) && (
				<div className="flex shrink-0 items-center gap-3">
					{totalNewsCount > 0 && (
						<a
							className="
								inline-flex items-center gap-1 font-pixel text-xs text-kairo-sky-deep no-underline transition-colors
								hover:text-kairo-ink hover:underline
							"
							href="/news"
						>
							<span>游戏资讯</span>
							<PixelArrowRightIcon className="size-3" />
						</a>
					)}
					{totalDevlogCount > 0 && (
						<a
							className="
								inline-flex items-center gap-1 font-pixel text-xs text-kairo-violet-deep no-underline transition-colors
								hover:text-kairo-ink hover:underline
							"
							href="/devlog"
						>
							<span>Devlog</span>
							<PixelArrowRightIcon className="size-3" />
						</a>
					)}
				</div>
			)}
		</section>
	)
}
