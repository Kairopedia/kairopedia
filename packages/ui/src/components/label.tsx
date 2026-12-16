import type { ComponentProps } from 'react'

import { cn } from '@/lib/cn'

export function Label({ className, ...props }: ComponentProps<'label'>) {
	return (
		<label
			className={cn(
				`
					inline-flex items-center gap-1.5 font-pixel text-xs leading-none text-kairo-ink select-none
					peer-disabled:cursor-not-allowed peer-disabled:opacity-50
				`,
				className,
			)}
			data-slot="label"
			{...props}
		/>
	)
}
