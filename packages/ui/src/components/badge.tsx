import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export const badgeVariants = cva(
	'inline-flex shrink-0 items-center gap-1 rounded-[4px] whitespace-nowrap select-none',
	{
		defaultVariants: {
			size: 'default',
			variant: 'default',
		},
		variants: {
			// The pixel font is drawn on a 12px grid, so smaller labels use font-label: the body font below 2x,
			// where the pixel font blurs, and the pixel font from 2x up. Chinese in the body font falls back from
			// Hanken and sits on its baseline. Measured at 1x to 2x, a 14px line keeps it centred; 11px × 1.25 =
			// 13.75px left it up to a pixel high, and odd heights such as 15px half a pixel.
			size: {
				default: 'px-2 py-0.5 font-pixel text-xs/tight',
				sm: 'px-1.5 py-0.5 font-label text-[11px]/[14px] font-medium',
			},
			variant: {
				amber: 'border border-kairo-amber/35 bg-kairo-amber-soft/75 text-kairo-amber-deep',
				default: 'bg-kairo-surface text-kairo-ink-muted',
				destructive: 'border border-kairo-danger/35 bg-kairo-danger-soft/80 text-kairo-danger-deep',
				emerald: 'border border-kairo-emerald/35 bg-kairo-emerald-soft/75 text-kairo-emerald-deep',
				outline: 'border border-kairo-border-hairline bg-kairo-paper text-kairo-ink',
				pixel: 'pixel-chip-ink rounded-none bg-kairo-amber-soft text-kairo-amber-ink',
				rose: 'border border-kairo-rose/35 bg-kairo-rose-soft/80 text-kairo-rose-deep',
				sky: 'border border-kairo-sky/35 bg-kairo-sky-soft/80 text-kairo-sky-deep',
				solid: 'bg-kairo-ink text-kairo-paper',
				violet: 'border border-kairo-violet/35 bg-kairo-violet-soft/80 text-kairo-violet-deep',
			},
		},
	},
)

export interface BadgeProps
	extends ComponentProps<'span'>,
	VariantProps<typeof badgeVariants> {}

export function Badge({ className, size, variant, ...props }: BadgeProps) {
	return (
		<span
			className={cn(badgeVariants({ className, size, variant }))}
			data-slot="badge"
			data-variant={variant ?? 'default'}
			{...props}
		/>
	)
}
