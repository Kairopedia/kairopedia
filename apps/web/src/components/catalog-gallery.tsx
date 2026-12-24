import type { AccentColor } from '@kairopedia/schema'
import type { ReactNode } from 'react'

import type { CatalogGroupView, CatalogRowView } from '@/components/catalog-table'
import type { CatalogIcon } from '@/lib/catalog-icon'
import type { CatalogTarget, Relation } from '@/lib/catalog-relations'

import {
	ACCENT_STYLE,
	badgeVariants,
	Button,
	buttonVariants,
	cn,
	Dialog,
	DialogBody,
	DialogFooter,
	DialogHeader,
	DialogPopup,
	DialogTitle,
	EditorSticker,
	Input,
	PixelArrowRightIcon,
	PixelChevronLeftIcon,
	PixelChevronRightIcon,
	Switch,
} from '@kairopedia/ui'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { CatalogImage } from '@/components/catalog-image'
import { catalogRelations } from '@/lib/catalog-relations'
import { catalogSearch } from '@/lib/catalog-search'
import { hasEntryPage } from '@/lib/entry-page'
import { formatStatValue } from '@/lib/i18n'
import { formatNumber } from '@/lib/site'
import { useMedia } from '@/lib/use-screen'

interface CatalogProps {
	accent: AccentColor
	group: CatalogGroupView
	onSelect: (row: CatalogRowView | null) => void
	rows: CatalogRowView[]
	showAltNames: boolean
	showGround: boolean
}

export function GroundSwitch({ checked, onChange }: { checked: boolean, onChange: (checked: boolean) => void }) {
	return (
		<label className="flex h-9 cursor-pointer items-center gap-2 text-xs text-kairo-ink">
			<Switch checked={checked} onCheckedChange={onChange} />
			显示地面
		</label>
	)
}

function attributes(group: CatalogGroupView, row: CatalogRowView) {
	const all = group.stats.flatMap(({ key, label, suffix }) => {
		const value = row.stats[key]
		return value === undefined || value === '' ? [] : [{ key, label, value: `${formatStatValue(value, label)}${suffix}` }]
	})
	const summary = group.highlights
		? group.highlights.flatMap(key => all.filter(item => item.key === key))
		: all.filter(item => item.label.length <= 8 && item.value.length <= 12).slice(0, 2)
	return { all, summary }
}

// Cards stretch to fill their row, and wide art widens its card.
const cardWidth = `
	grow basis-34
	sm:max-w-60 sm:basis-37
`

export function CatalogGallery({ accent, group, onSelect, rows, showAltNames, showGround, sortKey }: CatalogProps & { sortKey?: string }) {
	const style = ACCENT_STYLE[accent]
	const numbers = new Map(group.rows.map((row, i) => [row.id, String(i + 1).padStart(3, '0')]))
	// Invisible cards after the last one fill out the last row, so its cards stretch no more than a full row's.
	// The fillers that do not fit wrap onto empty lines, so rows are spaced by each card's top margin instead of a row gap.
	return (
		<div className="
			-mt-2 flex flex-wrap gap-x-2
			max-sm:-mx-1
			sm:-mt-3 sm:gap-x-3
		"
		>
			{rows.map((row) => {
				const image = showGround && row.scene ? row.scene : row.image
				const { all, summary } = attributes(group, row)
				const primary = all.find(item => item.key === sortKey) ?? summary[0]
				const secondary = summary.find(item => item !== primary)
				return (
					<button
						className={cn(cardWidth, `
							mt-2 flex pixel-window-hover cursor-pointer flex-col overflow-hidden bg-kairo-paper text-left text-kairo-ink
							focus-visible:outline-2 focus-visible:outline-offset-2
							sm:mt-3
						`)}
						aria-haspopup="dialog"
						key={row.id}
						onClick={() => onSelect(row)}
						style={{ minWidth: `min(100%, ${(image?.width ?? 0) + 8}px)` }}
						type="button"
					>
						<span className={`
							flex w-full grow flex-col gap-1 bg-linear-to-b py-1.5
							${style.bannerBg}
						`}
						>
							<span className="flex items-center justify-between gap-1 px-2 text-[11px] text-kairo-ink-muted">
								<span className={`
									font-pixel-en
									${style.text}
								`}
								>
									{`#${numbers.get(row.id)}`}
								</span>
								<span className="truncate">{row.category}</span>
							</span>
							{image
								? <span className="flex min-h-10 grow items-center overflow-x-auto"><CatalogImage className="mx-auto shrink-0" image={image} loading="lazy" /></span>
								: <span className="my-auto p-2 text-sm font-semibold wrap-anywhere">{row.name}</span>}
						</span>
						<span className="flex w-full flex-col gap-1 px-2 pb-2 wrap-anywhere">
							{row.image && <span className="text-sm font-semibold">{row.name}</span>}
							{row.variant && row.variant !== row.category && !row.variant.startsWith('#') && <span className="text-xs text-kairo-ink-muted">{row.variant}</span>}
							{showAltNames && row.altNames && <span className="text-xs text-kairo-ink-muted">{row.altNames}</span>}
							{row.editions && <span className={badgeVariants({ className: 'self-start', size: 'sm', variant: 'violet' })}>{row.editions}</span>}
							{!primary && <span className="line-clamp-2 text-xs text-kairo-ink-muted">{row.description || row.unlock || all[0]?.value}</span>}
							{[primary, secondary].map(item => item && (
								<span className="flex items-baseline justify-between gap-2 text-xs" key={item.key}>
									<span className="truncate text-kairo-ink-muted">{item.label}</span>
									<span className={`
										max-w-2/3 truncate font-semibold tabular-nums
										${item === primary ? style.text : ''}
									`}
									>
										{item.value}
									</span>
								</span>
							))}
						</span>
					</button>
				)
			})}
			{/* More fillers than a row holds cards. */}
			{Array.from({ length: 8 }, (_, i) => <span aria-hidden="true" className={cardWidth} key={i} />)}
		</div>
	)
}

