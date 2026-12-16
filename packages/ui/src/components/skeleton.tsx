import type { ComponentProps } from 'react'

import { cn } from '@/lib/cn'

export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'animate-kairo-blink pixel-box bg-kairo-surface-deep pixel-dither',
				className,
			)}
			aria-hidden="true"
			data-slot="skeleton"
			{...props}
		/>
	)
}
