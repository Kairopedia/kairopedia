import type { AccentColor, OtherName } from '@kairopedia/schema'
import type { EditorStickerName } from '@kairopedia/ui'

import type { CatalogIcon } from '@/lib/catalog-icon'
import type { PageRows } from '@/lib/page-rows'
import type { SourceSite } from '@/lib/source-sites'

import {
	ACCENT_STYLE,
	badgeVariants,
	Button,
	Card,
	CardContent,
	Empty,
	EmptyAction,
	EmptyTitle,
	Input,
	InputAddon,
	InputGroup,
	PixelArrowRightIcon,
	PixelSearchIcon,
	PixelSlidersIcon,
	Select,
	SelectItem,
	SelectPopup,
	SelectTrigger,
	SelectValue,
	Switch,
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@kairopedia/ui'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'

import { CatalogDetail, CatalogGallery, GroundSwitch } from '@/components/catalog-gallery'
import { CatalogImage } from '@/components/catalog-image'
import { SourceList } from '@/components/source-list'
import { catalogSearch } from '@/lib/catalog-search'
import { formatStatValue } from '@/lib/i18n'
import { unpackRows } from '@/lib/page-rows'
import { formatNumber } from '@/lib/site'
import { useCatalogFilters } from '@/lib/use-catalog-filters'
import { useResultPage } from '@/lib/use-result-page'

export interface CatalogStatView {
	key: string
	label: string
	/** Appended to every value in the column, such as a unit. */
	suffix: string
}

export interface CatalogRowView {
	/** Names in the other languages, shown under the main name. */
	altNames?: string
	category?: string
	description?: string
	/** Set when the entry exists in some editions only, such as "DX 版". */
	editions?: string
	editorComment?: { sticker: EditorStickerName, text: string }
	great?: string
	id: string
	image?: CatalogIcon
	name: string
	note?: string
	otherNames?: OtherName[]
	/** Set when the planner can put the entry on a map. */
	placeable?: true
	scene?: CatalogIcon
	stats: Record<string, number | string>
	/** Number of related combos, omitted when the entry has none. */
	total?: number
	traditionalName?: string
	unlock?: string
	variant?: string
}

export interface CatalogGroupView {
	categoryLabel: string
	comboPath: string
	highlights?: string[]
	/** Prefix of the entry pages' paths, see `hasEntryPage`. */
	pagePath: string
	/** Prefix of the planner links, which end in the entry's ID. */
	plannerPath: string
	rows: CatalogRowView[]
	sources: SourceSite[]
	stats: CatalogStatView[]
	type: string
	typeLabel: string
}

interface CatalogTableProps {
	accent?: AccentColor
	comboLabel: string
	gameName: string
	groups: (Omit<CatalogGroupView, 'rows'> & { rows: PageRows<CatalogRowView> })[]
}

function sortValue(value: number | string | undefined) {
	return typeof value === 'string' && /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)
		? Number(value.replaceAll(',', ''))
		: value
}

function TableImage({ image }: { image: CatalogIcon }) {
	return (
		<span className={image.width > 48 ? 'max-w-full basis-full' : 'mr-1'} style={{ width: image.width }}>
			<CatalogImage className="sm:data-floor:max-w-75" image={image} loading="lazy" />
		</span>
	)
}

function subscribePreferences(onChange: () => void) {
	window.addEventListener('storage', onChange)
	window.addEventListener('catalogpreference', onChange)
	return () => {
		window.removeEventListener('storage', onChange)
		window.removeEventListener('catalogpreference', onChange)
	}
}

function useCatalogPreference(key: string, defaultValue: boolean) {
	const [local, setLocal] = useState<boolean>()
	const stored = useSyncExternalStore(subscribePreferences, () => {
		try {
			const value = localStorage.getItem(key)
			return value === null ? defaultValue : value === '1'
		}
		catch {
			return defaultValue
		}
	}, () => defaultValue)

	function change(checked: boolean) {
		try {
			localStorage.setItem(key, checked ? '1' : '0')
		}
		catch {
			setLocal(checked)
			return
		}
		setLocal(undefined)
		window.dispatchEvent(new Event('catalogpreference'))
	}
	return [local ?? stored, change] as const
}

