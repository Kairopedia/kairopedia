import type { SourceSite } from '@/lib/source-sites'

import { cn, PixelArrowUpRightIcon } from '@kairopedia/ui'

export function SourceList({ className, sites }: { className?: string, sites: SourceSite[] }) {
	return (
		<details className={cn('text-xs text-kairo-ink-muted', className)}>
			<summary className="
				cursor-pointer
				hover:text-kairo-ink
			"
			>
				参考资料 ·
				{' '}
				{sites.reduce((count, site) => count + site.pages.length, 0)}
				{' '}
				个页面
			</summary>
			<dl className="mt-2 space-y-1.5">
				{sites.map(({ host, pages }) => (
					<div className="flex flex-wrap gap-x-3 gap-y-1" key={host}>
						<dt className="text-kairo-ink">{host}</dt>
						{pages.map(({ href, label }) => (
							<dd key={href}>
								<a className="inline-flex items-center gap-1 wrap-break-word" href={href} rel="noreferrer" target="_blank">
									{label}
									<PixelArrowUpRightIcon className="size-3 shrink-0" />
								</a>
							</dd>
						))}
					</div>
				))}
			</dl>
		</details>
	)
}
