import type { ComponentProps } from 'react'

import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog'

import { cn } from '@/lib/cn'

export const AlertDialog = BaseAlertDialog.Root
export const AlertDialogTrigger = BaseAlertDialog.Trigger
export const AlertDialogClose = BaseAlertDialog.Close

export function AlertDialogPopup({ className, ...props }: BaseAlertDialog.Popup.Props) {
	return (
		<BaseAlertDialog.Portal>
			<BaseAlertDialog.Backdrop
				className="fixed inset-0 z-50 bg-kairo-backdrop backdrop-blur-[2px]"
				data-slot="alert-dialog-backdrop"
			/>
			<BaseAlertDialog.Popup
				className={cn(
					`
						fixed top-1/2 left-1/2 z-50 flex w-[min(28rem,calc(100vw-2rem))] -translate-1/2 flex-col overflow-hidden pixel-popup
						bg-kairo-paper text-kairo-ink outline-none
					`,
					className,
				)}
				data-slot="alert-dialog-popup"
				{...props}
			/>
		</BaseAlertDialog.Portal>
	)
}

export function AlertDialogHeader({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-col gap-1 border-b border-kairo-border-hairline bg-kairo-rose-soft/75 px-4 py-3 text-kairo-rose-deep',
				className,
			)}
			data-slot="alert-dialog-header"
			{...props}
		/>
	)
}

export function AlertDialogTitle({ className, ...props }: BaseAlertDialog.Title.Props) {
	return (
		<BaseAlertDialog.Title
			className={cn('font-pixel text-sm/snug', className)}
			data-slot="alert-dialog-title"
			{...props}
		/>
	)
}

export function AlertDialogDescription({ className, ...props }: BaseAlertDialog.Description.Props) {
	return (
		<BaseAlertDialog.Description
			className={cn('p-4 text-xs/relaxed text-kairo-ink-muted', className)}
			data-slot="alert-dialog-description"
			{...props}
		/>
	)
}

export function AlertDialogFooter({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-wrap items-center justify-end gap-2.5 border-t border-kairo-border-hairline bg-kairo-surface/40 px-4 py-3',
				className,
			)}
			data-slot="alert-dialog-footer"
			{...props}
		/>
	)
}