interface RelatedEntriesProps {
	accent: AccentColor
	items: Relation[]
	onVisit: (item: Relation) => void
	query?: string
	setQuery: (query?: string) => void
}

function RelatedEntries({ accent, items, onVisit, query, setQuery }: RelatedEntriesProps) {
	const expanded = query !== undefined
	const label = items[0].label
	const minimum = label === '研究该装备需持有' || label === '研究该道具需持有'
	const ordered = minimum ? items.toSorted((a, b) => Number(a.quantity) - Number(b.quantity)) : items
	const limit = 5
	const match = catalogSearch(query ?? '')
	const shown = expanded ? ordered.filter(({ row }) => match([row.name, row.variant, row.altNames, row.traditionalName, ...row.otherNames?.map(item => item.name) ?? []])) : ordered.slice(0, limit)
	function quantityLabel({ direction, quantity }: Relation) {
		if (!quantity)
			return ''
		if (minimum)
			return ` ≥${quantity}份`
		if (label === '秘宝店首购需用')
			return ` 需${quantity}个`
		if (label === '客层得票')
			return ` ${quantity}%`
		if (label === '客人偏好值（-1 为原表标记）' || label === '客人投票权重（非百分比）' || label === '设施基础契合度')
			return ` ${quantity}`
		return direction === 'reverse' ? ` +${quantity}` : ` ×${quantity}`
	}
	return (
		<section className={items.length === 1 && label.length <= 6 ? 'grid grid-cols-[5rem_1fr] gap-3 border-t border-kairo-border-hairline px-4 py-2' : 'border-t border-kairo-border-hairline px-4 py-2'}>
			<div className="flex min-h-7 items-center justify-between gap-2">
				<h3 className="text-xs font-semibold text-kairo-ink-muted">{label}</h3>
				{items.length > limit && (
					<Button aria-expanded={expanded} onClick={() => setQuery(expanded ? undefined : '')} size="xs" variant="link">
						{expanded ? '收起' : `查看全部 ${items.length} 项`}
					</Button>
				)}
			</div>
			{expanded && items.length > 20 && (
				<Input aria-label={`筛选${label}`} className="mb-2" onChange={event => setQuery(event.target.value)} placeholder={`在 ${items.length} 项中搜索`} type="search" value={query} />
			)}
			{!shown.length && <p className="text-xs text-kairo-ink-muted" role="status">没有匹配的词条</p>}
			<div className="flex min-w-0 flex-wrap gap-1.5">
				{shown.map(item => (
					<button
						className={badgeVariants({ className: 'min-h-9 max-w-full cursor-pointer text-left whitespace-normal hover:border-current focus-visible:outline-2', variant: accent })}
						key={`${item.group.type}:${item.row.id}`}
						onClick={() => onVisit(item)}
						type="button"
					>
						<span>
							{item.row.name}
							{item.row.variant && ` · ${item.row.variant}`}
							{quantityLabel(item)}
						</span>
						<PixelArrowRightIcon className="size-3 shrink-0" />
					</button>
				))}
			</div>
		</section>
	)
}

/** The button under a picture names the size it switches to. */
const PICTURE_SIZES = { double: '放大 2×', fit: '完整显示', original: '查看原寸' }
type PictureSize = keyof typeof PICTURE_SIZES

