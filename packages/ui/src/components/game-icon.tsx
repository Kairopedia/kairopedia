import { cn } from '@/lib/cn'

export interface GameIconProps {
	alt: string
	className?: string
	fallback?: string
	src?: string
}

export function GameIcon({
	alt,
	className = 'size-12',
	fallback = 'KS',
	src,
}: GameIconProps) {
	if (!src) {
		return (
			<span
				className={cn(
					'inline-flex shrink-0 items-center justify-center pixel-box bg-kairo-surface font-pixel-en text-xs text-kairo-ink-muted',
					className,
				)}
				aria-hidden="true"
				data-slot="game-icon"
			>
				{fallback}
			</span>
		)
	}

	return (
		<img
			className={cn(
				'shrink-0 pixel-box bg-kairo-paper object-cover',
				className,
			)}
			alt={alt}
			data-slot="game-icon"
			decoding="async"
			height={96}
			loading="lazy"
			src={src}
			width={96}
		/>
	)
}