export function CatalogTable({ accent = 'amber', comboLabel, gameName, groups: packed }: CatalogTableProps) {
	const groups = useMemo(() => packed.map(group => ({ ...group, rows: unpackRows(group.rows) })), [packed])
	const { endEdit, params: linked, update } = useCatalogFilters()
	const groupType = linked.get('type')
	const group = groups.find(item => item.type === groupType) ?? groups[0]
	const entry = linked.get('entry')
	const query = entry ? group?.rows.find(row => row.id === entry)?.name ?? entry : linked.get('q') ?? ''
	const exact = Boolean(entry) || (linked.get('exact') === '1' && Boolean(query))
	const sortParam = linked.get('sort') ?? ''
	const sort = useMemo(() => /^[+-]/.test(sortParam) && group?.stats.some(stat => stat.key === sortParam.slice(1))
		? { descending: sortParam.startsWith('-'), key: sortParam.slice(1) }
		: null, [group, sortParam])
	const [preferredView, setPreferredView] = useState<'卡片' | '表格'>()
	const [selected, setSelected] = useState<CatalogRowView | null>(null)
	const [showAltNames, changeAltNames] = useCatalogPreference('kairopedia:catalog:show-alt-names', false)
	const [showGround, changeGround] = useCatalogPreference('kairopedia:catalog:show-ground', true)

	const accentStyle = ACCENT_STYLE[accent]
	const categories = [...new Set(group?.rows.map(row => row.category).filter((value): value is string => Boolean(value)))]
	const category = exact ? '' : categories.find(name => name === linked.get('category')) ?? ''

	function changeFilter(type: string, value: string, nextCategory = type === group?.type ? category : '', typing = false) {
		update({ category: nextCategory, entry: null, exact: null, q: value, sort: type === group?.type ? sortParam : null, type }, typing)
	}

	const results = useMemo(() => {
		if (exact || !query.trim()) {
			return null
		}
		const search = catalogSearch(query)
		const match = (row: CatalogRowView) => search([row.name, row.variant, row.altNames, row.traditionalName, ...row.otherNames?.map(item => item.name) ?? [], row.id, row.category, row.editions, row.unlock, row.note, row.description, row.editorComment?.text, ...Object.values(row.stats)])
		return new Map(groups.map(item => [item.type, item.rows.filter(match)]))
	}, [exact, groups, query])
	const matches = useMemo(() => {
		if (!group)
			return []
		if (exact)
			return group.rows.filter(row => entry ? row.id === entry : row.name === query)
		return results?.get(group.type) ?? group.rows
	}, [entry, exact, group, query, results])
	const alternatives = !matches.length && results ? groups.filter(item => results.get(item.type)?.length) : []

	// The game header has one tab per catalog: mark the current one, show search matches on each, and switch catalogs in place.
	useEffect(() => {
		const tabs = [...document.querySelectorAll<HTMLAnchorElement>('a[data-catalog-tab]')]
		function select(event: MouseEvent) {
			const type = (event.currentTarget as HTMLAnchorElement).dataset.catalogTab
			if (!type || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
				return
			event.preventDefault()
			changeFilter(type, exact ? '' : query)
		}
		for (const tab of tabs) {
			const count = results?.get(tab.dataset.catalogTab ?? '')?.length
			tab.toggleAttribute('data-active', tab.dataset.catalogTab === group?.type)
			if (count === undefined)
				delete tab.dataset.count
			else
				tab.dataset.count = formatNumber(count)
			tab.addEventListener('click', select)
		}
		return () => tabs.forEach(tab => tab.removeEventListener('click', select))
	})

	// The current tab can sit past the edge of the scrolling header, such as after a deep link.
	useEffect(() => {
		const tab = document.querySelector<HTMLElement>(`a[data-catalog-tab="${group?.type}"]`)
		const nav = tab?.parentElement
		if (tab && nav && (tab.offsetLeft < nav.scrollLeft || tab.offsetLeft + tab.offsetWidth > nav.scrollLeft + nav.clientWidth))
			nav.scrollTo({ left: tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2 })
	}, [group?.type])

	const rows = useMemo(() => {
		const matched = category ? matches.filter(row => row.category === category) : matches
		if (!sort) {
			return matched
		}
		// Rows without the value always sink to the bottom, whichever way the column is sorted.
		return matched.toSorted((a, b) => {
			const left = sortValue(a.stats[sort.key])
			const right = sortValue(b.stats[sort.key])
			if (left === undefined || right === undefined) {
				return (left === undefined ? 1 : 0) - (right === undefined ? 1 : 0)
			}
			const order = typeof left === 'number' && typeof right === 'number'
				? left - right
				: String(left).localeCompare(String(right), 'zh-Hans')
			return sort.descending ? -order : order
		})
	}, [category, matches, sort])
	const page = useResultPage(rows, linked, update)

	if (!group) {
		return null
	}

	const hasAltNames = group.rows.some(row => row.altNames)
	const hasGround = page.visible.some(row => row.scene)
	const illustrated = !exact && group.rows.some(row => row.image)
	// Shared quest and reward icons offer little help distinguishing entries.
	const distinctArt = illustrated && group.rows.every(row => row.image)
		&& new Set(group.rows.map(row => row.image?.src)).size > group.rows.length / 2
	const view = preferredView ?? (distinctArt ? '卡片' : '表格')
	const gallery = illustrated && view === '卡片'
	const index = selected ? rows.indexOf(selected) : -1
	const hasCategory = rows.some(row => row.category)
	const hasUnlock = rows.some(row => row.unlock)
	const columns = rows.length === group.rows.length ? group.stats : group.stats.filter(stat => rows.some(row => row.stats[stat.key] !== undefined))
	const categoryItems = [{ label: '全部类别', value: '' }, ...categories.map(name => ({ label: name, value: name }))]
	const sortItems = [
		{ label: '默认排序', value: '' },
		...group.stats.flatMap(stat => [
			{ label: `${stat.label} ↓`, value: `-${stat.key}` },
			{ label: `${stat.label} ↑`, value: `+${stat.key}` },
		]),
	]
	const currentSort = sort ? `${sort.descending ? '-' : '+'}${sort.key}` : ''

	// First click sorts highest first, the second flips it, the third restores the game's own order.
	function toggleSort(key: string) {
		update({ sort: sort?.key !== key ? `-${key}` : sort.descending ? `+${key}` : null })
	}

	return (
		<section className="
			space-y-3
			sm:space-y-5
		"
		>
			{groups.length === 1 && (
				<h2 className="font-pixel text-lg text-kairo-ink">
					{group.typeLabel}
					{' '}
					·
					{' '}
					{formatNumber(group.rows.length)}
					{' '}
					条
				</h2>
			)}
			<Card>
				<CardContent className={`
					grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-2.5
					${illustrated && (hasAltNames || hasGround) ? 'sm:grid-cols-[minmax(0,1fr)_auto_auto]' : ''}
				`}
				>
					<InputGroup className="
						min-w-0
						sm:max-w-md
					"
					>
						<InputAddon>
							<PixelSearchIcon className="size-3.5" />
						</InputAddon>
						<Input
							aria-label={`搜索 ${gameName} 词条`}
							className="pl-0"
							onBlur={endEdit}
							onChange={event => changeFilter(group.type, event.target.value, category, true)}
							placeholder={group.rows.some(row => row.unlock) ? '搜名称、解锁条件...' : '搜名称、属性...'}
							type="search"
							value={query}
						/>
					</InputGroup>
					{illustrated && (
						<div aria-label="图鉴视图" className="flex gap-1 rounded-md bg-kairo-surface p-1" role="group">
							{(['卡片', '表格'] as const).map(mode => (
								<Button
									aria-pressed={view === mode}
									className="h-8 px-3"
									key={mode}
									onClick={() => setPreferredView(mode)}
									size="xs"
									variant={view === mode ? accentStyle.buttonVariant : 'ghost'}
								>
									{mode}
								</Button>
							))}
						</div>
					)}
					{(hasAltNames || hasGround) && (
						<div className={`
							flex flex-wrap items-center gap-x-4 text-xs whitespace-nowrap text-kairo-ink
							${illustrated || hasGround ? 'max-sm:col-span-full' : ''}
						`}
						>
							{hasGround && <GroundSwitch checked={showGround} onChange={changeGround} />}
							{hasAltNames && (
								<label className="flex h-9 cursor-pointer items-center gap-2">
									<Switch checked={showAltNames} onCheckedChange={changeAltNames} />
									显示日文 / 英文
								</label>
							)}
						</div>
					)}
					<div className="col-span-full flex flex-wrap items-center justify-between gap-2 text-xs">
						{exact && rows.length > 0 && (
							<Button onClick={() => changeFilter(group.type, '', '')} size="sm" variant="outline">
								查看全部
								{' '}
								{formatNumber(group.rows.length)}
								{' '}
								条
							</Button>
						)}
						{!exact && categories.length > 1 && (
							<Select
								items={categoryItems}
								onValueChange={value => changeFilter(group.type, query, value ?? '')}
								value={category}
							>
								<SelectTrigger aria-label="细分类别" className="h-8 w-auto max-w-48 px-2.5">
									<SelectValue />
								</SelectTrigger>
								<SelectPopup className="max-w-[calc(100vw-2rem)]">
									{categoryItems.map(item => <SelectItem key={item.value || '__all__'} value={item.value}>{item.label}</SelectItem>)}
								</SelectPopup>
							</Select>
						)}
						<span aria-live="polite" className="mr-auto text-kairo-ink-muted">{`${formatNumber(rows.length)} 条`}</span>
						{!exact && group.stats.length > 0 && (
							<Select
								items={sortItems}
								onValueChange={value => update({ sort: value || null })}
								value={currentSort}
							>
								<SelectTrigger
									className={`
										h-8 w-auto max-w-1/2 px-2.5
										${gallery ? '' : 'sm:hidden'}
									`}
									aria-label="图鉴排序"
								>
									<span className="inline-flex min-w-0 items-center gap-1.5">
										<PixelSlidersIcon className="size-3.5 shrink-0 text-kairo-ink-muted" />
										<SelectValue />
									</span>
								</SelectTrigger>
								<SelectPopup align="end" className="max-w-[calc(100vw-2rem)]">
									{sortItems.map(item => <SelectItem key={item.value || '__default__'} value={item.value}>{item.label}</SelectItem>)}
								</SelectPopup>
							</Select>
						)}
					</div>
				</CardContent>
			</Card>
			{page.top}
			{gallery && rows.length > 0 && <CatalogGallery accent={accent} group={group} onSelect={setSelected} rows={page.visible} showAltNames={showAltNames} showGround={showGround} sortKey={sort?.key} />}
			{index >= 0 && <CatalogDetail accent={accent} comboLabel={comboLabel} group={group} groups={groups} index={index} onGroundChange={changeGround} onSelect={setSelected} rows={rows} showAltNames={showAltNames} showGround={showGround} />}

			{rows.length === 0
				? (
						<Empty>
							<EmptyTitle>{matches.length ? `「${category}」中没有匹配的词条` : alternatives.length ? '其他图鉴中有匹配的词条' : '没有找到符合条件的词条'}</EmptyTitle>
							<EmptyAction>
								{alternatives.length > 0 && (
									<div className="
										grid w-full grid-cols-1 gap-1.5
										sm:grid-cols-2
									"
									>
										{alternatives.map(other => (
											<Button
												className="h-auto min-h-9 justify-between py-1.5 text-left whitespace-normal"
												key={other.type}
												onClick={() => changeFilter(other.type, query)}
												size="sm"
												variant="outline"
											>
												{other.typeLabel}
												<span className={`
													shrink-0 tabular-nums
													${accentStyle.text}
												`}
												>
													{`${formatNumber(results?.get(other.type)?.length ?? 0)} 条`}
												</span>
											</Button>
										))}
									</div>
								)}
								{matches.length > 0 && (
									<Button onClick={() => changeFilter(group.type, query, '')} size="sm" variant={accentStyle.buttonVariant}>
										{`查看其他类别的 ${formatNumber(matches.length)} 条结果`}
									</Button>
								)}
								<Button onClick={() => changeFilter(group.type, '', exact ? '' : category)} size="sm" variant={matches.length || alternatives.length ? 'outline' : accentStyle.buttonVariant}>
									清空搜索
								</Button>
							</EmptyAction>
						</Empty>
					)
				: !gallery && (
						<Table className="max-sm:block">
							<TableHeader className="max-sm:hidden">
								<TableRow>
									<TableHead className="sticky left-0 z-10 bg-kairo-surface">名称</TableHead>
									{hasCategory && <TableHead>{group.categoryLabel}</TableHead>}
									{columns.map((stat) => {
										const active = sort?.key === stat.key
										return (
											<TableHead aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : 'none'} key={stat.key}>
												<Button
													className={`
														-ml-2 font-pixel text-xs
														${active ? 'text-kairo-ink' : ''}
													`}
													onClick={() => toggleSort(stat.key)}
													size="xs"
													title={`按${stat.label}排序`}
													variant="ghost"
												>
													<span>{stat.label}</span>
													<span className="font-pixel-en text-[10px]">{active ? (sort.descending ? '↓' : '↑') : '↕'}</span>
												</Button>
											</TableHead>
										)
									})}
									{hasUnlock && <TableHead>解锁方式</TableHead>}
								</TableRow>
							</TableHeader>
							<TableBody className="max-sm:block">
								{page.visible.map(row => (
									<TableRow
										className="
											max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-1 max-sm:px-3.5 max-sm:py-2.5 max-sm:wrap-anywhere
											max-sm:[&>td]:p-0
										"
										key={row.id}
									>
										<TableCell className="
											col-span-full
											sm:sticky sm:left-0 sm:z-10 sm:max-w-72 sm:min-w-44 sm:bg-kairo-paper sm:wrap-anywhere
											sm:has-[img]:max-w-96 sm:has-[img]:min-w-56
											lg:has-[img]:max-w-104
										"
										>
											<div className="flex flex-wrap items-center gap-2">
												<button
													className="
														inline-flex min-h-8 max-w-full cursor-pointer flex-wrap items-center gap-1 text-left text-sm font-semibold
														text-kairo-ink
														hover:underline
														focus-visible:outline-2
													"
													aria-haspopup="dialog"
													onClick={() => setSelected(row)}
													type="button"
												>
													{row.image && <TableImage image={showGround && row.scene ? row.scene : row.image} />}
													<span className="inline-flex min-h-8 items-center gap-1">
														{row.name}
														{row.variant && row.variant !== row.category && <span className="text-xs font-normal text-kairo-ink-muted">{row.variant}</span>}
														<PixelArrowRightIcon className={`
															size-3 shrink-0
															${accentStyle.text}
														`}
														/>
													</span>
												</button>
												{row.category && (
													<span className="
														rounded-sm bg-kairo-surface px-1.5 text-xs text-kairo-ink-muted
														sm:hidden
													"
													>
														{row.category}
													</span>
												)}
											</div>
											{exact && row.stats.unlock && (
												<p className="
													text-xs text-kairo-ink-muted
													max-sm:hidden
												"
												>
													{`解锁：${row.stats.unlock}`}
												</p>
											)}
											{row.total && (
												<a
													className={badgeVariants({
														className: `
															mt-1.5 min-h-8 no-underline
															hover:border-current hover:no-underline
															focus-visible:outline-2 focus-visible:outline-offset-2
														`,
														variant: accent,
													})}
													href={group.comboPath + row.id}
													title={`查看「${row.name}」的全部${comboLabel}`}
												>
													<span className="sr-only">{`查看「${row.name}」的${comboLabel}，`}</span>
													<span>{`关联 ${formatNumber(row.total)} 条`}</span>
													{row.great && <span className="text-kairo-ink-muted">{`· ${row.great}`}</span>}
													<PixelArrowRightIcon className="size-3" />
												</a>
											)}
											{showAltNames && row.altNames && <p className="mt-0.5 text-[11px] text-kairo-ink-muted">{row.altNames}</p>}
											{row.editions && <span className={badgeVariants({ className: 'mt-1.5', size: 'sm', variant: 'violet' })}>{row.editions}</span>}
											{row.description && <p className="mt-1 max-w-xs text-[11px]/4 text-kairo-ink-muted">{row.description}</p>}
											{row.note && <p className="mt-1 max-w-prose text-xs/5 text-kairo-ink-muted">{row.note}</p>}
										</TableCell>
										{hasCategory && (
											<TableCell className="
												whitespace-nowrap
												max-sm:hidden
											"
											>
												{row.category || '—'}
											</TableCell>
										)}
										{columns.map(stat => (
											<TableCell
												className={row.stats[stat.key] === undefined
													? `
														text-kairo-ink-muted
														max-sm:hidden
													`
													: typeof row.stats[stat.key] === 'string'
														? `
															${stat.label.length + String(row.stats[stat.key]).length + stat.suffix.length > 8 ? 'col-span-full' : ''}
															sm:min-w-28
														`
														: `
															font-pixel-en
															sm:whitespace-nowrap
														`}
												key={stat.key}
											>
												<span className="
													mr-2 font-sans text-xs text-kairo-ink-muted
													sm:hidden
												"
												>
													{stat.label}
												</span>
												{row.stats[stat.key] === undefined ? '—' : `${formatStatValue(row.stats[stat.key]!, stat.label)}${stat.suffix}`}
											</TableCell>
										))}
										{hasUnlock && (
											<TableCell className={row.unlock
												? `
													col-span-full
													sm:min-w-36
												`
												: 'max-sm:hidden'}
											>
												<span className="
													mr-2 text-kairo-ink-muted
													sm:hidden
												"
												>
													解锁方式
												</span>
												{row.unlock || '—'}
											</TableCell>
										)}
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
			{page.bottom}
			{group.sources.length > 0 && <SourceList sites={group.sources} />}
		</section>
	)
}
