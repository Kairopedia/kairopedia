import { Badge, GameIcon, PixelArrowRightIcon } from '@kairopedia/ui'
import { useSyncExternalStore } from 'react'

export interface AlmanacGameRef {
	date?: string
	iconUrl?: string
	id: string
	name: string
	platformLabel?: string
}

export interface KairoAlmanacProps {
	initialDateIso: string
	latestNewGame?: AlmanacGameRef
	latestPort?: AlmanacGameRef
	totalGamesCount: number
	upcomingGame?: AlmanacGameRef
}

const KAIRO_FOUNDED_DATE = '1996-06-08'

function getJstTodayIso(): string {
	return new Intl.DateTimeFormat('en-CA', {
		day: '2-digit',
		month: '2-digit',
		timeZone: 'Asia/Tokyo',
		year: 'numeric',
	}).format(new Date())
}

function parseUtcMidnightMs(iso: string): number {
	const [yearStr, monthStr, dayStr] = iso.split('-')
	return Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr))
}

function diffDays(fromIso: string, toIso: string): number {
	const diffMs = parseUtcMidnightMs(toIso) - parseUtcMidnightMs(fromIso)
	return Math.max(0, Math.round(diffMs / 86_400_000))
}

function completedYears(fromIso: string, toIso: string): number {
	const [fromY, fromM, fromD] = fromIso.split('-').map(Number)
	const [toY, toM, toD] = toIso.split('-').map(Number)
	const beforeAnniversary = toM < fromM || (toM === fromM && toD < fromD)
	return Math.max(0, toY - fromY - (beforeAnniversary ? 1 : 0))
}

function subscribeNoop() {
	return () => {}
}

