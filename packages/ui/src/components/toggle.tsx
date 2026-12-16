import type { VariantProps } from 'class-variance-authority'

import { Toggle as BaseToggle } from '@base-ui/react/toggle'
import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export const toggleVariants = cva(
	`
		inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 font-pixel text-xs leading-none whitespace-nowrap
		select-none
		focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
		disabled:pointer-events-none disabled:opacity-45
	`,
	{
		defaultVariants: {
			size: 'md',
			variant: 'default',
		},
		variants: {
			size: {
				lg: 'h-10 px-4 text-sm',
				md: 'h-8 px-3 text-xs',
				sm: 'h-7 px-2.5 text-xs',
			},
			variant: {
				default: `
					pixel-btn-subtle bg-kairo-paper text-kairo-ink
					data-pressed:border-amber-500/40 data-pressed:bg-kairo-amber data-pressed:text-kairo-on-accent
				`,
				emerald: `
					pixel-btn-subtle bg-kairo-paper text-kairo-ink
					data-pressed:border-emerald-500/40 data-pressed:bg-kairo-emerald data-pressed:text-kairo-on-accent
				`,
				flat: `
					rounded-[4px] bg-transparent text-kairo-ink-muted
					hover:bg-kairo-surface hover:text-kairo-ink
					data-pressed:bg-kairo-ink data-pressed:text-kairo-paper
				`,
				rose: `
					pixel-btn-subtle bg-kairo-paper text-kairo-ink
					data-pressed:border-rose-500/40 data-pressed:bg-kairo-rose data-pressed:text-white
				`,
				sky: `
					pixel-btn-subtle bg-kairo-paper text-kairo-ink
					data-pressed:border-sky-500/40 data-pressed:bg-kairo-sky data-pressed:text-kairo-on-accent
				`,
				violet: `
					pixel-btn-subtle bg-kairo-paper text-kairo-ink
					data-pressed:border-violet-500/40 data-pressed:bg-kairo-violet data-pressed:text-white
				`,
			},
		},
	},
)

export interface ToggleProps
	extends BaseToggle.Props,
	VariantProps<typeof toggleVariants> {}

export function Toggle({ className, size, variant, ...props }: ToggleProps) {
	return (
		<BaseToggle
			className={cn(toggleVariants({ className, size, variant }))}
			data-slot="toggle"
			{...props}
		/>
	)
}

export function ToggleGroup({ className, ...props }: BaseToggleGroup.Props) {
	return (
		<BaseToggleGroup
			className={cn(
				'inline-flex items-center gap-1 rounded-[6px] border border-kairo-border-hairline bg-kairo-paper p-0.5 shadow-[0_1px_0_0_var(--kairo-ledge)]',
				className,
			)}
			data-slot="toggle-group"
			{...props}
		/>
	)
}
