import type { ComponentProps } from 'react'

import { Input as BaseInput } from '@base-ui/react/input'

import { cn } from '@/lib/cn'

export function Input({ className, ...props }: BaseInput.Props) {
	return (
		<BaseInput
			className={cn(
				`
					flex h-9 w-full pixel-well bg-kairo-paper px-3 py-1.5 text-sm text-kairo-ink
					placeholder:text-kairo-ink-muted/75
					focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kairo-amber-deep
					disabled:cursor-not-allowed disabled:opacity-50
					aria-invalid:bg-kairo-danger-soft/40
				`,
				className,
			)}
			data-slot="input"
			{...props}
		/>
	)
}

export function InputGroup({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				`
					flex h-9 w-full items-center pixel-well bg-kairo-paper
					focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-kairo-amber-deep
					**:data-[slot=input]:h-full **:data-[slot=input]:border-0 **:data-[slot=input]:bg-transparent **:data-[slot=input]:shadow-none **:data-[slot=input]:outline-none
				`,
				className,
			)}
			data-slot="input-group"
			{...props}
		/>
	)
}

export function InputAddon({ className, ...props }: ComponentProps<'span'>) {
	return (
		<span
			className={cn(
				'inline-flex h-full shrink-0 items-center px-2.5 font-pixel text-xs text-kairo-ink-muted select-none',
				className,
			)}
			data-slot="input-addon"
			{...props}
		/>
	)
}