interface EntryPictureProps {
	children: ReactNode
	image: CatalogIcon
	onSizeChange: (size: PictureSize) => void
	size: PictureSize
}

/** The picture in an entry's dialog. A phone shrinks one too wide at 2× (see `pixel-fit`), and enlarging it opens a pane to drag it around in. */
function EntryPicture({ children, image, onSizeChange, size }: EntryPictureProps) {
	const paneRef = useRef<HTMLDivElement>(null)
	const [room, setRoom] = useState(Infinity)
	const shrinks = useMedia('(width < 40rem), (pointer: coarse)') && image.width > room
	const next = size === 'original' || (shrinks && size === 'fit') ? 'double' : shrinks ? 'fit' : 'original'

	useLayoutEffect(() => {
		const pane = paneRef.current!
		const measure = () => setRoom(pane.clientWidth)
		const observer = new ResizeObserver(measure)
		measure()
		observer.observe(pane)
		return () => observer.disconnect()
	}, [])

	function resize() {
		onSizeChange(next)
		if (shrinks) {
			// Enlarged, it starts from its middle.
			requestAnimationFrame(() => {
				const pane = paneRef.current
				pane?.scrollTo((pane.scrollWidth - pane.clientWidth) / 2, (pane.scrollHeight - pane.clientHeight) / 2)
			})
		}
	}

	return (
		<div className="flex flex-col items-center gap-1 bg-kairo-surface py-2">
			<div className={cn('flex min-h-16 w-full items-center overflow-x-auto', shrinks && size === 'double' && 'max-h-[50dvh] items-start')} ref={paneRef}>
				<CatalogImage className="mx-auto shrink-0" image={image} style={{ maxWidth: size === 'fit' ? undefined : 'none', zoom: size === 'original' ? 0.5 : 1 }} />
			</div>
			<div className="flex items-center gap-4">
				{children}
				<Button className="h-8" onClick={resize} size="xs" variant="ghost">{PICTURE_SIZES[next]}</Button>
			</div>
		</div>
	)
}

interface DetailProps extends CatalogProps {
	comboLabel: string
	groups: CatalogGroupView[]
	index: number
	onGroundChange: (checked: boolean) => void
}

