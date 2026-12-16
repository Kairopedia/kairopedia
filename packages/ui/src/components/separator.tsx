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
						? 'h-0 w-full border-t border-dashed border-kairo-border-hairline'
						: 'h-px w-full bg-kairo-border-hairline'
					: dashed
						? 'h-full w-0 border-l border-dashed border-kairo-border-hairline'
						: 'h-full w-px bg-kairo-border-hairline',
				className,
			)}
			data-slot="separator"
			orientation={orientation}
			{...props}
		/>
	)
}
