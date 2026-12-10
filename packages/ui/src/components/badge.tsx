import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export const badgeVariants = cva(
	`
		inline-flex shrink-0 items-center gap-1 rounded-[4px] px-2 py-0.5 font-pixel text-xs/tight whitespace-nowrap
		select-none
	`,
	{
		defaultVariants: {
			variant: 'default',
		},
		variants: {
			variant: {
				amber: 'border border-amber-300/75 bg-kairo-amber-soft/75 text-kairo-amber-deep',
				default: 'bg-kairo-surface text-kairo-ink-muted',
				destructive: 'border border-red-300/75 bg-kairo-danger-soft/80 text-kairo-danger-deep',
				emerald: 'border border-emerald-300/75 bg-kairo-emerald-soft/75 text-kairo-emerald-deep',
				outline: 'border border-kairo-border-hairline bg-kairo-paper text-kairo-ink',
				pixel: 'pixel-chip-ink rounded-none bg-kairo-amber-soft text-kairo-amber-ink',
				rose: 'border border-rose-300/75 bg-kairo-rose-soft/80 text-kairo-rose-deep',
				sky: 'border border-sky-300/75 bg-kairo-sky-soft/80 text-kairo-sky-deep',
				solid: 'bg-kairo-ink text-kairo-paper',
				violet: 'border border-violet-300/75 bg-kairo-violet-soft/80 text-kairo-violet-deep',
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
