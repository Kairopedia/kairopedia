import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export function Timeline({ className, ...props }: ComponentProps<'ol'>) {
	return (
		<ol
			className={cn(
				`
					relative space-y-3.5 pl-5
					before:absolute before:inset-y-4 before:left-[6px] before:w-px before:bg-kairo-border-hairline before:content-[\'\']
				`,
				className,
			)}
			data-slot="timeline"
			{...props}
		/>
	)
}

export function TimelineItem({ className, ...props }: ComponentProps<'li'>) {
	return (
		<li
			className={cn('relative', className)}
			data-slot="timeline-item"
			{...props}
		/>
	)
}

const timelineDotVariants = cva(
	'absolute top-5 left-[-18px] size-2.5 ring-3 ring-kairo-canvas',
	{
		defaultVariants: {
			tone: 'amber',
		},
		variants: {
			tone: {
				amber: 'bg-kairo-amber',
				emerald: 'bg-kairo-emerald',
				ink: 'bg-kairo-ink',
				rose: 'bg-kairo-rose',
				sky: 'bg-kairo-sky',
				violet: 'bg-kairo-violet',
			},
		},
	},
)

export interface TimelineDotProps
	extends ComponentProps<'span'>,
	VariantProps<typeof timelineDotVariants> {}

export function TimelineDot({ className, tone, ...props }: TimelineDotProps) {
	return (
		<span
			aria-hidden="true"
			className={cn(timelineDotVariants({ className, tone }))}
			data-slot="timeline-dot"
			{...props}
		/>
	)
}

export function TimelineHeader({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('mb-2.5 flex flex-wrap items-center justify-between gap-2', className)}
			data-slot="timeline-header"
			{...props}
		/>
	)
}

export function TimelineContent({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('pixel-window-hover bg-kairo-paper p-4', className)}
			data-slot="timeline-content"
			{...props}
		/>
	)
}
