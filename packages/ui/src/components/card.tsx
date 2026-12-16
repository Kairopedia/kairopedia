import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export interface CardProps extends ComponentProps<'div'> {
	interactive?: boolean
	variant?: 'default' | 'window'
}

export function Card({
	className,
	interactive = false,
	variant = 'default',
	...props
}: CardProps) {
	return (
		<div
			className={cn(
				'flex flex-col bg-kairo-paper text-kairo-ink',
				variant === 'window'
					? 'pixel-frame'
					: interactive
						? 'pixel-window-hover'
						: 'pixel-window',
				className,
			)}
			data-interactive={interactive ? '' : undefined}
			data-slot="card"
			data-variant={variant}
			{...props}
		/>
	)
}

const titleBarVariants = cva(
	`
		flex items-center justify-between gap-3 border-b border-kairo-border-hairline px-3.5 py-2 font-pixel text-xs
		leading-none select-none
	`,
	{
		defaultVariants: {
			tone: 'surface',
		},
		variants: {
			tone: {
				amber: 'bg-kairo-amber-soft/75 text-kairo-amber-deep',
				emerald: 'bg-kairo-emerald-soft/75 text-kairo-emerald-deep',
				ink: 'border-kairo-ink bg-kairo-ink text-kairo-paper',
				rose: 'bg-kairo-rose-soft/80 text-kairo-rose-deep',
				sky: 'bg-kairo-sky-soft/80 text-kairo-sky-deep',
				surface: 'bg-kairo-surface/75 text-kairo-ink-muted',
				violet: 'bg-kairo-violet-soft/80 text-kairo-violet-deep',
			},
		},
	},
)

export interface CardTitleBarProps
	extends ComponentProps<'div'>,
	VariantProps<typeof titleBarVariants> {
	rivets?: boolean
}

export function CardTitleBar({
	children,
	className,
	rivets = true,
	tone,
	...props
}: CardTitleBarProps) {
	return (
		<div
			className={cn(titleBarVariants({ className, tone }))}
			data-slot="card-titlebar"
			data-tone={tone ?? 'surface'}
			{...props}
		>
			<div className="flex min-w-0 items-center gap-2">
				{rivets && (
					<span aria-hidden="true" className="inline-flex items-center gap-1 opacity-65">
						<span className="size-1.5 bg-current" />
						<span className="size-1.5 bg-current opacity-50" />
					</span>
				)}
				<span className="truncate">{children}</span>
			</div>
			{rivets && (
				<span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1 opacity-55">
					<span className="size-1.5 bg-current" />
				</span>
			)}
		</div>
	)
}

export function CardHeader({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('flex items-start justify-between gap-3 px-4 pt-4', className)}
			data-slot="card-header"
			{...props}
		/>
	)
}

export function CardTitle({ className, ...props }: ComponentProps<'h3'>) {
	return (
		<h3
			className={cn('font-pixel text-sm/snug text-kairo-ink', className)}
			data-slot="card-title"
			{...props}
		/>
	)
}

export function CardDescription({ className, ...props }: ComponentProps<'p'>) {
	return (
		<p
			className={cn('mt-1 text-xs/relaxed text-kairo-ink-muted', className)}
			data-slot="card-description"
			{...props}
		/>
	)
}

export function CardAction({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('flex shrink-0 items-center gap-2', className)}
			data-slot="card-action"
			{...props}
		/>
	)
}

export function CardContent({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('p-4', className)}
			data-slot="card-content"
			{...props}
		/>
	)
}

export function CardFooter({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex items-center justify-between gap-3 border-t border-kairo-border-hairline bg-kairo-surface/30 px-4 py-2.5',
				className,
			)}
			data-slot="card-footer"
			{...props}
		/>
	)
}
