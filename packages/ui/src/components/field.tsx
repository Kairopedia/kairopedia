import { Field as BaseField } from '@base-ui/react/field'
import { Fieldset as BaseFieldset } from '@base-ui/react/fieldset'

import { cn } from '@/lib/cn'

export function Field({ className, ...props }: BaseField.Root.Props) {
	return (
		<BaseField.Root
			className={cn('flex flex-col gap-1.5', className)}
			data-slot="field"
			{...props}
		/>
	)
}

export function FieldLabel({ className, ...props }: BaseField.Label.Props) {
	return (
		<BaseField.Label
			className={cn(
				`
					font-pixel text-xs leading-none text-kairo-ink
					data-disabled:opacity-50
				`,
				className,
			)}
			data-slot="field-label"
			{...props}
		/>
	)
}

export function FieldControl({ className, ...props }: BaseField.Control.Props) {
	return (
		<BaseField.Control
			className={cn(
				`
					flex h-9 w-full pixel-well bg-kairo-paper px-3 py-1.5 text-sm text-kairo-ink
					placeholder:text-kairo-ink-muted/70
					focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kairo-amber-deep
					disabled:cursor-not-allowed disabled:opacity-50
				`,
				className,
			)}
			data-slot="field-control"
			{...props}
		/>
	)
}

export function FieldDescription({ className, ...props }: BaseField.Description.Props) {
	return (
		<BaseField.Description
			className={cn('text-xs text-kairo-ink-muted', className)}
			data-slot="field-description"
			{...props}
		/>
	)
}

export function FieldError({ className, ...props }: BaseField.Error.Props) {
	return (
		<BaseField.Error
			className={cn('font-pixel text-xs text-kairo-danger-deep', className)}
			data-slot="field-error"
			{...props}
		/>
	)
}

export function Fieldset({ className, ...props }: BaseFieldset.Root.Props) {
	return (
		<BaseFieldset.Root
			className={cn('flex flex-col gap-4 pixel-window bg-kairo-paper p-4', className)}
			data-slot="fieldset"
			{...props}
		/>
	)
}

export function FieldsetLegend({ className, ...props }: BaseFieldset.Legend.Props) {
	return (
		<BaseFieldset.Legend
			className={cn(
				'border-b-2 border-kairo-border-soft pb-2 font-pixel text-sm text-kairo-ink',
				className,
			)}
			data-slot="fieldset-legend"
			{...props}
		/>
	)
}
