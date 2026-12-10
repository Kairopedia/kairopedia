import { Popover as BasePopover } from '@base-ui/react/popover'

import { cn } from '@/lib/cn'

export const Popover = BasePopover.Root
export const PopoverTrigger = BasePopover.Trigger
export const PopoverClose = BasePopover.Close

export function PopoverPopup({
	align = 'center',
	children,
	className,
	side = 'bottom',
	sideOffset = 8,
	...props
}: BasePopover.Popup.Props & {
	align?: BasePopover.Positioner.Props['align']
	side?: BasePopover.Positioner.Props['side']
	sideOffset?: number
}) {
	return (
		<BasePopover.Portal>
			<BasePopover.Positioner
				align={align}
				className="z-50 outline-none"
				side={side}
				sideOffset={sideOffset}
			>
				<BasePopover.Popup
					className={cn(
						'w-72 pixel-popup bg-kairo-paper p-4 text-sm text-kairo-ink outline-none',
						className,
					)}
					data-slot="popover-popup"
					{...props}
				>
					{children}
				</BasePopover.Popup>
			</BasePopover.Positioner>
		</BasePopover.Portal>
	)
}

export function PopoverTitle({ className, ...props }: BasePopover.Title.Props) {
	return (
		<BasePopover.Title
			className={cn('font-pixel text-xs text-kairo-ink', className)}
			data-slot="popover-title"
			{...props}
		/>
	)
}

export function PopoverDescription({ className, ...props }: BasePopover.Description.Props) {
	return (
		<BasePopover.Description
			className={cn('mt-1 text-xs/relaxed text-kairo-ink-muted', className)}
			data-slot="popover-description"
			{...props}
		/>
	)
}
