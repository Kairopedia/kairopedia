import type { ComponentProps } from 'react'

import { Avatar as BaseAvatar } from '@base-ui/react/avatar'

import { cn } from '@/lib/cn'

export function Avatar({ className, ...props }: BaseAvatar.Root.Props) {
	return (
		<BaseAvatar.Root
			className={cn(
				`
					relative inline-flex size-10 shrink-0 items-center justify-center overflow-hidden pixel-box bg-kairo-surface align-middle
					select-none
				`,
				className,
			)}
			data-slot="avatar"
			{...props}
		/>
	)
}

export function AvatarImage({ className, ...props }: BaseAvatar.Image.Props) {
	return (
		<BaseAvatar.Image
			className={cn('size-full object-cover', className)}
			data-slot="avatar-image"
			{...props}
		/>
	)
}

export function AvatarFallback({ className, ...props }: BaseAvatar.Fallback.Props) {
	return (
		<BaseAvatar.Fallback
			className={cn(
				'flex size-full items-center justify-center bg-kairo-amber-soft font-pixel text-xs text-kairo-amber-ink',
				className,
			)}
			data-slot="avatar-fallback"
			{...props}
		/>
	)
}

export function AvatarGroup({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('flex items-center -space-x-2', className)}
			data-slot="avatar-group"
			{...props}
		/>
	)
}
