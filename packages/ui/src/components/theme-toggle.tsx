import type { ResolvedTheme, ThemePreference } from '@/lib/theme'

import { useEffect, useSyncExternalStore } from 'react'

import {
	Menu,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuTrigger,
} from '@/components/menu'
import { PixelMonitorIcon, PixelMoonIcon, PixelSunIcon } from '@/icons'
import { cn } from '@/lib/cn'
import {
	applyThemePreference,
	getStoredThemePreference,
	isThemePreference,
	resolveTheme,
	setThemePreference,
	subscribeThemePreference,
} from '@/lib/theme'

export interface ThemeToggleProps {
	className?: string
	mode?: 'menu' | 'segmented'
}

const THEME_OPTIONS: {
	label: string
	value: ThemePreference
}[] = [
	{ label: '浅色', value: 'light' },
	{ label: '暗色', value: 'dark' },
	{ label: '系统', value: 'system' },
]

function ThemeGlyph({ className, preference, resolved }: {
	className?: string
	preference: ThemePreference
	resolved: ResolvedTheme
}) {
	if (preference === 'system') {
		return <PixelMonitorIcon className={className} />
	}
	return resolved === 'dark'
		? <PixelMoonIcon className={className} />
		: <PixelSunIcon className={className} />
}

function OptionGlyph({ className, value }: {
	className?: string
	value: ThemePreference
}) {
	if (value === 'light') {
		return <PixelSunIcon className={className} />
	}
	if (value === 'dark') {
		return <PixelMoonIcon className={className} />
	}
	return <PixelMonitorIcon className={className} />
}

type ThemeSnapshot = 'ssr' | `${ThemePreference}:${ResolvedTheme}`

function subscribeTheme(onStoreChange: () => void) {
	return subscribeThemePreference(() => {
		onStoreChange()
	})
}

function getThemeSnapshot(): ThemeSnapshot {
	const preference = getStoredThemePreference()
	const resolved = resolveTheme(preference)
	return `${preference}:${resolved}`
}

function getServerThemeSnapshot(): ThemeSnapshot {
	return 'ssr'
}

export function ThemeToggle({ className, mode = 'menu' }: ThemeToggleProps) {
	const snapshot = useSyncExternalStore(
		subscribeTheme,
		getThemeSnapshot,
		getServerThemeSnapshot,
	)
	const mounted = snapshot !== 'ssr'
	const [rawPreference, rawResolved] = mounted ? snapshot.split(':') : ['system', 'light']
	const preference: ThemePreference = isThemePreference(rawPreference) ? rawPreference : 'system'
	const resolved: ResolvedTheme = rawResolved === 'dark' ? 'dark' : 'light'

	useEffect(() => {
		applyThemePreference(getStoredThemePreference())
	}, [])

	const handleSelect = (next: ThemePreference) => {
		setThemePreference(next)
	}

	if (mode === 'segmented') {
		return (
			<div
				className={cn(
					'inline-flex items-center gap-0.5 rounded-[6px] border border-kairo-border-hairline bg-kairo-paper p-0.5 shadow-[0_1px_0_0_var(--kairo-ledge)]',
					className,
				)}
				aria-label="切换配色主题"
				data-slot="theme-toggle"
				role="radiogroup"
			>
				{THEME_OPTIONS.map((option) => {
					const active = mounted && preference === option.value
					return (
						<button
							className={cn(
								`
									inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 font-pixel text-xs leading-none
									whitespace-nowrap transition-colors select-none
									focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kairo-amber-deep
								`,
								active
									? 'bg-kairo-ink text-kairo-paper'
									: `
										text-kairo-ink-muted
										hover:bg-kairo-surface hover:text-kairo-ink
									`,
							)}
							aria-checked={active}
							key={option.value}
							onClick={() => handleSelect(option.value)}
							role="radio"
							type="button"
						>
							<OptionGlyph className="size-3.5 shrink-0" value={option.value} />
							<span>{option.label}</span>
						</button>
					)
				})}
			</div>
		)
	}

	const activeLabel = mounted
		? preference === 'light'
			? '浅色主题'
			: preference === 'dark'
				? '暗色主题'
				: `跟随系统（当前${resolved === 'dark' ? '暗色' : '浅色'}）`
		: '切换主题'

	return (
		<Menu>
			<MenuTrigger
				className={cn(
					`
						inline-flex size-8 shrink-0 pixel-btn-subtle cursor-pointer items-center justify-center bg-kairo-paper text-kairo-ink-muted
						hover:bg-kairo-surface/55 hover:text-kairo-ink
						focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
					`,
					className,
				)}
				aria-label={`切换配色主题：${activeLabel}`}
				data-slot="theme-toggle"
				title={activeLabel}
			>
				{mounted
					? <ThemeGlyph className="size-4" preference={preference} resolved={resolved} />
					: <PixelMonitorIcon className="size-4 opacity-70" />}
			</MenuTrigger>
			<MenuPopup align="end" className="min-w-36">
				<MenuRadioGroup
					onValueChange={(value) => {
						if (isThemePreference(value)) {
							handleSelect(value)
						}
					}}
					value={preference}
				>
					<MenuRadioItem value="light" closeOnClick>
						<PixelSunIcon className="size-3.5 text-kairo-amber-deep" />
						<span>浅色模式</span>
					</MenuRadioItem>
					<MenuRadioItem value="dark" closeOnClick>
						<PixelMoonIcon className="size-3.5 text-kairo-sky-deep" />
						<span>暗色模式</span>
					</MenuRadioItem>
					<MenuRadioItem value="system" closeOnClick>
						<PixelMonitorIcon className="size-3.5 text-kairo-ink-muted" />
						<span>跟随系统</span>
					</MenuRadioItem>
				</MenuRadioGroup>
			</MenuPopup>
		</Menu>
	)
}
