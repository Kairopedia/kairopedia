import type { ComponentProps } from 'react'

import { buttonVariants } from '@/components/button'
import { PixelChevronLeftIcon, PixelChevronRightIcon, PixelDotsHorizontalIcon } from '@/icons'
import { cn } from '@/lib/cn'

export function Pagination({ className, ...props }: ComponentProps<'nav'>) {
	return (
		<nav
			aria-label="分页导航"
			className={cn('mx-auto flex w-full justify-center', className)}
			data-slot="pagination"
			{...props}
		/>
	)
}

export function PaginationContent({ className, ...props }: ComponentProps<'ul'>) {
	return (
		<ul
			className={cn('flex flex-row items-center gap-2', className)}
			data-slot="pagination-content"
			{...props}
		/>
	)
}

export function PaginationItem({ ...props }: ComponentProps<'li'>) {
	return <li data-slot="pagination-item" {...props} />
}

export interface PaginationLinkProps extends ComponentProps<'a'> {
	isActive?: boolean
}

export function PaginationLink({
	className,
	isActive,
	...props
}: PaginationLinkProps) {
	return (
		<a
			className={cn(
				buttonVariants({
					size: 'sm',
					variant: isActive ? 'primary' : 'outline',
				}),
				'min-w-8 no-underline',
				className,
			)}
			aria-current={isActive ? 'page' : undefined}
			data-active={isActive ? '' : undefined}
			data-slot="pagination-link"
			{...props}
		/>
	)
}

export function PaginationPrevious({ className, ...props }: ComponentProps<'a'>) {
	return (
		<PaginationLink
			aria-label="上一页"
			className={cn('gap-1 px-2.5', className)}
			{...props}
		>
			<PixelChevronLeftIcon className="size-3.5" />
			<span>上一页</span>
		</PaginationLink>
	)
}

export function PaginationNext({ className, ...props }: ComponentProps<'a'>) {
	return (
		<PaginationLink
			aria-label="下一页"
			className={cn('gap-1 px-2.5', className)}
			{...props}
		>
			<span>下一页</span>
			<PixelChevronRightIcon className="size-3.5" />
		</PaginationLink>
	)
}

export function PaginationEllipsis({ className, ...props }: ComponentProps<'span'>) {
	return (
		<span
			aria-hidden="true"
			className={cn('inline-flex size-7 items-center justify-center text-kairo-ink-muted', className)}
			data-slot="pagination-ellipsis"
			{...props}
		>
			<PixelDotsHorizontalIcon className="size-4" />
		</span>
	)
}
