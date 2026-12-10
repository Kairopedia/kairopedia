import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export const badgeVariants = cva(
	`
		inline-flex shrink-0 items-center gap-1 px-2 py-1 font-pixel text-xs leading-none whitespace-nowrap
		select-none
	`,
	{
		defaultVariants: {
			variant: 'default',
		},
		variants: {
			variant: {
				amber: 'pixel-chip-ink bg-kairo-amber-soft text-kairo-amber-ink',
				default: 'pixel-chip-ink bg-kairo-surface text-kairo-ink',
				destructive: 'pixel-chip-ink bg-kairo-danger-soft text-kairo-danger-deep',
				emerald: 'pixel-chip-ink bg-kairo-emerald-soft text-kairo-emerald-deep',
				outline: 'pixel-box bg-kairo-paper text-kairo-ink',
				rose: 'pixel-chip-ink bg-kairo-rose-soft text-kairo-rose-deep',
				sky: 'pixel-chip-ink bg-kairo-sky-soft text-kairo-sky-deep',
				solid: 'pixel-chip-ink bg-kairo-ink text-kairo-paper',
				violet: 'pixel-chip-ink bg-kairo-violet-soft text-kairo-violet-deep',
			},
		},
	},
)

export interface BadgeProps
	extends ComponentProps<'span'>,
	VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
	return (
		<span
			className={cn(badgeVariants({ className, variant }))}
			data-slot="badge"
			data-variant={variant ?? 'default'}
			{...props}
		/>
	)
}