export function CatalogDetail({ accent, comboLabel, group: root, groups, index, onGroundChange, onSelect, rows, showAltNames, showGround }: DetailProps) {
	const [size, setSize] = useState<PictureSize>('fit')
	const [path, setPath] = useState<CatalogTarget[]>([])
	const [queries, setQueries] = useState<Record<string, string | undefined>>({})
	const start = { group: root, row: rows[index]! }
	const { group, row: active } = path.at(-1) ?? start
	const image = showGround && active.scene ? active.scene : active.image
	const previous = path.at(-2) ?? start
	const links = useMemo(() => catalogRelations(groups), [groups])
	const entries = links.get(active) ?? []
	const related = entries.filter(item => !item.direction && !item.inline && item.row !== start.row && !path.some(step => step.row === item.row))
	const inlineQuests = new Set(entries.filter(item => item.inline && item.group.type === 'quest').map(item => item.row))
	const sections = Map.groupBy([
		...entries.filter(item => item.direction === 'forward'),
		...entries.filter(item => item.direction === 'reverse' && !(
			inlineQuests.has(item.row) && !item.quantity && /^(?:通关奖励来源|随机事件可能获得|固定事件设施来源|固定事件道具来源|奖励该设施的委托|开放客群的委托|发现客层的委托)/.test(item.label)
		)).sort((a, b) => Number(b.quantity ?? 0) - Number(a.quantity ?? 0)),
	], item => item.label)
	const style = ACCENT_STYLE[accent]
	const { all, summary } = attributes(group, active)
	// Never hide a partial recipe, a repeated step or an unresolved name.
	const covered = all.filter(({ label, value }) => sections.get(label)?.map(item =>
		item.row.name + (item.quantity ? `×${item.quantity}` : ''),
	).join('、') === value.replace(/\s*[、；＋+，,]\s*/g, '、').replace(/\s*×\s*/g, '×'))
	const sameGate = all.find(item => item.label === '可尝试条件' && item.value === active.unlock)
	const fields = active.unlock
		? [{ key: sameGate?.key ?? 'entry-unlock', label: sameGate ? '解锁与尝试条件' : '解锁方式', value: active.unlock }, ...all.filter(item => item !== sameGate)]
		: all
	// Keep numbered objectives together even when only one has a link.
	const conditions = fields.filter(field => /^#\d+$/.test(field.label) || entries.some(item => item.inline?.key === field.key))
	const highlights = summary.filter(item => item !== sameGate && !covered.includes(item) && !conditions.includes(item))
	const details = fields.filter(item => !summary.includes(item) && !covered.includes(item) && !conditions.includes(item))
	function visit(item: CatalogTarget) {
		setSize('fit')
		const ancestor = [start, ...path].findIndex(step => step.row === item.row)
		setPath(ancestor === -1 ? [...path, item] : path.slice(0, ancestor))
	}
	function move(offset: number) {
		if (size === 'double')
			setSize('fit')
		onSelect(rows[(index + rows.length + offset) % rows.length]!)
	}

	return (
		<Dialog onOpenChange={() => onSelect(null)} open>
			<DialogPopup
				onKeyDown={(event) => {
					if (path.length || rows.length < 2 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) {
						return
					}
					if (!(event.target instanceof Element) || event.target instanceof HTMLInputElement || event.target.closest('[data-slot=dialog-popup]') !== event.currentTarget) {
						return
					}
					if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
						event.preventDefault()
						move(event.key === 'ArrowLeft' ? -1 : 1)
					}
				}}
				className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-md"
			>
				<DialogHeader className={`
					shrink-0 bg-linear-to-b
					${style.bannerBg}
				`}
				>
					<div className="flex items-center gap-2 text-xs text-kairo-ink-muted">
						<span className={`
							font-pixel-en
							${style.text}
						`}
						>
							{`#${String(group.rows.indexOf(active) + 1).padStart(3, '0')}`}
						</span>
						{active.category || group.typeLabel}
						{active.variant && active.variant !== active.category && !active.variant.startsWith('#') && ` · ${active.variant}`}
						{hasEntryPage(active) && (
							<a
								className={`
									ml-auto inline-flex shrink-0 items-center gap-1 font-semibold
									${style.text}
								`}
								href={group.pagePath + active.id}
							>
								词条页
								<PixelArrowRightIcon className="size-3" />
							</a>
						)}
					</div>
					<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
						<DialogTitle aria-live="polite" className="text-base wrap-anywhere">{active.name}</DialogTitle>
						{active.editions && <span className={badgeVariants({ size: 'sm', variant: 'violet' })}>{active.editions}</span>}
					</div>
				</DialogHeader>
				<DialogBody
					className="
						gap-0 overflow-y-auto overscroll-contain p-0 text-sm wrap-anywhere
						*:shrink-0
					"
					key={`${group.type}:${active.id}`}
				>
					{active.editorComment && (
						<aside className="flex items-center gap-3 border-b border-kairo-border-hairline px-4 py-2">
							<EditorSticker className="shrink-0" label="Xat" name={active.editorComment.sticker} />
							<div>
								<h3 className={`
									text-xs font-semibold
									${style.text}
								`}
								>
									编者吐槽
								</h3>
								<p className="mt-1 text-sm/5">{active.editorComment.text}</p>
							</div>
						</aside>
					)}
					{image && (
						<EntryPicture image={image} onSizeChange={setSize} size={size}>
							{active.scene && <GroundSwitch checked={showGround} onChange={onGroundChange} />}
						</EntryPicture>
					)}
					{highlights.length > 0 && (
						<dl className="grid auto-cols-fr grid-flow-col divide-x divide-kairo-border-hairline border-b border-kairo-border-hairline py-3 text-center">
							{highlights.map(({ key, label, value }) => (
								<div className="px-2" key={key}>
									<dt className="text-xs text-kairo-ink-muted">{label}</dt>
									<dd className={`
										text-base font-bold tabular-nums
										${style.text}
									`}
									>
										{value}
									</dd>
								</div>
							))}
						</dl>
					)}
					{showAltNames && active.altNames && <p className="px-4 py-2 text-kairo-ink-muted">{active.altNames}</p>}
					{active.otherNames && (
						<dl className="flex gap-4 border-b border-kairo-border-hairline px-4 py-2 text-sm">
							<dt className="shrink-0 text-kairo-ink-muted">其他译名</dt>
							<dd className="space-y-1">
								{active.otherNames.map(({ name, note }) => (
									<p key={name}>
										{name}
										{note && <span className="ml-1.5 text-xs text-kairo-ink-muted">{note}</span>}
									</p>
								))}
							</dd>
						</dl>
					)}
					{active.description && <p className="px-4 py-2">{active.description}</p>}
					{conditions.map(({ key, label, value }) => {
						const matches = entries.filter(item => item.inline?.key === key).sort((a, b) => a.inline!.start - b.inline!.start)
						let end = 0
						const parts = matches.flatMap((item) => {
							const start = item.inline!.start
							const before = value.slice(end, start)
							end = item.inline!.end ?? start + item.row.name.length
							const button = (
								<button
									className={`
										cursor-pointer font-semibold underline underline-offset-4
										hover:no-underline
										${style.text}
									`}
									key={start}
									onClick={() => visit(item)}
									type="button"
								>
									{value.slice(start, end)}
								</button>
							)
							return [before, button]
						})
						return (
							<section className="border-t border-kairo-border-hairline bg-kairo-surface/60 px-4 py-2" key={key}>
								<h3 className="text-xs font-semibold text-kairo-ink-muted">{label}</h3>
								<p className="mt-1 leading-7 tabular-nums">
									{parts}
									{value.slice(end)}
								</p>
							</section>
						)
					})}
					{related.length > 0 && (
						<div className="mx-3 my-2 divide-y divide-kairo-border-hairline rounded-md border border-kairo-border-hairline">
							{related.map(item => (
								<button
									className="
										flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 py-2 text-left
										hover:bg-kairo-surface
									"
									key={`${item.label}:${item.group.type}:${item.row.id}`}
									onClick={() => visit(item)}
									type="button"
								>
									<span className="min-w-0 flex-1">
										<span className="mr-3 text-xs text-kairo-ink-muted">{item.label}</span>
										<span className={`
											font-semibold
											${style.text}
										`}
										>
											{item.row.name}
											{item.row.variant && ` · ${item.row.variant}`}
										</span>
										{item.hint && <span className="mt-1 block text-xs/5 tabular-nums">{item.hint}</span>}
									</span>
									<PixelArrowRightIcon className={`
										size-3
										${style.text}
									`}
									/>
								</button>
							))}
						</div>
					)}
					{Array.from(sections, ([label, items]) => {
						const key = `${group.type}:${active.id}:${label}`
						return (
							<RelatedEntries
								accent={accent}
								items={items}
								key={key}
								onVisit={visit}
								query={queries[key]}
								setQuery={query => setQueries(current => ({ ...current, [key]: query }))}
							/>
						)
					})}
					<dl>
						{details.map(({ key, label, value }) => (
							<div
								className={`
									grid gap-x-3 px-4 py-2
									odd:bg-kairo-surface/60
									${label.length > 6 ? 'gap-y-1' : 'grid-cols-[5rem_1fr]'}
								`}
								key={key}
							>
								<dt className="text-xs/5 font-semibold text-kairo-ink-muted">{label}</dt>
								<dd className="tabular-nums">{value}</dd>
							</div>
						))}
					</dl>
					{active.note && <p className="px-4 py-2">{active.note}</p>}
				</DialogBody>
				{(active.total || active.placeable) && (
					<div className="
						flex flex-wrap gap-2 px-4 py-2
						*:grow
					"
					>
						{active.total && (
							<a className={buttonVariants({ variant: style.buttonVariant })} href={group.comboPath + active.id}>
								{`${comboLabel} · ${formatNumber(active.total)} 条`}
								<PixelArrowRightIcon className="size-4" />
							</a>
						)}
						{active.placeable && (
							<a className={buttonVariants({ variant: 'outline' })} href={group.plannerPath + active.id}>
								摆到地图上
								<PixelArrowRightIcon className="size-4" />
							</a>
						)}
					</div>
				)}
				<DialogFooter className="
					shrink-0 flex-nowrap justify-start gap-2 p-2
					empty:hidden
				"
				>
					{path.length > 0 && (
						<Button
							onClick={() => {
								setSize('fit')
								setPath(path.slice(0, -1))
							}}
							className="h-10 min-w-0 flex-1"
							variant="outline"
						>
							<PixelChevronLeftIcon className="size-3" />
							<span className="truncate">{`返回${previous.group.typeLabel} · ${previous.row.name}`}</span>
						</Button>
					)}
					{!path.length && rows.length > 1 && (
						<div className="grid flex-1 grid-cols-[1fr_5rem_1fr] items-center text-center">
							<Button aria-keyshortcuts="ArrowLeft" className="h-10 gap-1 px-1" onClick={() => move(-1)} variant="outline">
								<PixelChevronLeftIcon className="size-3" />
								上一条
							</Button>
							<span className="text-xs text-kairo-ink-muted tabular-nums">{`${index + 1} / ${rows.length}`}</span>
							<Button aria-keyshortcuts="ArrowRight" className="h-10 gap-1 px-1" onClick={() => move(1)} variant="outline">
								下一条
								<PixelChevronRightIcon className="size-3" />
							</Button>
						</div>
					)}
				</DialogFooter>
			</DialogPopup>
		</Dialog>
	)
}
