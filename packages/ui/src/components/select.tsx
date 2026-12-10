import { Select as BaseSelect } from '@base-ui/react/select'

import { PixelCheckIcon, PixelChevronsUpDownIcon } from '@/icons'
import { cn } from '@/lib/cn'

export const Select = BaseSelect.Root
export const SelectGroup = BaseSelect.Group

export function SelectTrigger({ children, className, ...props }: BaseSelect.Trigger.Props) {
	return (
		<BaseSelect.Trigger
			className={cn(
				`
					inline-flex h-9 w-full pixel-btn-subtle cursor-pointer items-center justify-between gap-2 bg-kairo-paper px-3
					py-1.5 font-pixel text-xs text-kairo-ink
					focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
					disabled:pointer-events-none disabled:opacity-50
				`,
				className,
			)}
			data-slot="select-trigger"
			{...props}
		>
			{children}
			<BaseSelect.Icon className="shrink-0 text-kairo-ink-muted" data-slot="select-icon">
				<PixelChevronsUpDownIcon className="size-3.5" />
			</BaseSelect.Icon>
		</BaseSelect.Trigger>
	)
}

export function SelectValue({ className, ...props }: BaseSelect.Value.Props) {
	return (
		<BaseSelect.Value
			className={cn(`
				truncate text-left
				data-placeholder:text-kairo-ink-muted
			`, className)}
			data-slot="select-value"
			{...props}
		/>
	)
}

export function SelectPopup({
	align = 'start',
	children,
	className,
	sideOffset = 6,
	...props
}: BaseSelect.Popup.Props & {
	align?: BaseSelect.Positioner.Props['align']
	sideOffset?: number
}) {
	return (
		<BaseSelect.Portal>
			<BaseSelect.Positioner
				align={align}
				className="z-50 outline-none"
				sideOffset={sideOffset}
			>
				<BaseSelect.Popup
					className={cn(
						'min-w-(--anchor-width) pixel-popup bg-kairo-paper p-1.5 text-kairo-ink outline-none',
						className,
					)}
					data-slot="select-popup"
					{...props}
				>
					<BaseSelect.List className="max-h-72 overflow-y-auto" data-slot="select-list">
						{children}
					</BaseSelect.List>
				</BaseSelect.Popup>
			</BaseSelect.Positioner>
		</BaseSelect.Portal>
	)
}

export function SelectItem({ children, className, ...props }: BaseSelect.Item.Props) {
	return (
		<BaseSelect.Item
			className={cn(
				`
					relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5
					font-pixel text-xs text-kairo-ink outline-none select-none
					data-disabled:pointer-events-none data-disabled:opacity-45
					data-highlighted:bg-kairo-amber-soft data-highlighted:text-kairo-amber-ink
				`,
				className,
			)}
			data-slot="select-item"
			{...props}
		>
			<BaseSelect.ItemText className="truncate">{children}</BaseSelect.ItemText>
			<BaseSelect.ItemIndicator className="shrink-0 text-kairo-amber-deep" data-slot="select-item-indicator">
				<PixelCheckIcon className="size-3.5" />
			</BaseSelect.ItemIndicator>
		</BaseSelect.Item>
	)
}

export function SelectGroupLabel({ className, ...props }: BaseSelect.GroupLabel.Props) {
	return (
		<BaseSelect.GroupLabel
			className={cn('px-2.5 py-1 font-pixel-en text-[10px] text-kairo-ink-muted uppercase', className)}
			data-slot="select-group-label"
			{...props}
		/>
	)
}

export function SelectSeparator({ className, ...props }: BaseSelect.Separator.Props) {
	return (
		<BaseSelect.Separator
			className={cn('my-1.5 h-px bg-kairo-border-hairline', className)}
			data-slot="select-separator"
			{...props}
		/>
	)
}
