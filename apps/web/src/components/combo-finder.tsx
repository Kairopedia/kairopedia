import type { AccentColor, ComboRating } from '@kairopedia/schema'
import type { BadgeProps } from '@kairopedia/ui'

import {
	Badge,
	Button,
	Card,
	CardContent,
	CardFooter,
	Empty,
	EmptyAction,
	EmptyDescription,
	EmptyTitle,
	Input,
	InputAddon,
	InputGroup,
	PixelCheckIcon,
	PixelCloseIcon,
	PixelSearchIcon,
	Separator,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
	Tabs,
	TabsList,
	TabsTab,
} from '@kairopedia/ui'
import { useMemo, useState, useSyncExternalStore } from 'react'

import { ACCENT_STYLE } from '@/lib/i18n'

export interface ComboItemRefView {
	id: string
	key: string
	label: string
	type: string
	typeLabel: string
}

export interface ComboEntryView {
	bonus: string
	id: string
	items: ComboItemRefView[]
	name: string
	rating: ComboRating
	source?: string
	verified: boolean
}

export interface ElementGroupView {
	items: ComboItemRefView[]
	type: string
	typeLabel: string
}

interface ComboFinderProps {
	accent?: AccentColor
	combos: ComboEntryView[]
	elementGroups: ElementGroupView[]
	gameName: string
}

const RATING_META: Record<ComboRating, { badgeVariant: NonNullable<BadgeProps['variant']>, label: string, symbol: string }> = {
	bad: {
		badgeVariant: 'default',
		label: '不佳',
		symbol: '×',
	},
	good: {
		badgeVariant: 'emerald',
		label: '不错',
		symbol: '○',
	},
	great: {
		badgeVariant: 'amber',
		label: '杰作',
		symbol: '◎',
	},
	normal: {
		badgeVariant: 'sky',
		label: '普通',
		symbol: '△',
	},
}

const RATING_FILTERS: ('all' | ComboRating)[] = ['all', 'great', 'good', 'normal', 'bad']

function subscribeElementParam(onStoreChange: () => void) {
	window.addEventListener('popstate', onStoreChange)
	return () => window.removeEventListener('popstate', onStoreChange)
}

function getElementParamSnapshot(): null | string {
	return new URLSearchParams(window.location.search).get('element')
}

function getServerElementParamSnapshot(): null {
	return null
}

