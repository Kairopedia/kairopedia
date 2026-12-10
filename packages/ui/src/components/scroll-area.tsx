import { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area'

import { cn } from '@/lib/cn'

export function ScrollArea({ children, className, ...props }: BaseScrollArea.Root.Props) {
	return (
		<BaseScrollArea.Root
			className={cn('relative overflow-hidden', className)}
			data-slot="scroll-area"
			{...props}
		>
			<BaseScrollArea.Viewport
				className="
					size-full
					focus-visible:outline-2 focus-visible:outline-kairo-amber-deep
				"
				data-slot="scroll-area-viewport"
			>
				<BaseScrollArea.Content data-slot="scroll-area-content">
					{children}
				</BaseScrollArea.Content>
			</BaseScrollArea.Viewport>
			<ScrollBar />
			<BaseScrollArea.Corner data-slot="scroll-area-corner" />
		</BaseScrollArea.Root>
	)
}

export function ScrollBar({
	className,
	orientation = 'vertical',
	...props
}: BaseScrollArea.Scrollbar.Props) {
	return (
		<BaseScrollArea.Scrollbar
			className={cn(
				'flex touch-none bg-kairo-surface/80 p-0.5 select-none',
				orientation === 'vertical' && 'w-3 border-l-2 border-kairo-border-soft',
				orientation === 'horizontal' && 'h-3 flex-col border-t-2 border-kairo-border-soft',
				className,
			)}
			data-slot="scroll-bar"
			orientation={orientation}
			{...props}
		>
			<BaseScrollArea.Thumb
				className="
					relative flex-1 bg-kairo-ink/60
					hover:bg-kairo-ink
				"
				data-slot="scroll-bar-thumb"
			/>
		</BaseScrollArea.Scrollbar>
	)
}
