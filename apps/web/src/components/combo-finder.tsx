import type { AccentColor, ComboRating } from '@kairopedia/schema'
import type { BadgeProps } from '@kairopedia/ui'

import type { CatalogIcon } from '@/lib/catalog-icon'
import type { PageRows } from '@/lib/page-rows'

import {
	ACCENT_STYLE,
	Badge,
	Button,
	buttonVariants,
	Card,
	CardContent,
	Dialog,
	DialogBody,
	DialogClose,
	DialogHeader,
	DialogPopup,
	DialogTitle,
	DialogTrigger,
	Empty,
	EmptyAction,
	EmptyDescription,
	EmptyTitle,
	Input,
	InputAddon,
	InputGroup,
	PixelArrowRightIcon,
	PixelCloseIcon,
	PixelPlusIcon,
	PixelSearchIcon,
	PixelSlidersIcon,
	Select,
	SelectItem,
	SelectPopup,
	SelectTrigger,
	SelectValue,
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
import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { CatalogImage } from '@/components/catalog-image'
import { isPairTable } from '@/lib/catalog-results'
import { catalogSearch } from '@/lib/catalog-search'
import { COMBO_RATING_LABELS, COMBO_RATING_ORDER } from '@/lib/i18n'
import { unpackRows } from '@/lib/page-rows'
import { formatNumber } from '@/lib/site'
import { useCatalogFilters } from '@/lib/use-catalog-filters'
import { useResultPage } from '@/lib/use-result-page'

export interface ComboItemRefView {
	id: string
	image?: CatalogIcon
	key: string
	label: string
	otherNames?: string
	type: string
	typeLabel: string
}

function ElementLabel({ item }: { item: ComboItemRefView }) {
	return (
		<>
			{item.image && <CatalogImage image={item.image} />}
			{item.label}
		</>
	)
}

export interface ComboEntryView {
	bonus?: string
	firstConnector?: string
	id: string
	items: ComboItemRefView[]
	name?: string
	note?: string
	/** What else fits the place of each item, in the same order. */
	others?: ComboItemRefView[][]
	/** Set when the planner can put the whole combo on a map. */
	placeable?: true
	rating: ComboRating
}

export interface ElementGroupView {
	items: ComboItemRefView[]
	type: string
	typeLabel: string
}

interface ComboFinderProps {
	accent?: AccentColor
	bonuses: string[]
	catalogPath: string
	combos: PageRows<Omit<ComboEntryView, 'bonus' | 'items' | 'others'> & { bonus?: number, items: number[], others?: number[][] }>
	elementGroups: ElementGroupView[]
	gameName: string
	/** Prefix of the planner links, which end in the combo's ID. */
	plannerPath: string
	ratingLabels: Record<ComboRating, string>
}

type ButtonVariant = (typeof ACCENT_STYLE)[AccentColor]['buttonVariant']

/** Everything that fits each place of a combo. */
function placesOf({ items, others }: ComboEntryView) {
	return items.map((item, i) => [item, ...others?.[i] ?? []])
}

/** Everything that goes with an element, in the places it leaves open. */
function partnersOf(combo: ComboEntryView, key: string) {
	const places = placesOf(combo)
	return places.flatMap((place, i) => place.some(item => item.key === key) ? places.toSpliced(i, 1).flat() : [])
}

const RATING_META: Record<ComboRating, { badgeVariant: NonNullable<BadgeProps['variant']>, symbol: string }> = {
	bad: {
		badgeVariant: 'default',
		symbol: '☓',
	},
	creative: {
		badgeVariant: 'violet',
		symbol: '☆',
	},
	good: {
		badgeVariant: 'emerald',
		symbol: '○',
	},
	great: {
		badgeVariant: 'amber',
		symbol: '◎',
	},
	normal: {
		badgeVariant: 'sky',
		symbol: '△',
	},
	poor: {
		badgeVariant: 'rose',
		symbol: '▽',
	},
}

function RatingBadge({ label, rating }: { label: string, rating: ComboRating }) {
	const meta = RATING_META[rating]
	return (
		<Badge variant={meta.badgeVariant}>
			{label === COMBO_RATING_LABELS[rating] && <span aria-hidden="true">{meta.symbol}</span>}
			<span>{label}</span>
		</Badge>
	)
}

const PICKER_BATCH = 36

function ElementPicker({ elementGroups, onSelect, selectedElementKey, title }: {
	elementGroups: ElementGroupView[]
	onSelect: (key: string) => void
	selectedElementKey: null | string
	title: string
}) {
	const [query, setQuery] = useState('')
	const [type, setType] = useState('')
	const [limit, setLimit] = useState(PICKER_BATCH)
	const resultsRef = useRef<HTMLDivElement>(null)
	const nextIndexRef = useRef<null | number>(null)
	const keyword = query.trim().toLowerCase()
	const search = catalogSearch(keyword)
	const matches = elementGroups.map(group => ({
		...group,
		items: group.items.filter(item => !keyword || search([item.label, item.otherNames, item.id, group.typeLabel])),
	}))
	const total = matches.reduce((sum, group) => sum + group.items.length, 0)
	const groups = matches.filter(group => (!type || group.type === type) && group.items.length > 0)
	const visible = groups.length > 1 && total > PICKER_BATCH ? 8 : limit
	const selected = groups.find(group => group.items.some(item => item.key === selectedElementKey))
	if (selected) {
		groups.unshift(...groups.splice(groups.indexOf(selected), 1))
		const index = selected.items.findIndex(item => item.key === selectedElementKey)
		selected.items.unshift(...selected.items.splice(index, 1))
	}

	function changeType(value: string) {
		setType(value)
		setLimit(PICKER_BATCH)
	}

	useLayoutEffect(() => {
		if (nextIndexRef.current !== null) {
			resultsRef.current?.querySelectorAll<HTMLButtonElement>('button[aria-current]')[nextIndexRef.current]?.focus()
			nextIndexRef.current = null
		}
	}, [type, limit])

	function showMore(group: ElementGroupView) {
		nextIndexRef.current = visible
		if (groups.length > 1) {
			changeType(group.type)
		}
		else {
			setLimit(limit + PICKER_BATCH)
		}
	}

	const typeItems = [
		{ label: `全部 (${formatNumber(total)})`, value: '' },
		...matches.map(group => ({ label: `${group.typeLabel} (${formatNumber(group.items.length)})`, value: group.type })),
	]

	return (
		<>
			<DialogHeader>
				<DialogTitle className="wrap-anywhere">{title}</DialogTitle>
			</DialogHeader>
			<div className="flex items-center gap-2 px-4 pt-4">
				<Input
					onChange={(event) => {
						setQuery(event.target.value)
						setLimit(PICKER_BATCH)
					}}
					aria-label="快速筛要素"
					className="min-w-0"
					placeholder="搜名称或类别"
					type="search"
					value={query}
				/>
				{matches.length > 1 && (
					<Select items={typeItems} onValueChange={value => changeType(value ?? '')} value={type}>
						<SelectTrigger aria-label="要素分类" className="w-auto max-w-[48%] shrink-0 px-2.5">
							<SelectValue />
						</SelectTrigger>
						<SelectPopup align="end" className="max-w-[calc(100vw-2rem)]">
							{typeItems.map(item => <SelectItem key={item.value || '__all__'} value={item.value}>{item.label}</SelectItem>)}
						</SelectPopup>
					</Select>
				)}
			</div>
			<DialogBody className="overflow-y-auto overscroll-contain" key={`${type}:${keyword}`} ref={resultsRef}>
				{groups.length === 0 && (
					<div className="my-auto text-center text-kairo-ink-muted" role="status">
						<p>{total ? '当前分类没有匹配的要素' : '没有匹配的要素'}</p>
						{total
							? (
									<Button onClick={() => changeType('')} variant="link">
										查看全部
										{formatNumber(total)}
										{' '}
										项匹配
									</Button>
								)
							: <Button onClick={() => setQuery('')} variant="link">清空关键词</Button>}
					</div>
				)}
				{groups.map(group => (
					<section key={group.type}>
						<h3 className="mb-2 font-pixel text-xs text-kairo-ink-muted">
							{group.typeLabel}
							{' '}
							·
							{' '}
							{formatNumber(group.items.length)}
						</h3>
						<div className="
							grid grid-cols-2 gap-1.5
							has-[img]:flex has-[img]:flex-wrap
							sm:grid-cols-3
							has-[img]:[&>button]:min-w-28 has-[img]:[&>button]:grow
						"
						>
							{group.items.slice(0, visible).map(item => (
								<DialogClose
									render={(
										<Button
											className="
												h-auto min-h-10 max-w-full bg-kairo-surface/45 p-1 font-sans leading-snug wrap-anywhere whitespace-normal text-kairo-ink
												hover:bg-kairo-surface-deep
												has-[img]:h-auto has-[img]:flex-col has-[img]:py-2
												aria-current:bg-kairo-amber-soft aria-current:ring-1 aria-current:ring-kairo-amber-deep
											"
											size="sm"
											variant="ghost"
										/>
									)}
									aria-current={item.key === selectedElementKey}
									key={item.key}
									onClick={() => onSelect(item.key)}
								>
									<ElementLabel item={item} />
								</DialogClose>
							))}
						</div>
						{group.items.length > visible && (
							<Button aria-label={`查看更多${group.typeLabel}`} className="mt-1 w-full font-sans" onClick={() => showMore(group)} variant="link">
								{groups.length > 1 ? `查看本类全部 ${formatNumber(group.items.length)} 项` : `显示更多（剩余 ${formatNumber(group.items.length - visible)}）`}
							</Button>
						)}
					</section>
				))}
			</DialogBody>
		</>
	)
}

interface ResultsProps {
	activeVariant: ButtonVariant
	combos: ComboEntryView[]
	onSelect: (key: null | string) => void
	ratingLabels: Record<ComboRating, string>
	selectedElementKey: null | string
}

/** One section per element of the grouping catalog, one line of partners per rating. */
function PairSections({ activeVariant, combos, group, onSelect, partnerOrder, ratingLabels, selectedElementKey }: ResultsProps & {
	group: ElementGroupView
	partnerOrder: Map<string, number>
}) {
	const sections = useMemo(() => {
		const partnersByElement = new Map<string, Map<ComboRating, ComboItemRefView[]>>()
		const notes = new Map<string, ComboEntryView[]>()
		for (const combo of combos) {
			const element = combo.items.find(item => item.type === group.type)
			const partner = combo.items.find(item => item.type !== group.type)
			if (!element || !partner) {
				continue
			}
			const byRating = partnersByElement.get(element.key) ?? new Map<ComboRating, ComboItemRefView[]>()
			partnersByElement.set(element.key, byRating)
			byRating.set(combo.rating, [...(byRating.get(combo.rating) ?? []), partner])
			if (combo.note) {
				notes.set(element.key, [...(notes.get(element.key) ?? []), combo])
			}
		}

		return group.items.flatMap((element) => {
			const byRating = partnersByElement.get(element.key)
			if (!byRating) {
				return []
			}
			const tiers = COMBO_RATING_ORDER.flatMap((rating) => {
				const partners = byRating.get(rating)
				return partners
					? { partners: partners.toSorted((a, b) => (partnerOrder.get(a.key) ?? 0) - (partnerOrder.get(b.key) ?? 0)), rating }
					: []
			})
			return { count: tiers.reduce((sum, tier) => sum + tier.partners.length, 0), element, notes: notes.get(element.key), tiers }
		})
	}, [combos, group, partnerOrder])

	return (
		<Card>
			<CardContent className="divide-y divide-dashed divide-kairo-border-hairline py-0">
				{sections.map(({ count, element, notes, tiers }) => {
					const active = selectedElementKey === element.key
					return (
						<section className="py-4" key={element.key}>
							<div className="flex items-center justify-between gap-2">
								<h2 className={active ? 'min-w-0' : '-ml-2 min-w-0'}>
									<Button
										className={`
											max-w-full font-pixel text-sm
											has-[img]:h-auto has-[img]:flex-col has-[img]:py-2
											${active ? '' : 'text-kairo-ink'}
										`}
										onClick={() => onSelect(active ? null : element.key)}
										size="xs"
										title={active ? '查看全部' : `只看「${element.label}」`}
										variant={active ? activeVariant : 'ghost'}
									>
										<ElementLabel item={element} />
									</Button>
								</h2>
								<Badge>{`${formatNumber(count)} 条`}</Badge>
							</div>

							<dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
								{tiers.map(({ partners, rating }) => (
									<Fragment key={rating}>
										<dt className="pt-0.5">
											<RatingBadge label={ratingLabels[rating]} rating={rating} />
										</dt>
										<dd className="flex flex-wrap gap-2">
											{partners.map(partner => (
												<Button
													className="
														min-h-7 max-w-full font-sans text-xs
														has-[img]:h-auto has-[img]:flex-col has-[img]:py-2
														max-sm:min-h-8
													"
													key={partner.key}
													onClick={() => onSelect(partner.key)}
													size="xs"
													title={`查看「${partner.label}」的全部相性`}
													variant="outline"
												>
													<ElementLabel item={partner} />
												</Button>
											))}
										</dd>
									</Fragment>
								))}
							</dl>
							{notes?.map((combo) => {
								const label = combo.items.map(item => item.label).join(' + ')
								return (
									<div className="mt-3 flex items-start gap-2 rounded-md bg-kairo-surface/50 p-2 text-xs/5 text-kairo-ink-muted" key={combo.id}>
										<p className="flex-1 wrap-anywhere">
											<strong>
												{label}
												：
											</strong>
											{combo.note}
										</p>
									</div>
								)
							})}
						</section>
					)
				})}
			</CardContent>
		</Card>
	)
}

/** One row per combo, for combos that carry a name, an effect, or more than two members. */
function ComboTable({ activeVariant, combos, linkClass, onSelect, plannerPath, ratingLabels, selectedElementKey, showRating }: ResultsProps & {
	linkClass: string
	plannerPath: string
	showRating: boolean
}) {
	return (
		<Table className="max-sm:block">
			<TableHeader className="max-sm:sr-only">
				<TableRow>
					<TableHead>组合要素</TableHead>
					{showRating && <TableHead>分类</TableHead>}
					<TableHead>效果说明</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody className="max-sm:block">
				{combos.map(combo => (
					<TableRow className="max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-start max-sm:gap-y-2 max-sm:p-3.5" key={combo.id}>
						<TableCell className={combo.name ? 'max-sm:contents' : 'max-sm:p-0'}>
							{combo.name && (
								<p className="
									self-center text-sm font-semibold wrap-anywhere text-kairo-ink
									sm:mb-1.5
								"
								>
									{combo.name}
								</p>
							)}
							<div className="
								col-span-full flex flex-wrap items-center gap-1.5
								lg:has-[img]:min-w-96
							"
							>
								{Array.from(Map.groupBy(combo.items, item => item.key).values(), (group, index) => {
									const item = group[0]!
									return (
										<span className="inline-flex max-w-full items-center gap-1.5" key={item.key}>
											{index === 1 && combo.firstConnector
												? <span className="shrink-0 text-xs font-semibold text-kairo-ink-muted">{combo.firstConnector}</span>
												: index > 0 && <PixelPlusIcon className="size-3 shrink-0 text-kairo-ink-muted" />}
											<Button
												className="
													min-w-0 shrink font-sans text-xs
													has-[img]:h-auto has-[img]:flex-col has-[img]:py-1.5
													max-sm:h-auto max-sm:min-h-8 max-sm:leading-snug max-sm:wrap-anywhere max-sm:whitespace-normal
													max-sm:has-[img]:px-1.5
												"
												onClick={() => onSelect(selectedElementKey === item.key ? null : item.key)}
												size="xs"
												variant={selectedElementKey === item.key ? activeVariant : 'outline'}
											>
												<ElementLabel item={item} />
												{group.length > 1 && ` × ${group.length}`}
											</Button>
										</span>
									)
								})}
							</div>
						</TableCell>
						{showRating && (
							<TableCell className="max-sm:col-start-2 max-sm:row-start-1 max-sm:pt-1 max-sm:pr-0 max-sm:pb-0 max-sm:pl-2">
								<RatingBadge label={ratingLabels[combo.rating]} rating={combo.rating} />
							</TableCell>
						)}
						<TableCell className="
							wrap-anywhere text-kairo-ink-muted
							max-sm:col-span-full max-sm:p-0 max-sm:text-[13px]/6
							max-sm:empty:hidden
							sm:empty:after:content-['—']
						"
						>
							{combo.bonus}
							{combo.note && <p className="mt-1 max-w-prose text-xs/5 text-kairo-ink">{combo.note}</p>}
							{combo.placeable && (
								<a
									className={`
										flex min-h-8 w-fit items-center gap-1 text-xs font-semibold
										${linkClass}
									`}
									aria-label={`把「${combo.name ?? combo.items.map(item => item.label).join(' + ')}」摆到地图上`}
									href={plannerPath + combo.id}
								>
									摆到地图上
									<PixelArrowRightIcon className="size-3" />
								</a>
							)}
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	)
}

export function ComboFinder({ accent = 'amber', bonuses, catalogPath, combos: entries, elementGroups, gameName, plannerPath, ratingLabels }: ComboFinderProps) {
	const { endEdit, params, update } = useCatalogFilters()
	const query = params.get('q') ?? ''
	const selectedElementKey = params.get('element') || null
	const partnerKey = selectedElementKey ? params.get('partner') || null : null
	const partnerControlRef = useRef<HTMLButtonElement>(null)
	const groupType = params.get('group')

	// Send each label and image once, even if thousands of recipes share it.
	const elements = useMemo(() => elementGroups.flatMap(group => group.items), [elementGroups])
	const combos = useMemo(() => unpackRows(entries).map(entry => ({
		...entry,
		bonus: entry.bonus === undefined ? undefined : bonuses[entry.bonus],
		items: entry.items.map(index => elements[index]!),
		others: entry.others?.map(place => place.map(index => elements[index]!)),
	})), [entries, elements, bonuses])

	const accentStyle = ACCENT_STYLE[accent]
	const pairTable = useMemo(() => isPairTable(combos, elementGroups), [combos, elementGroups])

	// Games use different subsets of the rating scale; offer only the tiers this one has.
	const ratingFilters = useMemo<('all' | ComboRating)[]>(() => {
		const used = new Set(combos.map(combo => combo.rating))
		return ['all', ...COMBO_RATING_ORDER.filter(option => used.has(option))]
	}, [combos])
	const rating = ratingFilters.find(option => option === params.get('rating')) ?? 'all'

	const elementOrder = useMemo(
		() => new Map(elementGroups.flatMap(group => group.items.map((item, index) => [item.key, index] as const))),
		[elementGroups],
	)

	function selectElement(nextKey: null | string) {
		update({ element: nextKey, partner: null })
	}
	function selectPartner(key: null | string) {
		update({ partner: key })
		// The picker trigger and the selected chip replace one another.
		requestAnimationFrame(() => partnerControlRef.current?.focus())
	}

	const selectedElement = selectedElementKey ? elements.find(item => item.key === selectedElementKey) : null

	// Looking one element up shows it as the heading, with its partners from the other catalog.
	const activeGroup = elementGroups.find(group => group.type === (selectedElement?.type ?? groupType)) ?? elementGroups[0]

	const matches = useMemo(() => {
		const search = catalogSearch(query)
		return combos.filter((combo) => {
			const fits = placesOf(combo).flat()
			if (selectedElementKey && !fits.some(item => item.key === selectedElementKey)) {
				return false
			}
			if (selectedElementKey && partnerKey && (partnerKey === selectedElementKey || !partnersOf(combo, selectedElementKey).some(item => item.key === partnerKey))) {
				return false
			}
			if (!query.trim()) {
				return true
			}
			return search([
				combo.name,
				combo.bonus,
				combo.note,
				ratingLabels[combo.rating],
				...fits.flatMap(item => [item.label, item.otherNames, item.id, item.typeLabel]),
			])
		})
	}, [combos, partnerKey, query, ratingLabels, selectedElementKey])
	const byRating = useMemo(() => Object.groupBy(matches, combo => combo.rating), [matches])
	const filtered = useMemo(() => rating === 'all' ? matches : byRating[rating] ?? [], [byRating, matches, rating])
	const partner = partnerKey ? elements.find(item => item.key === partnerKey) : null
	const partnerGroups = useMemo(() => {
		if (!selectedElementKey || partnerKey || filtered.length < 2)
			return []
		const keys = new Set(filtered.flatMap(combo => partnersOf(combo, selectedElementKey).map(item => item.key)))
		keys.delete(selectedElementKey)
		return elementGroups.map(group => ({
			...group,
			items: group.items.filter(item => keys.has(item.key)),
		})).filter(group => group.items.length > 0)
	}, [elementGroups, filtered, partnerKey, selectedElementKey])
	const page = useResultPage(pairTable ? [] : filtered, params, update)

	return (
		<section className="
			space-y-3
			sm:space-y-5
		"
		>
			<Card>
				<CardContent className="
					space-y-3
					max-sm:p-3.5
				"
				>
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
								onBlur={endEdit}
								onChange={event => update({ q: event.target.value }, true)}
								placeholder="筛要素、组合或效果..."
								type="search"
								value={query}
							/>
						</InputGroup>

						{ratingFilters.length > 2 && (
							<div className="flex flex-wrap items-center gap-1.5">
								{ratingFilters.map((option) => {
									const active = rating === option
									const label = option === 'all'
										? '全部'
										: ratingLabels[option]
									const count = option === 'all' ? matches.length : byRating[option]?.length ?? 0
									return (
										<Button
											aria-pressed={active}
											key={option}
											onClick={() => update({ rating: option === 'all' ? null : option })}
											size="xs"
											variant={active ? accentStyle.buttonVariant : 'outline'}
										>
											{option !== 'all' && label === COMBO_RATING_LABELS[option] && RATING_META[option].symbol}
											{label}
											<span className="tabular-nums opacity-75">{formatNumber(count)}</span>
										</Button>
									)
								})}
							</div>
						)}
					</div>

					{pairTable && activeGroup && (
						<>
							<Separator dashed />
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div className="flex items-center gap-2.5">
									<span className="shrink-0 font-pixel text-xs text-kairo-ink">分组</span>
									<Tabs
										className="gap-0"
										onValueChange={value => update({ element: null, group: value === elementGroups[0]?.type ? null : String(value), partner: null })}
										value={activeGroup.type}
									>
										{/* On a phone, long labels take a row each. */}
										<TabsList className="flex-wrap" variant="segmented">
											{elementGroups.map(group => (
												<TabsTab className="grow px-2.5 py-1" key={group.type} value={group.type} variant="segmented">
													{`按${group.typeLabel}`}
												</TabsTab>
											))}
										</TabsList>
									</Tabs>
								</div>
							</div>
						</>
					)}

					<Separator dashed />
					<div className="flex flex-wrap items-center gap-2.5">
						{selectedElement && (
							<Button
								className="
									h-auto min-h-8 max-w-full gap-1.5 py-1 wrap-anywhere whitespace-normal
									has-[img]:flex-wrap
								"
								aria-label={`清除反查：${selectedElement.label}`}
								onClick={() => selectElement(partner?.key ?? null)}
								size="sm"
								variant={accentStyle.buttonVariant}
							>
								<span className="max-sm:sr-only">反查中：</span>
								<ElementLabel item={selectedElement} />
								<PixelCloseIcon className="size-3" />
							</Button>
						)}
						{selectedElement && partnerKey && (
							<Button aria-label={`移除第二要素：${partner?.label ?? '已失效'}`} className="h-auto min-h-8 max-w-full gap-1.5 py-1 wrap-anywhere whitespace-normal" onClick={() => selectPartner(null)} ref={partnerControlRef} size="sm" variant="secondary">
								<PixelPlusIcon className="size-3" />
								{partner?.label ?? '要素已失效'}
								<PixelCloseIcon className="size-3" />
							</Button>
						)}
						{selectedElement && partnerGroups.length > 0 && (
							<Dialog>
								<DialogTrigger ref={partnerControlRef} render={<Button className="min-h-8" size="sm" variant="outline" />}>
									<PixelPlusIcon className="size-3" />
									再选一个要素
								</DialogTrigger>
								<DialogPopup className="h-[min(36rem,80dvh)]">
									<ElementPicker elementGroups={partnerGroups} onSelect={selectPartner} selectedElementKey={null} title={`与「${selectedElement.label}」同时出现`} />
								</DialogPopup>
							</Dialog>
						)}
						{selectedElement && (
							<a className={buttonVariants({ className: 'min-h-8', size: 'sm', variant: 'outline' })} href={`${catalogPath}?type=${selectedElement.type}&entry=${encodeURIComponent(selectedElement.id)}`}>
								查看图鉴
							</a>
						)}
						{elementGroups.length > 0 && (
							<Dialog>
								<DialogTrigger render={<Button className="min-h-8" size="sm" variant="outline" />}>
									{!selectedElement && <PixelSlidersIcon className="size-3.5" />}
									{selectedElement ? '更换' : '按要素反查'}
								</DialogTrigger>
								<DialogPopup className="h-[min(36rem,80dvh)]">
									<ElementPicker
										elementGroups={elementGroups}
										onSelect={selectElement}
										selectedElementKey={selectedElementKey}
										title="按要素反查"
									/>
								</DialogPopup>
							</Dialog>
						)}
						<p aria-live="polite" className="ml-auto flex items-center gap-1.5 text-xs text-kairo-ink-muted">
							<span className={`
								font-pixel-en text-sm
								${accentStyle.text}
							`}
							>
								{formatNumber(filtered.length)}
							</span>
							{!pairTable && ratingFilters.length === 2 ? `条${ratingLabels[combos[0]!.rating]}记录` : '条结果'}
						</p>
					</div>
				</CardContent>
			</Card>

			{filtered.length === 0
				? (
						<Empty>
							<EmptyTitle>{selectedElementKey && !selectedElement ? '这个反查要素已不存在' : '没有找到符合条件的结果'}</EmptyTitle>
							{query && <EmptyDescription>试试减少关键词，或用空格隔开多个关键词。</EmptyDescription>}
							<EmptyAction>
								{query && (selectedElement || rating !== 'all') && (
									<Button onClick={() => update({ q: null })} size="sm" variant="outline">清空搜索</Button>
								)}
								{partnerKey && selectedElement && <Button onClick={() => selectPartner(null)} size="sm" variant="outline">移除第二要素</Button>}
								<Button onClick={() => update({ element: null, partner: null, q: null, rating: null })} size="sm" variant={accentStyle.buttonVariant}>
									重置筛选
								</Button>
							</EmptyAction>
						</Empty>
					)
				: pairTable && activeGroup
					? (
							<PairSections
								activeVariant={accentStyle.buttonVariant}
								combos={filtered}
								group={activeGroup}
								onSelect={selectElement}
								partnerOrder={elementOrder}
								ratingLabels={ratingLabels}
								selectedElementKey={selectedElementKey}
							/>
						)
					: (
							<>
								{page.top}
								<ComboTable
									activeVariant={accentStyle.buttonVariant}
									combos={page.visible}
									linkClass={accentStyle.text}
									onSelect={selectElement}
									plannerPath={plannerPath}
									ratingLabels={ratingLabels}
									selectedElementKey={selectedElementKey}
									showRating={ratingFilters.length > 2}
								/>
								{page.bottom}
							</>
						)}
		</section>
	)
}