export function ComboFinder({ accent = 'amber', combos, elementGroups, gameName }: ComboFinderProps) {
	const [query, setQuery] = useState('')
	const [rating, setRating] = useState<'all' | ComboRating>('all')
	const urlElementKey = useSyncExternalStore(
		subscribeElementParam,
		getElementParamSnapshot,
		getServerElementParamSnapshot,
	)
	const [overrideElementKey, setOverrideElementKey] = useState<null | string | undefined>(undefined)
	const selectedElementKey = overrideElementKey === undefined ? urlElementKey : overrideElementKey
	const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')

	const accentStyle = ACCENT_STYLE[accent]

	function selectElement(nextKey: null | string) {
		setOverrideElementKey(nextKey)
		const url = new URL(window.location.href)
		if (nextKey) {
			url.searchParams.set('element', nextKey)
		}
		else {
			url.searchParams.delete('element')
		}
		window.history.replaceState(null, '', url)
	}

	function resetAll() {
		setQuery('')
		setRating('all')
		selectElement(null)
	}

	const selectedElement = useMemo(() => {
		if (!selectedElementKey) {
			return null
		}
		for (const group of elementGroups) {
			const match = group.items.find(item => item.key === selectedElementKey)
			if (match) {
				return match
			}
		}
		return null
	}, [elementGroups, selectedElementKey])

	const filtered = useMemo(() => {
		const keyword = query.trim().toLowerCase()
		return combos.filter((combo) => {
			if (rating !== 'all' && combo.rating !== rating) {
				return false
			}
			if (selectedElementKey && !combo.items.some(item => item.key === selectedElementKey)) {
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
	}, [combos, query, rating, selectedElementKey])

	return (
		<section className="space-y-5">
			<Card>
				<CardContent className="space-y-4">
					<div className="
						flex flex-col gap-3
						md:flex-row md:items-center md:justify-between
					"
					>
						<InputGroup className="
							w-full
							md:max-w-xs
						"
						>
							<InputAddon>
								<PixelSearchIcon className="size-3.5" />
							</InputAddon>
							<Input
								aria-label={`搜索 ${gameName} 组合`}
								className="pl-0"
								onChange={event => setQuery(event.target.value)}
								placeholder="筛要素、组合或效果..."
								type="search"
								value={query}
							/>
						</InputGroup>

						<div className="flex flex-wrap items-center gap-1.5">
							{RATING_FILTERS.map((option) => {
								const active = rating === option
								const label = option === 'all'
									? '全部'
									: `${RATING_META[option].symbol} ${RATING_META[option].label}`
								return (
									<Button
										key={option}
										onClick={() => setRating(option)}
										size="xs"
										variant={active ? accentStyle.buttonVariant : 'outline'}
									>
										{label}
									</Button>
								)
							})}
						</div>
					</div>

					{elementGroups.length > 0 && (
						<>
							<Separator dashed />
							<div className="space-y-2.5">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<span className="font-pixel text-xs text-kairo-ink">
										按元素反查
									</span>
									{selectedElement && (
										<Button
											onClick={() => selectElement(null)}
											size="xs"
											variant={accentStyle.buttonVariant}
										>
											<span>
												反查中：
												{selectedElement.label}
											</span>
											<PixelCloseIcon className="size-3" />
										</Button>
									)}
								</div>

								<div className="space-y-2.5">
									{elementGroups.map(group => (
										<div className="flex flex-wrap items-center gap-x-2 gap-y-2.5" key={group.type}>
											<span className="mr-1 font-pixel text-xs text-kairo-ink-muted">
												{group.typeLabel}
											</span>
											{group.items.map((item) => {
												const active = selectedElementKey === item.key
												return (
													<Button
														className="font-sans text-xs"
														key={item.key}
														onClick={() => selectElement(active ? null : item.key)}
														size="xs"
														variant={active ? accentStyle.buttonVariant : 'outline'}
													>
														{item.label}
													</Button>
												)
											})}
										</div>
									))}
								</div>
							</div>
						</>
					)}
				</CardContent>
			</Card>

			<div className="flex items-center justify-between gap-3">
				<p className="font-pixel-en text-xs text-kairo-ink-muted">
					{filtered.length}
					{' / '}
					{combos.length}
					<span className="ml-1 font-pixel">条相性</span>
				</p>

				<Tabs
					className="gap-0"
					onValueChange={value => setViewMode(value as 'cards' | 'table')}
					value={viewMode}
				>
					<TabsList variant="segmented">
						<TabsTab className="px-2.5 py-1" value="cards" variant="segmented">
							卡片
						</TabsTab>
						<TabsTab className="px-2.5 py-1" value="table" variant="segmented">
							表格
						</TabsTab>
					</TabsList>
				</Tabs>
			</div>

			{filtered.length === 0
				? (
						<Empty>
							<EmptyTitle>没有找到符合条件的相性组合</EmptyTitle>
							<EmptyDescription>尝试切换评级筛选或清空当前反查要素。</EmptyDescription>
							<EmptyAction>
								<Button onClick={resetAll} size="sm" variant={accentStyle.buttonVariant}>
									重置筛选
								</Button>
							</EmptyAction>
						</Empty>
					)
				: viewMode === 'table'
					? (
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>组合要素</TableHead>
										<TableHead>评级</TableHead>
										<TableHead>效果说明</TableHead>
										<TableHead>状态</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{filtered.map((combo) => {
										const meta = RATING_META[combo.rating]
										return (
											<TableRow key={combo.id}>
												<TableCell>
													<div className="flex flex-wrap items-center gap-1.5">
														{combo.items.map((item, index) => (
															<span
																className="inline-flex items-center gap-1.5"
																key={`${combo.id}-${item.key}`}
															>
																{index > 0 && <span className="font-pixel-en text-[11px] text-kairo-ink-muted">+</span>}
																<Button
																	className="font-sans text-xs"
																	onClick={() => selectElement(selectedElementKey === item.key ? null : item.key)}
																	size="xs"
																	variant={selectedElementKey === item.key ? accentStyle.buttonVariant : 'outline'}
																>
																	{item.label}
																</Button>
															</span>
														))}
													</div>
												</TableCell>
												<TableCell>
													<Badge variant={meta.badgeVariant}>
														<span>{meta.symbol}</span>
														<span>{meta.label}</span>
													</Badge>
												</TableCell>
												<TableCell className="text-kairo-ink-muted">
													{combo.bonus || '—'}
												</TableCell>
												<TableCell className="font-pixel text-xs text-kairo-ink-muted">
													{combo.verified ? '✓ 已实测' : '○ 待核对'}
												</TableCell>
											</TableRow>
										)
									})}
								</TableBody>
							</Table>
						)
					: (
							<div className="
								grid gap-4
								sm:grid-cols-2
							"
							>
								{filtered.map((combo) => {
									const meta = RATING_META[combo.rating]
									return (
										<Card key={combo.id} interactive>
											<CardContent className="flex flex-1 flex-col">
												<div className="flex items-start justify-between gap-2">
													<div className="space-y-2">
														{combo.name && (
															<h2 className="text-sm font-semibold text-kairo-ink">{combo.name}</h2>
														)}
														<div className="flex flex-wrap items-center gap-x-1.5 gap-y-2.5">
															{combo.items.map((item, index) => (
																<span
																	className="inline-flex items-center gap-1.5"
																	key={`${combo.id}-${item.key}`}
																>
																	{index > 0 && <span className="font-pixel-en text-[11px] text-kairo-ink-muted">+</span>}
																	<Button
																		className="font-sans text-xs"
																		onClick={() => selectElement(selectedElementKey === item.key ? null : item.key)}
																		size="xs"
																		title={`点击反查包含「${item.label}」的组合`}
																		variant={selectedElementKey === item.key ? accentStyle.buttonVariant : 'outline'}
																	>
																		{item.label}
																	</Button>
																</span>
															))}
														</div>
													</div>

													<Badge variant={meta.badgeVariant}>
														<span>{meta.symbol}</span>
														<span>{meta.label}</span>
													</Badge>
												</div>

												{combo.bonus && (
													<p className="mt-3 flex-1 text-xs/5 text-kairo-ink-muted">{combo.bonus}</p>
												)}
											</CardContent>

											<CardFooter className="font-pixel text-xs text-kairo-ink-muted">
												<span className={`
													inline-flex items-center gap-1
													${combo.verified ? 'text-kairo-emerald-deep' : ''}
												`}
												>
													{combo.verified && <PixelCheckIcon className="size-3.5 text-kairo-emerald-deep" />}
													{combo.verified ? '已实测' : '○ 待核对'}
												</span>
												<span>
													{combo.items.length}
													{' 要素'}
												</span>
											</CardFooter>
										</Card>
									)
								})}
							</div>
						)}
		</section>
	)
}
