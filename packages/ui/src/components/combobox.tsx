import { Combobox as BaseCombobox } from '@base-ui/react/combobox'

import { PixelCheckIcon, PixelChevronDownIcon, PixelCloseIcon } from '@/icons'
import { cn } from '@/lib/cn'

export const Combobox = BaseCombobox.Root
export const ComboboxGroup = BaseCombobox.Group
export const ComboboxCollection = BaseCombobox.Collection
export const useComboboxFilter = BaseCombobox.useFilter

export function ComboboxInputGroup({ className, ...props }: BaseCombobox.InputGroup.Props) {
	return (
		<BaseCombobox.InputGroup
			className={cn(
				`
					flex h-9 w-full items-center pixel-well bg-kairo-paper
					focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-kairo-amber-deep
				`,
				className,
			)}
			data-slot="combobox-input-group"
			{...props}
		/>
	)
}

export function ComboboxInput({ className, ...props }: BaseCombobox.Input.Props) {
	return (
		<BaseCombobox.Input
			className={cn(
				`
					size-full bg-transparent px-3 text-sm text-kairo-ink
					placeholder:text-kairo-ink-muted/75
					focus:outline-none
				`,
				className,
			)}
			data-slot="combobox-input"
			{...props}
		/>
	)
}

export function ComboboxTrigger({ children, className, ...props }: BaseCombobox.Trigger.Props) {
	return (
		<BaseCombobox.Trigger
			className={cn(
				`
					inline-flex h-full shrink-0 cursor-pointer items-center justify-center px-2 text-kairo-ink-muted
					hover:text-kairo-ink
				`,
				className,
			)}
			data-slot="combobox-trigger"
			{...props}
		>
			{children ?? <PixelChevronDownIcon className="size-3.5" />}
		</BaseCombobox.Trigger>
	)
}

export function ComboboxClear({ children, className, ...props }: BaseCombobox.Clear.Props) {
	return (
		<BaseCombobox.Clear
			className={cn(
				`
					inline-flex h-full shrink-0 cursor-pointer items-center justify-center px-1.5 text-kairo-ink-muted
					hover:text-kairo-danger-deep
				`,
				className,
			)}
			data-slot="combobox-clear"
			{...props}
		>
			{children ?? <PixelCloseIcon className="size-3" />}
		</BaseCombobox.Clear>
	)
}

export function ComboboxPopup({
	align = 'start',
	children,
	className,
	sideOffset = 6,
	...props
}: BaseCombobox.Popup.Props & {
	align?: BaseCombobox.Positioner.Props['align']
	sideOffset?: number
}) {
	return (
		<BaseCombobox.Portal>
			<BaseCombobox.Positioner
				align={align}
				className="z-50 outline-none"
				sideOffset={sideOffset}
			>
				<BaseCombobox.Popup
					className={cn(
						'w-(--anchor-width) pixel-popup bg-kairo-paper p-1.5 text-kairo-ink outline-none',
						className,
					)}
					data-slot="combobox-popup"
					{...props}
				>
					{children}
				</BaseCombobox.Popup>
			</BaseCombobox.Positioner>
		</BaseCombobox.Portal>
	)
}

export function ComboboxList({ className, ...props }: BaseCombobox.List.Props) {
	return (
		<BaseCombobox.List
			className={cn('max-h-64 overflow-y-auto', className)}
			data-slot="combobox-list"
			{...props}
		/>
	)
}

export function ComboboxItem({ children, className, ...props }: BaseCombobox.Item.Props) {
	return (
		<BaseCombobox.Item
			className={cn(
				`
					flex cursor-pointer items-center justify-between gap-2 px-2.5 py-1.5 font-pixel text-xs text-kairo-ink
					outline-none select-none
					data-disabled:pointer-events-none data-disabled:opacity-45
					data-highlighted:bg-kairo-amber-soft data-highlighted:text-kairo-amber-ink
				`,
				className,
			)}
			data-slot="combobox-item"
			{...props}
		>
			<span className="truncate">{children}</span>
			<BaseCombobox.ItemIndicator className="shrink-0 text-kairo-amber-deep" data-slot="combobox-item-indicator">
				<PixelCheckIcon className="size-3.5" />
			</BaseCombobox.ItemIndicator>
		</BaseCombobox.Item>
	)
}

export function ComboboxEmpty({ className, ...props }: BaseCombobox.Empty.Props) {
	return (
		<BaseCombobox.Empty
			className={cn(`
				py-5 text-center font-pixel text-xs text-kairo-ink-muted
				empty:p-0
			`, className)}
			data-slot="combobox-empty"
			{...props}
		/>
	)
}

export function ComboboxGroupLabel({ className, ...props }: BaseCombobox.GroupLabel.Props) {
	return (
		<BaseCombobox.GroupLabel
			className={cn('px-2.5 py-1 font-pixel-en text-[10px] text-kairo-ink-muted uppercase', className)}
			data-slot="combobox-group-label"
			{...props}
		/>
	)
}
