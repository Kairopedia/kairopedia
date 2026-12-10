import type { ComponentProps } from 'react'

import { cn } from '@/lib/cn'

export function Table({ className, ...props }: ComponentProps<'table'>) {
	return (
		<div
			className="relative w-full overflow-x-auto pixel-window bg-kairo-paper"
			data-slot="table-container"
		>
			<table
				className={cn('w-full border-collapse text-left text-sm text-kairo-ink', className)}
				data-slot="table"
				{...props}
			/>
		</div>
	)
}

export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
	return (
		<thead
			className={cn('border-b-2 border-kairo-ink bg-kairo-surface', className)}
			data-slot="table-header"
			{...props}
		/>
	)
}

export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
	return (
		<tbody
			className={cn('divide-y-2 divide-kairo-border-soft/60', className)}
			data-slot="table-body"
			{...props}
		/>
	)
}

export function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
	return (
		<tfoot
			className={cn('border-t-2 border-kairo-ink bg-kairo-surface/65 font-pixel text-xs', className)}
			data-slot="table-footer"
			{...props}
		/>
	)
}

export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
	return (
		<tr
			className={cn(
				`
					transition-colors
					hover:bg-kairo-amber-soft/35
					data-[state=selected]:bg-kairo-amber-soft/60
				`,
				className,
			)}
			data-slot="table-row"
			{...props}
		/>
	)
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
	return (
		<th
			className={cn(
				'h-10 px-3.5 text-left align-middle font-pixel text-xs whitespace-nowrap text-kairo-ink',
				className,
			)}
			data-slot="table-head"
			{...props}
		/>
	)
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
	return (
		<td
			className={cn('px-3.5 py-2.5 align-middle text-xs/relaxed', className)}
			data-slot="table-cell"
			{...props}
		/>
	)
}

export function TableCaption({ className, ...props }: ComponentProps<'caption'>) {
	return (
		<caption
			className={cn('mt-3 font-pixel text-xs text-kairo-ink-muted', className)}
			data-slot="table-caption"
			{...props}
		/>
	)
}
