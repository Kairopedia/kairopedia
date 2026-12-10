import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export const alertVariants = cva(
	`
		relative grid w-full grid-cols-[0_1fr] content-start items-start gap-y-1 pixel-window px-4 py-3
		text-sm
		has-[>svg]:grid-cols-[1rem_1fr] has-[>svg]:gap-x-3
		[&>svg]:mt-0.5 [&>svg]:size-4
	`,
	{
		defaultVariants: {
			variant: 'default',
		},
		variants: {
			variant: {
				default: `
					bg-kairo-paper text-kairo-ink
					[&>svg]:text-kairo-ink
				`,
				destructive: `
					bg-kairo-danger-soft text-kairo-danger-deep
					[&>svg]:text-kairo-danger-deep
				`,
				info: `
					bg-kairo-sky-soft text-kairo-sky-deep
					[&>svg]:text-kairo-sky-deep
				`,
				success: `
					bg-kairo-emerald-soft text-kairo-emerald-deep
					[&>svg]:text-kairo-emerald-deep
				`,
				warning: `
					bg-kairo-amber-soft text-kairo-amber-ink
					[&>svg]:text-kairo-amber-deep
				`,
			},
		},
	},
)

export interface AlertProps
	extends ComponentProps<'div'>,
	VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
	return (
		<div
			className={cn(alertVariants({ className, variant }))}
			data-slot="alert"
			data-variant={variant ?? 'default'}
			role="alert"
			{...props}
		/>
	)
}

export function AlertTitle({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('col-start-2 font-pixel text-xs/snug text-current', className)}
			data-slot="alert-title"
			{...props}
		/>
	)
}

export function AlertDescription({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('col-start-2 text-xs/relaxed opacity-90', className)}
			data-slot="alert-description"
			{...props}
		/>
	)
}

export function AlertAction({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('col-start-2 mt-2 flex items-center gap-2', className)}
			data-slot="alert-action"
			{...props}
		/>
	)
}