export function KairoAlmanac({
	initialDateIso,
	latestNewGame,
	latestPort,
	totalGamesCount,
	upcomingGame,
}: KairoAlmanacProps) {
	const todayIso = useSyncExternalStore(
		subscribeNoop,
		getJstTodayIso,
		() => initialDateIso,
	)

	const years = completedYears(KAIRO_FOUNDED_DATE, todayIso)
	const foundedDays = diffDays(KAIRO_FOUNDED_DATE, todayIso)
	const daysSinceNew = latestNewGame?.date ? diffDays(latestNewGame.date, todayIso) : null
	const daysSincePort = latestPort?.date ? diffDays(latestPort.date, todayIso) : null

	return (
		<section
			className="
				-mx-4 no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-0.5
				sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-2.5 sm:overflow-visible sm:px-0 sm:pb-0
			"
			aria-label="开罗纪年"
		>
			{/* Tile 1: Kairosoft Founding Anniversary & Days */}
			<div className="
				flex w-[74vw] max-w-[260px] shrink-0 snap-start flex-col justify-between gap-1.5 rounded-[6px] border
				border-kairo-border-hairline bg-kairo-paper/85 px-3 py-2.5
				sm:w-auto sm:max-w-none
			"
			>
				<div className="flex items-center justify-between gap-2">
					<span className="font-pixel text-[11px] text-kairo-ink-muted">开罗创立</span>
					<Badge className="px-1.5 py-0 font-pixel-en text-[10px]" variant="amber">
						SINCE 1996
					</Badge>
				</div>

				<div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
					<span className="font-pixel-en text-lg/none text-kairo-ink">
						{years}
					</span>
					<span className="font-pixel text-xs text-kairo-ink-muted">周年</span>
					<span aria-hidden="true" className="text-kairo-border-soft">·</span>
					<span className="font-pixel-en text-sm/none text-kairo-amber-deep">
						{foundedDays.toLocaleString('en-US')}
					</span>
					<span className="font-pixel text-xs text-kairo-ink-muted">天</span>
				</div>

				<p className="truncate text-[11px] text-kairo-ink-muted">
					1996 创业 · 2007.09 设立 · 收录
					{' '}
					{totalGamesCount}
					{' '}
					作
				</p>
			</div>

			{/* Tile 2: Days Since Latest New Title */}
			{latestNewGame && daysSinceNew !== null && (
				<a
					className="
						group flex w-[74vw] max-w-[260px] shrink-0 pixel-window-hover snap-start flex-col justify-between gap-1.5
						bg-kairo-paper/85 px-3 py-2.5 no-underline
						hover:no-underline
						sm:w-auto sm:max-w-none
					"
					href={`/games/${latestNewGame.id}`}
				>
					<div className="flex items-center justify-between gap-2">
						<span className="font-pixel text-[11px] text-kairo-ink-muted">距上一款新作</span>
						<span className="font-pixel-en text-[10px] leading-none text-kairo-ink-muted">
							{latestNewGame.date}
						</span>
					</div>

					<div className="flex items-center justify-between gap-2">
						<div className="flex items-baseline gap-1">
							<span className="font-pixel-en text-lg/none text-kairo-ink">
								{daysSinceNew}
							</span>
							<span className="font-pixel text-xs text-kairo-ink-muted">天</span>
						</div>
						{latestNewGame.iconUrl && (
							<GameIcon
								alt=""
								className="size-6 shrink-0 rounded-[4px]"
								src={latestNewGame.iconUrl}
							/>
						)}
					</div>

					<div className="flex items-center justify-between gap-1.5 text-[11px]">
						<span className="
							truncate font-medium text-kairo-ink transition-colors
							group-hover:text-kairo-amber-deep
						"
						>
							{latestNewGame.name}
						</span>
						<PixelArrowRightIcon className="
							size-3 shrink-0 text-kairo-ink-muted transition-transform duration-100 ease-pixel
							group-hover:translate-x-0.5 group-hover:text-kairo-amber-deep
						"
						/>
					</div>
				</a>
			)}

			{/* Tile 3: Next Upcoming Title (or Latest Port Fallback) */}
			{upcomingGame
				? (
						<a
							className="
								group flex w-[74vw] max-w-[260px] shrink-0 pixel-window-hover snap-start flex-col justify-between gap-1.5
								bg-kairo-paper/85 px-3 py-2.5 no-underline
								hover:no-underline
								sm:w-auto sm:max-w-none
							"
							href={`/games/${upcomingGame.id}`}
						>
							<div className="flex items-center justify-between gap-2">
								<span className="font-pixel text-[11px] text-kairo-ink-muted">下一部待发售</span>
								<Badge className="px-1.5 py-0 text-[10px]" variant="amber">
									即将发售
								</Badge>
							</div>

							<div className="flex items-center gap-2">
								{upcomingGame.iconUrl && (
									<GameIcon
										alt=""
										className="size-6 shrink-0 rounded-[4px]"
										src={upcomingGame.iconUrl}
									/>
								)}
								<span className="
									truncate text-xs/snug font-semibold text-kairo-ink transition-colors
									group-hover:text-kairo-amber-deep
								"
								>
									{upcomingGame.name}
								</span>
							</div>

							<div className="flex items-center justify-between gap-1.5 text-[11px] text-kairo-ink-muted">
								<span className="truncate">
									{upcomingGame.platformLabel
										? `${upcomingGame.platformLabel} 商店页已上线`
										: '查看作品档案'}
								</span>
								<PixelArrowRightIcon className="
									size-3 shrink-0 transition-transform duration-100 ease-pixel
									group-hover:translate-x-0.5 group-hover:text-kairo-amber-deep
								"
								/>
							</div>
						</a>
					)
				: latestPort && daysSincePort !== null
					? (
							<a
								className="
									group flex w-[74vw] max-w-[260px] shrink-0 pixel-window-hover snap-start flex-col justify-between gap-1.5
									bg-kairo-paper/85 px-3 py-2.5 no-underline
									hover:no-underline
									sm:w-auto sm:max-w-none
								"
								href={`/games/${latestPort.id}`}
							>
								<div className="flex items-center justify-between gap-2">
									<span className="font-pixel text-[11px] text-kairo-ink-muted">距最近平台发售</span>
									<span className="font-pixel-en text-[10px] leading-none text-kairo-ink-muted">
										{latestPort.date}
									</span>
								</div>

								<div className="flex items-center justify-between gap-2">
									<div className="flex items-baseline gap-1">
										<span className="font-pixel-en text-lg/none text-kairo-ink">
											{daysSincePort}
										</span>
										<span className="font-pixel text-xs text-kairo-ink-muted">天</span>
									</div>
									{latestPort.iconUrl && (
										<GameIcon
											alt=""
											className="size-6 shrink-0 rounded-[4px]"
											src={latestPort.iconUrl}
										/>
									)}
								</div>

								<div className="flex items-center justify-between gap-1.5 text-[11px]">
									<span className="
										truncate font-medium text-kairo-ink transition-colors
										group-hover:text-kairo-amber-deep
									"
									>
										{latestPort.name}
										{latestPort.platformLabel ? ` · ${latestPort.platformLabel}` : ''}
									</span>
									<PixelArrowRightIcon className="
										size-3 shrink-0 text-kairo-ink-muted transition-transform duration-100 ease-pixel
										group-hover:translate-x-0.5 group-hover:text-kairo-amber-deep
									"
									/>
								</div>
							</a>
						)
					: null}
		</section>
	)
}
