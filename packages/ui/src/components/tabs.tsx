import { Tabs as BaseTabs } from '@base-ui/react/tabs'

import { cn } from '@/lib/cn'

export function Tabs({ className, ...props }: BaseTabs.Root.Props) {
	return (
		<BaseTabs.Root
			className={cn('flex flex-col gap-3', className)}
			data-slot="tabs"
			{...props}
		/>
	)
}

export interface TabsListProps extends BaseTabs.List.Props {
	variant?: 'folder' | 'segmented' | 'underline'
}

export function TabsList({
	className,
	variant = 'segmented',
	...props
}: TabsListProps) {
	return (
		<BaseTabs.List
			className={cn(
				'relative inline-flex items-center gap-1 select-none',
				variant === 'segmented' && 'pixel-well bg-kairo-surface p-1',
				variant === 'folder' && 'gap-2 border-b-2 border-kairo-ink px-1',
				variant === 'underline' && 'gap-5 border-b-2 border-kairo-border-soft',
				className,
			)}
			data-slot="tabs-list"
			data-variant={variant}
			{...props}
		/>
	)
}

export interface TabsTabProps extends BaseTabs.Tab.Props {
	variant?: 'folder' | 'segmented' | 'underline'
}

export function TabsTab({
	className,
	variant = 'segmented',
	...props
}: TabsTabProps) {
	return (
		<BaseTabs.Tab
			className={cn(
				`
					relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 font-pixel text-xs leading-none
					whitespace-nowrap transition-colors
					focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kairo-amber-deep
					disabled:pointer-events-none disabled:opacity-45
				`,
				variant === 'segmented' && `
					px-3 py-1.5 text-kairo-ink-muted
					hover:text-kairo-ink
					data-active:pixel-box data-active:bg-kairo-amber data-active:text-kairo-amber-ink
				`,
				variant === 'folder' && `
					-mb-0.5 border-2 border-b-0 border-kairo-ink bg-kairo-surface px-3.5 py-2 text-kairo-ink-muted
					hover:bg-kairo-amber-soft/50 hover:text-kairo-ink
					data-active:bg-kairo-paper data-active:text-kairo-ink
				`,
				variant === 'underline' && `
					-mb-0.5 border-b-3 border-transparent py-2.5 text-kairo-ink-muted
					hover:text-kairo-ink
					data-active:border-kairo-amber-deep data-active:text-kairo-amber-deep
				`,
				className,
			)}
			data-slot="tabs-tab"
			data-variant={variant}
			{...props}
		/>
	)
}

export function TabsPanel({ className, ...props }: BaseTabs.Panel.Props) {
	return (
		<BaseTabs.Panel
			className={cn('outline-none', className)}
			data-slot="tabs-panel"
			{...props}
		/>
	)
}
