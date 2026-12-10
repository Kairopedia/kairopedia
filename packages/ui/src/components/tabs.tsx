import type { VariantProps } from 'class-variance-authority'

import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export const tabsListVariants = cva(
	'relative inline-flex items-center gap-1 select-none',
	{
		defaultVariants: {
			variant: 'segmented',
		},
		variants: {
			variant: {
				folder: 'gap-1.5 border-b border-kairo-border-soft px-1',
				segmented: 'rounded-[6px] border border-kairo-border-hairline bg-kairo-paper p-0.5 shadow-[0_1px_0_0_var(--kairo-ledge)]',
				underline: 'gap-6 border-b border-kairo-border-hairline',
			},
		},
	},
)

export const tabsTabVariants = cva(
	`
		relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 font-pixel text-xs leading-none
		whitespace-nowrap no-underline transition-colors
		hover:no-underline
		focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kairo-amber-deep
		disabled:pointer-events-none disabled:opacity-45
	`,
	{
		defaultVariants: {
			variant: 'segmented',
		},
		variants: {
			variant: {
				folder: `
					-mb-px rounded-t-[5px] border border-b-0 border-kairo-border-soft bg-kairo-surface/80 px-3.5 py-2 text-kairo-ink-muted
					hover:bg-kairo-amber-soft/50 hover:text-kairo-ink
					data-active:bg-kairo-paper data-active:text-kairo-ink
				`,
				segmented: `
					rounded-[4px] px-2.5 py-1.5 text-kairo-ink-muted
					hover:text-kairo-ink
					data-active:bg-kairo-ink data-active:text-kairo-paper
				`,
				underline: `
					-mb-px border-b-2 border-transparent py-2.5 text-kairo-ink-muted
					hover:text-kairo-ink
					data-active:border-kairo-amber-deep data-active:text-kairo-amber-deep
				`,
			},
		},
	},
)

export function Tabs({ className, ...props }: BaseTabs.Root.Props) {
	return (
		<BaseTabs.Root
			className={cn('flex flex-col gap-3', className)}
			data-slot="tabs"
			{...props}
		/>
	)
}

export interface TabsListProps
	extends BaseTabs.List.Props,
	VariantProps<typeof tabsListVariants> {}

export function TabsList({
	className,
	variant = 'segmented',
	...props
}: TabsListProps) {
	return (
		<BaseTabs.List
			className={cn(tabsListVariants({ className, variant }))}
			data-slot="tabs-list"
			data-variant={variant}
			{...props}
		/>
	)
}

export interface TabsTabProps
	extends BaseTabs.Tab.Props,
	VariantProps<typeof tabsTabVariants> {}

export function TabsTab({
	className,
	variant = 'segmented',
	...props
}: TabsTabProps) {
	return (
		<BaseTabs.Tab
			className={cn(tabsTabVariants({ className, variant }))}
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
