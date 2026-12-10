import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'

import { cn } from '@/lib/cn'

export const TooltipProvider = BaseTooltip.Provider
export const Tooltip = BaseTooltip.Root
export const TooltipTrigger = BaseTooltip.Trigger

export function TooltipPopup({
	align = 'center',
	children,
	className,
	side = 'top',
	sideOffset = 8,
	...props
}: BaseTooltip.Popup.Props & {
	align?: BaseTooltip.Positioner.Props['align']
	side?: BaseTooltip.Positioner.Props['side']
	sideOffset?: number
}) {
	return (
		<BaseTooltip.Portal>
			<BaseTooltip.Positioner
				align={align}
				className="z-50 outline-none"
				side={side}
				sideOffset={sideOffset}
			>
				<BaseTooltip.Popup
					className={cn(
						'max-w-xs pixel-chip-ink bg-kairo-ink px-2.5 py-1.5 font-pixel text-xs/snug text-kairo-paper outline-none',
						className,
					)}
					data-slot="tooltip-popup"
					{...props}
				>
					{children}
				</BaseTooltip.Popup>
			</BaseTooltip.Positioner>
		</BaseTooltip.Portal>
	)
}
