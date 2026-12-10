import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export interface CardProps extends ComponentProps<'div'> {
	interactive?: boolean
}

export function Card({ className, interactive = false, ...props }: CardProps) {
	return (
		<div
			className={cn(
				'flex flex-col bg-kairo-paper text-kairo-ink',
				interactive ? 'pixel-window-hover' : 'pixel-window',
				className,
			)}
			data-interactive={interactive ? '' : undefined}
			data-slot="card"
			{...props}
		/>
	)
}

const titleBarVariants = cva(
	`
		flex items-center justify-between gap-3 border-b-2 border-kairo-ink px-3.5 py-2 font-pixel text-xs
		leading-none select-none
	`,
	{
		defaultVariants: {
			tone: 'amber',
		},
		variants: {
			tone: {
				amber: 'bg-kairo-amber text-kairo-amber-ink',
				emerald: 'bg-kairo-emerald text-kairo-ink',
				ink: 'bg-kairo-ink text-kairo-paper',
				rose: 'bg-kairo-rose text-white',
				sky: 'bg-kairo-sky text-kairo-ink',
				surface: 'bg-kairo-surface text-kairo-ink',
				violet: 'bg-kairo-violet text-white',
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
			data-tone={tone ?? 'amber'}
			{...props}
		>
			<div className="flex min-w-0 items-center gap-2">
				{rivets && (
					<span aria-hidden="true" className="inline-flex items-center gap-1 opacity-75">
						<span className="size-1.5 bg-current" />
						<span className="size-1.5 bg-current opacity-60" />
					</span>
				)}
				<span className="truncate">{children}</span>
			</div>
			{rivets && (
				<span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1 opacity-75">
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
				'flex items-center justify-between gap-3 border-t-2 border-kairo-border-soft/70 bg-kairo-surface/45 px-4 py-2.5',
				className,
			)}
			data-slot="card-footer"
			{...props}
		/>
	)
}
