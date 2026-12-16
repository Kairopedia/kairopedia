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
					`
						inline-flex shrink-0 items-center justify-center rounded-xl bg-kairo-surface font-pixel-en text-xs text-kairo-ink-muted ring-1
						ring-kairo-ink/10
					`,
					className,
				)}
				aria-hidden="true"
				data-slot="game-icon"
			>
				{fallback}
			</span>
		)
	}

	const isPixelSprite = src.toLowerCase().endsWith('.gif')

	return (
		<img
			className={cn(
				'shrink-0 rounded-xl shadow-[0_2px_0_0_var(--kairo-ledge)] ring-1 ring-kairo-ink/10',
				isPixelSprite
					? 'bg-kairo-surface/85 object-contain p-1.5 pixel-art'
					: 'bg-kairo-paper object-cover',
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
