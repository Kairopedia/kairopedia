import type { ComponentProps } from 'react'

import { cn } from '@/lib/cn'

export function Empty({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-col items-center justify-center gap-3 pixel-window bg-kairo-paper px-6 py-10 text-center',
				className,
			)}
			data-slot="empty"
			{...props}
		/>
	)
}

export function EmptyIcon({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'inline-flex size-10 items-center justify-center pixel-box bg-kairo-surface text-kairo-ink-muted',
				className,
			)}
			data-slot="empty-icon"
			{...props}
		/>
	)
}

export function EmptyTitle({ className, ...props }: ComponentProps<'h3'>) {
	return (
		<h3
			className={cn('font-pixel text-sm text-kairo-ink', className)}
			data-slot="empty-title"
			{...props}
		/>
	)
}

export function EmptyDescription({ className, ...props }: ComponentProps<'p'>) {
	return (
		<p
			className={cn('max-w-sm text-xs/relaxed text-kairo-ink-muted', className)}
			data-slot="empty-description"
			{...props}
		/>
	)
}

export function EmptyAction({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('mt-1 flex flex-wrap items-center justify-center gap-2', className)}
			data-slot="empty-action"
			{...props}
		/>
	)
}
