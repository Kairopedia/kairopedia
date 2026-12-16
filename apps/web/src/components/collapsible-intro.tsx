import {
	Button,
	PixelChevronDownIcon,
	PixelChevronUpIcon,
	Separator,
} from '@kairopedia/ui'
import { useState } from 'react'

interface CollapsibleIntroProps {
	copyright: string
	sourceLabel: string
	text: string
}

export function CollapsibleIntro({ copyright, sourceLabel, text }: CollapsibleIntroProps) {
	const isLong = text.length > 180 || text.split('\n').length > 4
	const [expanded, setExpanded] = useState(false)
	const isCollapsed = isLong && !expanded

	return (
		<div className="space-y-3">
			<div className="relative">
				<div
					className={isCollapsed
						? 'max-h-36 space-y-2.5 overflow-hidden text-sm/relaxed whitespace-pre-line text-kairo-ink'
						: 'space-y-2.5 text-sm/relaxed whitespace-pre-line text-kairo-ink'}
				>
					{text}
				</div>
				{isCollapsed && (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-kairo-paper via-kairo-paper/85 to-transparent"
					/>
				)}
			</div>

			{isLong && (
				<div>
					<Button
						aria-expanded={expanded}
						onClick={() => setExpanded(prev => !prev)}
						size="xs"
						variant="ghost"
					>
						<span>{expanded ? '收起简介' : '展开全部简介'}</span>
						{expanded
							? <PixelChevronUpIcon className="size-3.5" />
							: <PixelChevronDownIcon className="size-3.5" />}
					</Button>
				</div>
			)}

			<Separator dashed />

			<p className="text-[11px] text-kairo-ink-muted">
				官方简介摘自
				{' '}
				{sourceLabel}
				{' '}
				公开页面，版权归原权利方（
				{copyright}
				）所有，不适用本站 CC BY-SA 4.0 数据许可。
			</p>
		</div>
	)
}
