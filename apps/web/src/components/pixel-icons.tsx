interface IconProps {
	className?: string
}

/**
 * Real App Store game icon rendered inside an imi-style rounded squircle with hairline edge shadow.
 */
export function GameIcon({
	alt,
	className = 'size-12',
	src,
}: {
	alt: string
	className?: string
	src?: string
}) {
	if (!src) {
		return (
			<span
				className={`
					inline-flex shrink-0 items-center justify-center rounded-xl bg-muted font-pixel-en text-xs text-muted-foreground shadow-image-edge
					${className}
				`}
				aria-hidden="true"
			>
				KS
			</span>
		)
	}

	return (
		<img
			className={`
				shrink-0 rounded-xl object-cover shadow-image-edge
				${className}
			`}
			alt={alt}
			decoding="async"
			height={96}
			loading="lazy"
			src={src}
			width={96}
		/>
	)
}

export function SearchIcon({ className = 'size-3.5' }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.75"
			viewBox="0 0 16 16"
		>
			<circle cx="7.25" cy="7.25" r="4.75" />
			<path d="M10.75 10.75L14 14" />
		</svg>
	)
}

export function ArrowRightIcon({ className = 'size-3.5' }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.65"
			viewBox="0 0 16 16"
		>
			<path d="M3.5 8h9" />
			<path d="M8.75 4.25L12.5 8l-3.75 3.75" />
		</svg>
	)
}

export function ArrowUpRightIcon({ className = 'size-3.5' }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.65"
			viewBox="0 0 16 16"
		>
			<path d="M5 11L11 5" />
			<path d="M5.75 5H11v5.25" />
		</svg>
	)
}

export function CheckIcon({ className = 'size-3.5' }: IconProps) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.8"
			viewBox="0 0 16 16"
		>
			<path d="M3.5 8.5l3 3 6-6.5" />
		</svg>
	)
}
