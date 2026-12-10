import type { VariantProps } from 'class-variance-authority'

import { Progress as BaseProgress } from '@base-ui/react/progress'
import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export function Progress({ className, ...props }: BaseProgress.Root.Props) {
	return (
		<BaseProgress.Root
			className={cn('flex w-full flex-col gap-1.5', className)}
			data-slot="progress"
			{...props}
		/>
	)
}

export function ProgressLabel({ className, ...props }: BaseProgress.Label.Props) {
	return (
		<BaseProgress.Label
			className={cn('font-pixel text-xs text-kairo-ink', className)}
			data-slot="progress-label"
			{...props}
		/>
	)
}

export function ProgressValue({ className, ...props }: BaseProgress.Value.Props) {
	return (
		<BaseProgress.Value
			className={cn('font-pixel-en text-xs text-kairo-ink-muted', className)}
			data-slot="progress-value"
			{...props}
		/>
	)
}

export function ProgressTrack({ className, ...props }: BaseProgress.Track.Props) {
	return (
		<BaseProgress.Track
			className={cn(
				'relative h-4 w-full overflow-hidden pixel-well bg-kairo-surface-deep',
				className,
			)}
			data-slot="progress-track"
			{...props}
		/>
	)
}

const indicatorVariants = cva(
	'h-full pixel-gauge-stripes transition-[width] duration-200 ease-out',
	{
		defaultVariants: {
			tone: 'amber',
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
	},
)

export interface ProgressIndicatorProps
	extends BaseProgress.Indicator.Props,
	VariantProps<typeof indicatorVariants> {}

export function ProgressIndicator({ className, tone, ...props }: ProgressIndicatorProps) {
	return (
		<BaseProgress.Indicator
			className={cn(indicatorVariants({ className, tone }))}
			data-slot="progress-indicator"
			{...props}
		/>
	)
}
