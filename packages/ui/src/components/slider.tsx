import { Slider as BaseSlider } from '@base-ui/react/slider'

import { cn } from '@/lib/cn'

export function Slider({ children, className, ...props }: BaseSlider.Root.Props) {
	return (
		<BaseSlider.Root
			className={cn('flex w-full flex-col gap-2', className)}
			data-slot="slider"
			{...props}
		>
			{children ?? (
				<SliderControl>
					<SliderTrack>
						<SliderIndicator />
						<SliderThumb />
					</SliderTrack>
				</SliderControl>
			)}
		</BaseSlider.Root>
	)
}

export function SliderLabel({ className, ...props }: BaseSlider.Label.Props) {
	return (
		<BaseSlider.Label
			className={cn('font-pixel text-xs text-kairo-ink', className)}
			data-slot="slider-label"
			{...props}
		/>
	)
}

export function SliderValue({ className, ...props }: BaseSlider.Value.Props) {
	return (
		<BaseSlider.Value
			className={cn('font-pixel-en text-xs text-kairo-ink-muted', className)}
			data-slot="slider-value"
			{...props}
		/>
	)
}

export function SliderControl({ className, ...props }: BaseSlider.Control.Props) {
	return (
		<BaseSlider.Control
			className={cn('flex w-full touch-none items-center py-2 select-none', className)}
			data-slot="slider-control"
			{...props}
		/>
	)
}

export function SliderTrack({ className, ...props }: BaseSlider.Track.Props) {
	return (
		<BaseSlider.Track
			className={cn('relative h-3 w-full pixel-well bg-kairo-surface-deep', className)}
			data-slot="slider-track"
			{...props}
		/>
	)
}

export function SliderIndicator({ className, ...props }: BaseSlider.Indicator.Props) {
	return (
		<BaseSlider.Indicator
			className={cn('h-full bg-kairo-amber pixel-gauge-stripes', className)}
			data-slot="slider-indicator"
			{...props}
		/>
	)
}

export function SliderThumb({ className, ...props }: BaseSlider.Thumb.Props) {
	return (
		<BaseSlider.Thumb
			className={cn(
				`
					size-5 pixel-btn cursor-grab bg-kairo-paper
					focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
					active:cursor-grabbing
				`,
				className,
			)}
			data-slot="slider-thumb"
			{...props}
		/>
	)
}
