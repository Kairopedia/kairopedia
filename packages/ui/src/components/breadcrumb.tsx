import type { ComponentProps } from 'react'

import { PixelChevronRightIcon } from '@/icons'
import { cn } from '@/lib/cn'

export function Breadcrumb({ ...props }: ComponentProps<'nav'>) {
	return <nav aria-label="面包屑" data-slot="breadcrumb" {...props} />
}

export function BreadcrumbList({ className, ...props }: ComponentProps<'ol'>) {
	return (
		<ol
			className={cn(
				'flex flex-wrap items-center gap-1.5 font-pixel text-xs text-kairo-ink-muted',
				className,
			)}
			data-slot="breadcrumb-list"
			{...props}
		/>
	)
}

export function BreadcrumbItem({ className, ...props }: ComponentProps<'li'>) {
	return (
		<li
			className={cn('inline-flex items-center gap-1.5', className)}
			data-slot="breadcrumb-item"
			{...props}
		/>
	)
}

export function BreadcrumbLink({ className, ...props }: ComponentProps<'a'>) {
	return (
		<a
			className={cn(
				`
					text-kairo-ink-muted no-underline transition-colors
					hover:text-kairo-amber-deep hover:underline
				`,
				className,
			)}
			data-slot="breadcrumb-link"
			{...props}
		/>
	)
}

export function BreadcrumbPage({ className, ...props }: ComponentProps<'span'>) {
	return (
		<span
			aria-current="page"
			className={cn('text-kairo-ink', className)}
			data-slot="breadcrumb-page"
			{...props}
		/>
	)
}

export function BreadcrumbSeparator({ children, className, ...props }: ComponentProps<'li'>) {
	return (
		<li
			aria-hidden="true"
			className={cn('text-kairo-border-soft', className)}
			data-slot="breadcrumb-separator"
			role="presentation"
			{...props}
		>
			{children ?? <PixelChevronRightIcon className="size-3" />}
		</li>
	)
}
