import { Separator as BaseSeparator } from '@base-ui/react/separator'

import { cn } from '@/lib/cn'

export interface SeparatorProps extends BaseSeparator.Props {
	dashed?: boolean
}

export function Separator({
	className,
	dashed = false,
	orientation = 'horizontal',
	...props
}: SeparatorProps) {
	return (
		<BaseSeparator
			className={cn(
				'shrink-0',
				orientation === 'horizontal'
					? dashed
						? 'h-0 w-full border-t-2 border-dashed border-kairo-border-soft'
						: 'h-0.5 w-full bg-kairo-border-soft'
					: dashed
						? 'h-full w-0 border-l-2 border-dashed border-kairo-border-soft'
						: 'h-full w-0.5 bg-kairo-border-soft',
				className,
			)}
			data-slot="separator"
			orientation={orientation}
			{...props}
		/>
	)
}
