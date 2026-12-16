import type { ComponentProps } from 'react'

import { Menu as BaseMenu } from '@base-ui/react/menu'

import { PixelCheckIcon, PixelChevronRightIcon } from '@/icons'
import { cn } from '@/lib/cn'

export const Menu = BaseMenu.Root
export const MenuTrigger = BaseMenu.Trigger
export const MenuGroup = BaseMenu.Group
export const MenuRadioGroup = BaseMenu.RadioGroup
export const MenuSub = BaseMenu.SubmenuRoot

export function MenuPopup({
	align = 'start',
	className,
	side = 'bottom',
	sideOffset = 6,
	...props
}: BaseMenu.Popup.Props & {
	align?: BaseMenu.Positioner.Props['align']
	side?: BaseMenu.Positioner.Props['side']
	sideOffset?: number
}) {
	return (
		<BaseMenu.Portal>
			<BaseMenu.Positioner
				align={align}
				className="z-50 outline-none"
				side={side}
				sideOffset={sideOffset}
			>
				<BaseMenu.Popup
					className={cn(
						'min-w-44 pixel-popup bg-kairo-paper p-1.5 text-kairo-ink outline-none',
						className,
					)}
					data-slot="menu-popup"
					{...props}
				/>
			</BaseMenu.Positioner>
		</BaseMenu.Portal>
	)
}

export function MenuItem({
	className,
	variant = 'default',
	...props
}: BaseMenu.Item.Props & { variant?: 'default' | 'destructive' }) {
	return (
		<BaseMenu.Item
			className={cn(
				`
					flex cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 font-pixel text-xs
					outline-none select-none
					data-disabled:pointer-events-none data-disabled:opacity-45
				`,
				variant === 'destructive'
					? `
						text-kairo-danger-deep
						data-highlighted:bg-kairo-danger-soft
					`
					: `
						text-kairo-ink
						data-highlighted:bg-kairo-amber-soft data-highlighted:text-kairo-amber-ink
					`,
				className,
			)}
			data-slot="menu-item"
			data-variant={variant}
			{...props}
		/>
	)
}

export function MenuCheckboxItem({ children, className, ...props }: BaseMenu.CheckboxItem.Props) {
	return (
		<BaseMenu.CheckboxItem
			className={cn(
				`
					flex cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 font-pixel text-xs
					text-kairo-ink outline-none select-none
					data-disabled:pointer-events-none data-disabled:opacity-45
					data-highlighted:bg-kairo-amber-soft data-highlighted:text-kairo-amber-ink
				`,
				className,
			)}
			data-slot="menu-checkbox-item"
			{...props}
		>
			<span className="inline-flex min-w-0 items-center gap-2">{children}</span>
			<BaseMenu.CheckboxItemIndicator
				className="shrink-0 text-kairo-amber-deep"
				data-slot="menu-checkbox-indicator"
			>
				<PixelCheckIcon className="size-3.5" />
			</BaseMenu.CheckboxItemIndicator>
		</BaseMenu.CheckboxItem>
	)
}

export function MenuRadioItem({ children, className, ...props }: BaseMenu.RadioItem.Props) {
	return (
		<BaseMenu.RadioItem
			className={cn(
				`
					flex cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 font-pixel text-xs
					text-kairo-ink outline-none select-none
					data-disabled:pointer-events-none data-disabled:opacity-45
					data-highlighted:bg-kairo-amber-soft data-highlighted:text-kairo-amber-ink
				`,
				className,
			)}
			data-slot="menu-radio-item"
			{...props}
		>
			<span className="inline-flex min-w-0 items-center gap-2">{children}</span>
			<BaseMenu.RadioItemIndicator
				className="inline-block size-2 shrink-0 bg-kairo-amber-deep"
				data-slot="menu-radio-indicator"
			/>
		</BaseMenu.RadioItem>
	)
}

export function MenuSubTrigger({ children, className, ...props }: BaseMenu.SubmenuTrigger.Props) {
	return (
		<BaseMenu.SubmenuTrigger
			className={cn(
				`
					flex cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 py-1.5 font-pixel text-xs
					text-kairo-ink outline-none select-none
					data-highlighted:bg-kairo-amber-soft data-highlighted:text-kairo-amber-ink
				`,
				className,
			)}
			data-slot="menu-sub-trigger"
			{...props}
		>
			<span className="inline-flex min-w-0 items-center gap-2">{children}</span>
			<PixelChevronRightIcon className="size-3.5 shrink-0 text-kairo-ink-muted" />
		</BaseMenu.SubmenuTrigger>
	)
}

export function MenuGroupLabel({ className, ...props }: BaseMenu.GroupLabel.Props) {
	return (
		<BaseMenu.GroupLabel
			className={cn('px-2.5 py-1 font-pixel-en text-[10px] text-kairo-ink-muted uppercase', className)}
			data-slot="menu-group-label"
			{...props}
		/>
	)
}

export function MenuSeparator({ className, ...props }: BaseMenu.Separator.Props) {
	return (
		<BaseMenu.Separator
			className={cn('my-1.5 h-0.5 bg-kairo-border-soft', className)}
			data-slot="menu-separator"
			{...props}
		/>
	)
}

export function MenuShortcut({ className, ...props }: ComponentProps<'span'>) {
	return (
		<span
			className={cn('ml-auto font-pixel-en text-[10px] text-kairo-ink-muted', className)}
			data-slot="menu-shortcut"
			{...props}
		/>
	)
}
