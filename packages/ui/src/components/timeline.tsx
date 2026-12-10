import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/cn'

export function Timeline({ className, ...props }: ComponentProps<'ol'>) {
	return (
		<ol
			className={cn(
				`
					relative space-y-4 pl-6
					before:absolute before:inset-y-3 before:left-[7px] before:w-0.5 before:bg-kairo-ink/35 before:content-[\'\']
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
	'absolute top-4 left-[-22px] size-3 border-2 border-kairo-ink',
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
			className={cn('mb-2 flex flex-wrap items-center justify-between gap-2', className)}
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
