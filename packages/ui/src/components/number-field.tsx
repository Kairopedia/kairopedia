import { NumberField as BaseNumberField } from '@base-ui/react/number-field'

import { PixelMinusIcon, PixelPlusIcon } from '@/icons'
import { cn } from '@/lib/cn'

export function NumberField({ className, ...props }: BaseNumberField.Root.Props) {
	return (
		<BaseNumberField.Root
			className={cn('flex flex-col gap-1.5', className)}
			data-slot="number-field"
			{...props}
		/>
	)
}

export function NumberFieldGroup({ className, ...props }: BaseNumberField.Group.Props) {
	return (
		<BaseNumberField.Group
			className={cn('inline-flex h-9 w-full items-stretch overflow-hidden pixel-well bg-kairo-paper', className)}
			data-slot="number-field-group"
			{...props}
		/>
	)
}

export function NumberFieldDecrement({ children, className, ...props }: BaseNumberField.Decrement.Props) {
	return (
		<BaseNumberField.Decrement
			className={cn(
				`
					inline-flex w-9 shrink-0 cursor-pointer items-center justify-center border-r border-kairo-border-hairline bg-kairo-surface text-kairo-ink
					hover:bg-kairo-amber-soft
					active:bg-kairo-amber
					disabled:pointer-events-none disabled:opacity-45
				`,
				className,
			)}
			data-slot="number-field-decrement"
			{...props}
		>
			{children ?? <PixelMinusIcon className="size-3.5" />}
		</BaseNumberField.Decrement>
	)
}

export function NumberFieldIncrement({ children, className, ...props }: BaseNumberField.Increment.Props) {
	return (
		<BaseNumberField.Increment
			className={cn(
				`
					inline-flex w-9 shrink-0 cursor-pointer items-center justify-center border-l border-kairo-border-hairline bg-kairo-surface text-kairo-ink
					hover:bg-kairo-amber-soft
					active:bg-kairo-amber
					disabled:pointer-events-none disabled:opacity-45
				`,
				className,
			)}
			data-slot="number-field-increment"
			{...props}
		>
			{children ?? <PixelPlusIcon className="size-3.5" />}
		</BaseNumberField.Increment>
	)
}

export function NumberFieldInput({ className, ...props }: BaseNumberField.Input.Props) {
	return (
		<BaseNumberField.Input
			className={cn(
				`
					w-0 min-w-12 flex-1 bg-transparent px-2 text-center font-pixel-en text-sm text-kairo-ink
					focus:outline-none
				`,
				className,
			)}
			data-slot="number-field-input"
			{...props}
		/>
	)
}
