import type { VariantProps } from 'class-variance-authority'

import { Meter as BaseMeter } from '@base-ui/react/meter'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export function Meter({ className, ...props }: BaseMeter.Root.Props) {
	return (
		<BaseMeter.Root
			className={cn('flex w-full flex-col gap-1.5', className)}
			data-slot="meter"
			{...props}
		/>
	)
}

export function MeterLabel({ className, ...props }: BaseMeter.Label.Props) {
	return (
		<BaseMeter.Label
			className={cn('font-pixel text-xs text-kairo-ink', className)}
			data-slot="meter-label"
			{...props}
		/>
	)
}

export function MeterValue({ className, ...props }: BaseMeter.Value.Props) {
	return (
		<BaseMeter.Value
			className={cn('font-pixel-en text-xs text-kairo-ink-muted', className)}
			data-slot="meter-value"
			{...props}
		/>
	)
}

export function MeterTrack({ className, ...props }: BaseMeter.Track.Props) {
	return (
		<BaseMeter.Track
			className={cn(
				'relative h-3.5 w-full overflow-hidden pixel-well bg-kairo-surface-deep',
				className,
			)}
			data-slot="meter-track"
			{...props}
		/>
	)
}

const meterIndicatorVariants = cva('h-full pixel-gauge-stripes', {
	defaultVariants: {
		tone: 'emerald',
	},
	variants: {
		tone: {
			amber: 'bg-kairo-amber',
			danger: 'bg-kairo-danger',
			emerald: 'bg-kairo-emerald',
			rose: 'bg-kairo-rose',
			sky: 'bg-kairo-sky',
			violet: 'bg-kairo-violet',
		},
	},
})

export interface MeterIndicatorProps
	extends BaseMeter.Indicator.Props,
	VariantProps<typeof meterIndicatorVariants> {}

export function MeterIndicator({ className, tone, ...props }: MeterIndicatorProps) {
	return (
		<BaseMeter.Indicator
			className={cn(meterIndicatorVariants({ className, tone }))}
			data-slot="meter-indicator"
			{...props}
		/>
	)
}
