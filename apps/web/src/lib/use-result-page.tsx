import { Button } from '@kairopedia/ui'
import { useRef } from 'react'

import { PAGE_SIZE } from '@/lib/catalog-results'

export function useResultPage<T>(rows: T[], params: URLSearchParams, update: (change: { page: null | string }) => void) {
	const topRef = useRef<HTMLDivElement>(null)
	const pages = Math.ceil(rows.length / PAGE_SIZE)
	const requested = Number(params.get('page'))
	const page = Number.isInteger(requested) && requested > 0 && requested <= pages ? requested : 1
	const start = (page - 1) * PAGE_SIZE

	function goToPage(next: number) {
		update({ page: next === 1 ? null : String(next) })
		topRef.current?.focus({ preventScroll: true })
		topRef.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' })
	}

	const controls = pages > 1 && (
		<div className="flex items-center justify-center gap-3">
			<Button disabled={page === 1} onClick={() => goToPage(page - 1)} size="sm" variant="outline">上一页</Button>
			<select aria-label="结果页码" className="h-9 bg-kairo-paper text-sm tabular-nums" onChange={event => goToPage(Number(event.target.value))} value={page}>
				{Array.from({ length: pages }, (_, i) => <option key={i} value={i + 1}>{`${i + 1} / ${pages}`}</option>)}
			</select>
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
