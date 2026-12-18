import {
	Button,
	Select,
	SelectItem,
	SelectPopup,
	SelectTrigger,
	SelectValue,
} from '@kairopedia/ui'
import { useRef } from 'react'

import { PAGE_SIZE } from '@/lib/catalog-results'

export function useResultPage<T>(rows: T[], params: URLSearchParams, update: (change: { page: null | string }) => void) {
	const topRef = useRef<HTMLDivElement>(null)
	const pages = Math.ceil(rows.length / PAGE_SIZE)
	const requested = Number(params.get('page'))
	const page = Number.isInteger(requested) && requested > 0 && requested <= pages ? requested : 1
	const start = (page - 1) * PAGE_SIZE
	const pageItems = Array.from({ length: pages }, (_, i) => ({
		label: `${i + 1} / ${pages}`,
		value: String(i + 1),
	}))

	function goToPage(next: number) {
		update({ page: next === 1 ? null : String(next) })
		topRef.current?.focus({ preventScroll: true })
		topRef.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' })
	}

	const controls = pages > 1 && (
		<div className="flex items-center justify-center gap-3">
			<Button disabled={page === 1} onClick={() => goToPage(page - 1)} size="sm" variant="outline">上一页</Button>
			<Select
				items={pageItems}
				onValueChange={value => value && goToPage(Number(value))}
				value={String(page)}
			>
				<SelectTrigger aria-label="结果页码" className="h-8 w-auto min-w-22 px-2.5 font-pixel-en text-xs tabular-nums">
					<SelectValue />
				</SelectTrigger>
				<SelectPopup align="center">
					{pageItems.map(item => (
						<SelectItem className="font-pixel-en tabular-nums" key={item.value} value={item.value}>
							{item.label}
						</SelectItem>
					))}
				</SelectPopup>
			</Select>
			<Button disabled={page === pages} onClick={() => goToPage(page + 1)} size="sm" variant="outline">下一页</Button>
		</div>
	)
	return {
		bottom: controls,
		top: controls && (
			<div className="scroll-mt-16" ref={topRef} tabIndex={-1}>
				{controls}
				<p aria-live="polite" className="sr-only">{`第 ${page} 页，共 ${pages} 页`}</p>
			</div>
		),
		visible: rows.slice(start, start + PAGE_SIZE),
	}
}
