import type { ComponentProps } from 'react'

import { cn } from '@/lib/cn'

export function Spinner({ className, ...props }: ComponentProps<'svg'>) {
	return (
		<svg
			aria-label="加载中"
			className={cn('size-4 animate-kairo-spin text-kairo-ink', className)}
			data-slot="spinner"
			fill="currentColor"
			role="status"
			shapeRendering="crispEdges"
			viewBox="0 0 16 16"
			{...props}
		>
			<rect height="2" width="4" x="6" y="1" />
			<rect height="2" opacity="0.85" width="2" x="11" y="3" />
			<rect height="4" opacity="0.7" width="2" x="13" y="6" />
			<rect height="2" opacity="0.55" width="2" x="11" y="11" />
			<rect height="2" opacity="0.4" width="4" x="6" y="13" />
			<rect height="2" opacity="0.25" width="2" x="3" y="11" />
			<rect height="4" opacity="0.15" width="2" x="1" y="6" />
		</svg>
	)
}

export function PixelLoader({ className, label = 'LOADING', ...props }: { label?: string } & ComponentProps<'div'>) {
	return (
		<div
			className={cn('inline-flex items-center gap-2 font-pixel-en text-xs text-kairo-ink-muted', className)}
			data-slot="pixel-loader"
			role="status"
			{...props}
		>
			<Spinner className="size-3.5 text-kairo-amber-deep" />
			<span>{label}</span>
			<span aria-hidden="true" className="animate-kairo-blink">_</span>
		</div>
	)
}
