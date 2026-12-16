import type { ComponentProps } from 'react'

import { cn } from '@/lib/cn'

export function Kbd({ className, ...props }: ComponentProps<'kbd'>) {
	return (
		<kbd
			className={cn(
				`
					inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] border border-b-2 border-kairo-border-hairline bg-kairo-surface
					px-1.5 font-pixel-en text-[10px] leading-none text-kairo-ink-muted select-none
				`,
				className,
			)}
			data-slot="kbd"
			{...props}
		/>
	)
}

export function KbdGroup({ className, ...props }: ComponentProps<'span'>) {
	return (
		<span
			className={cn('inline-flex items-center gap-1.5', className)}
			data-slot="kbd-group"
			{...props}
		/>
	)
}
