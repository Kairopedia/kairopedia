import type { ComponentProps } from 'react'

import { cn } from '@/lib/cn'

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
	return (
		<textarea
			className={cn(
				`
					flex min-h-22 w-full pixel-well bg-kairo-paper px-3 py-2 text-sm/relaxed text-kairo-ink
					placeholder:text-kairo-ink-muted/75
					focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kairo-amber-deep
					disabled:cursor-not-allowed disabled:opacity-50
				`,
				className,
			)}
			data-slot="textarea"
			{...props}
		/>
	)
}
