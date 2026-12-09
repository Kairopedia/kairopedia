import type { ComboRating } from '@kairopedia/schema'

import { useMemo, useState } from 'react'

export interface ComboEntryView {
	bonus: string
	id: string
	items: {
		id: string
		label: string
		type: string
		typeLabel: string
	}[]
	name: string
	rating: ComboRating
	source?: string
	verified: boolean
}

interface ComboFinderProps {
	combos: ComboEntryView[]
	gameName: string
}

const RATING_META: Record<ComboRating, { badgeClass: string, label: string }> = {
	bad: { badgeClass: 'bg-stone-200 text-stone-700', label: '不佳' },
	good: { badgeClass: 'bg-emerald-100 text-emerald-800', label: '不错' },
	great: { badgeClass: 'bg-amber-100 text-amber-900', label: '杰作' },
	normal: { badgeClass: 'bg-sky-100 text-sky-800', label: '普通' },
}

const RATING_FILTERS: ('all' | ComboRating)[] = ['all', 'great', 'good', 'normal', 'bad']

export function ComboFinder({ combos, gameName }: ComboFinderProps) {
	const [query, setQuery] = useState('')
	const [rating, setRating] = useState<'all' | ComboRating>('all')

	const filtered = useMemo(() => {
		const keyword = query.trim().toLowerCase()
		return combos.filter((combo) => {
			if (rating !== 'all' && combo.rating !== rating) {
				return false
			}
			if (!keyword) {
				return true
			}
			const haystack = [
				combo.name,
				combo.bonus,
				...combo.items.flatMap(item => [item.label, item.id, item.typeLabel]),
			]
				.join(' ')
				.toLowerCase()
			return haystack.includes(keyword)
		})
	}, [combos, query, rating])

	return (
		<section className="space-y-4">
			<div className="
				flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4
				sm:flex-row sm:items-center sm:justify-between
			"
			>
				<input
					className="
						w-full rounded-lg border border-stone-300 px-3 py-2 text-sm outline-none
						focus:border-amber-600
						sm:max-w-xs
					"
					aria-label={`搜索 ${gameName} 组合`}
					onChange={event => setQuery(event.target.value)}
					placeholder="搜索类型、主题或效果..."
					type="search"
					value={query}
				/>
				<div className="flex flex-wrap items-center gap-2">
					{RATING_FILTERS.map((option) => {
						const active = rating === option
						const label = option === 'all' ? '全部' : RATING_META[option].label
						return (
							<button
								className={
									active
										? 'rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white'
										: `
											rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700
											hover:bg-stone-100
										`
								}
								key={option}
								onClick={() => setRating(option)}
								type="button"
							>
								{label}
							</button>
						)
					})}
				</div>
			</div>

			<p className="text-xs text-stone-500">
				共匹配
				{' '}
				{filtered.length}
				{' '}
				/
				{' '}
				{combos.length}
				{' '}
				条组合
			</p>

			{filtered.length === 0
				? (
						<div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
							没有找到符合条件的组合。
						</div>
					)
				: (
						<div className="
							grid gap-3
							sm:grid-cols-2
						"
						>
							{filtered.map((combo) => {
								const meta = RATING_META[combo.rating]
								return (
									<article
										className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
										key={combo.id}
									>
										<div className="flex items-start justify-between gap-2">
											<div className="flex flex-wrap items-center gap-1.5">
												{combo.items.map((item, index) => (
													<span className="inline-flex items-center gap-1" key={`${combo.id}-${item.type}-${item.id}`}>
														{index > 0 && <span className="text-stone-400">+</span>}
														<span className="rounded-md bg-stone-100 px-2 py-0.5 text-sm font-medium text-stone-900">
															{item.label}
														</span>
													</span>
												))}
											</div>
											<span className={`
												shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold
												${meta.badgeClass}
											`}
											>
												{meta.label}
											</span>
										</div>

										{combo.bonus && (
											<p className="mt-2 text-sm text-stone-600">{combo.bonus}</p>
										)}

										<div className="mt-3 flex items-center justify-between gap-2 text-xs text-stone-400">
											<span>{combo.verified ? '已实测验证' : '待实测验证'}</span>
											{combo.source && <span>{combo.source}</span>}
										</div>
									</article>
								)
							})}
						</div>
					)}
		</section>
	)
}
