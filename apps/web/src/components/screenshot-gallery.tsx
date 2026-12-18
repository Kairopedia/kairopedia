import type { OfficialSource } from '@kairopedia/schema'

import {
	Button,
	Dialog,
	DialogBody,
	DialogFooter,
	DialogHeader,
	DialogPopup,
	DialogTitle,
	PixelChevronLeftIcon,
	PixelChevronRightIcon,
	Tabs,
	TabsList,
	TabsPanel,
	TabsTab,
} from '@kairopedia/ui'
import { useState } from 'react'

export interface ScreenshotItem {
	file: string
	height: number
	source: OfficialSource
	src: string
	width: number
}

interface ScreenshotGalleryProps {
	copyright: string
	gameTitle: string
	screenshots: ScreenshotItem[]
}

const platformNames = {
	'app-store': 'iPhone',
	'google-play': 'Android',
	'kairosoft': '开罗官网',
	'steam': 'Steam',
} satisfies Record<OfficialSource, string>

function isPortrait(shot: ScreenshotItem) {
	return shot.height > shot.width
}

export function ScreenshotGallery(props: ScreenshotGalleryProps) {
	// Wide banners and portrait shots share a store but cannot share a grid:
	// one row height would crop the other shape.
	const groups = [...Map.groupBy(props.screenshots, shot => `${shot.source}:${isPortrait(shot) ? 'portrait' : 'landscape'}`)]
	if (groups.length < 2) {
		return groups.length ? <ScreenshotStrip {...props} /> : null
	}

	return (
		<Tabs defaultValue={groups[0][0]}>
			<TabsList aria-label="截图平台" className="self-start">
				{groups.map(([key, shots]) => {
					const source = shots[0].source
					const orientation = isPortrait(shots[0]) ? '竖屏' : '横屏'
					const sameStore = groups.filter(([, group]) => group[0].source === source).length > 1
					return (
						<TabsTab className="min-h-9 min-w-24 text-sm" key={key} value={key}>
							{sameStore ? `${platformNames[source]} ${orientation}` : platformNames[source]}
						</TabsTab>
					)
				})}
			</TabsList>
			{groups.map(([key, shots]) => (
				<TabsPanel key={key} value={key}>
					<ScreenshotStrip {...props} screenshots={shots} />
				</TabsPanel>
			))}
		</Tabs>
	)
}

function ScreenshotStrip({ copyright, gameTitle, screenshots }: ScreenshotGalleryProps) {
	const [activeIndex, setActiveIndex] = useState<null | number>(null)
	const firstShot = screenshots[0]
	const platform = platformNames[firstShot.source]
	const isPortrait = firstShot.height > firstShot.width
	const isPixelRetro = firstShot.source === 'kairosoft' && Math.max(firstShot.width, firstShot.height) <= 480
	const activeShot = activeIndex === null ? null : screenshots[activeIndex] ?? null

	function showPrev() {
		setActiveIndex((prev) => {
			if (prev === null) {
				return 0
			}
			return (prev - 1 + screenshots.length) % screenshots.length
		})
	}

	function showNext() {
		setActiveIndex((prev) => {
			if (prev === null) {
				return 0
			}
			return (prev + 1) % screenshots.length
		})
	}

	return (
		<>
			<div
				className={`
					-mx-4 no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1
					sm:mx-0 sm:grid sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0
					${isPortrait ? 'sm:grid-cols-4' : 'sm:grid-cols-2'}
				`}
			>
				{screenshots.map((shot, idx) => (
					<button
						className={isPortrait
							? `
								group block w-[44vw] max-w-[168px] shrink-0 pixel-window-hover cursor-pointer snap-start overflow-hidden bg-kairo-surface/50
								p-0 text-left
								sm:w-auto sm:max-w-none
							`
							: `
								group block w-[82vw] max-w-[330px] shrink-0 pixel-window-hover cursor-pointer snap-start overflow-hidden bg-kairo-surface/50
								p-0 text-left
								sm:w-auto sm:max-w-none
							`}
						aria-label={`放大查看第 ${idx + 1} 张 ${platform} 实机截图`}
						key={shot.file}
						onClick={() => setActiveIndex(idx)}
						type="button"
					>
						<img
							className={isPixelRetro
								? 'aspect-4/3 w-full bg-kairo-canvas object-contain p-2 pixel-art'
								: isPortrait
									? `
										aspect-9/16 w-full object-contain transition-transform duration-150
										group-hover:scale-[1.02]
									`
									: `
										aspect-video w-full object-cover transition-transform duration-150
										group-hover:scale-[1.02]
									`}
							alt={`${gameTitle} ${platform} 实机截图 ${idx + 1}`}
							height={shot.height}
							loading="lazy"
							src={shot.src}
							width={shot.width}
						/>
					</button>
				))}
			</div>

			<Dialog
				onOpenChange={(open) => {
					if (!open) {
						setActiveIndex(null)
					}
				}}
				open={activeShot !== null}
			>
				<DialogPopup className="w-[min(56rem,calc(100vw-2rem))]">
					<DialogHeader>
						<DialogTitle>
							{`${gameTitle} · ${platform} ${(activeIndex ?? 0) + 1} / ${screenshots.length}`}
						</DialogTitle>
					</DialogHeader>
					{activeShot && (
						<DialogBody className="items-center justify-center bg-kairo-canvas/85 p-3">
							<img
								className={activeShot.source === 'kairosoft' && Math.max(activeShot.width, activeShot.height) <= 480
									? 'max-h-[70vh] w-auto object-contain pixel-art'
									: 'max-h-[70vh] w-auto object-contain'}
								alt={`${gameTitle} 实机截图放大图`}
								height={activeShot.height}
								src={activeShot.src}
								width={activeShot.width}
							/>
						</DialogBody>
					)}
					<DialogFooter className="justify-between">
						<span className="font-pixel text-xs text-kairo-ink-muted">
							官方画面 ·
							{' '}
							{copyright}
						</span>
						{screenshots.length > 1 && (
							<div className="flex items-center gap-2">
								<Button onClick={showPrev} size="xs" variant="outline">
									<PixelChevronLeftIcon className="size-3.5" />
									<span>上一张</span>
								</Button>
								<Button onClick={showNext} size="xs" variant="outline">
									<span>下一张</span>
									<PixelChevronRightIcon className="size-3.5" />
								</Button>
							</div>
						)}
					</DialogFooter>
				</DialogPopup>
			</Dialog>
		</>
	)
}
