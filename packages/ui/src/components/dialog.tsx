import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { PixelCloseIcon } from '@/icons'
import { cn } from '@/lib/cn'

export const Dialog = BaseDialog.Root
export const DialogTrigger = BaseDialog.Trigger
export const DialogClose = BaseDialog.Close

export function DialogPopup({
	children,
	className,
	showClose = true,
	...props
}: BaseDialog.Popup.Props & { showClose?: boolean }) {
	return (
		<BaseDialog.Portal>
			<BaseDialog.Backdrop
				className="fixed inset-0 z-50 bg-kairo-backdrop backdrop-blur-[2px]"
				data-slot="dialog-backdrop"
			/>
			<BaseDialog.Popup
				className={cn(
					`
						fixed top-1/2 left-1/2 z-50 flex w-[min(32rem,calc(100vw-2rem))] -translate-1/2 flex-col overflow-hidden pixel-popup
						bg-kairo-paper text-kairo-ink outline-none
					`,
					className,
				)}
				data-slot="dialog-popup"
				{...props}
			>
				{children}
				{showClose && (
					<BaseDialog.Close
						className="
							absolute top-2.5 right-2.5 inline-flex size-6 cursor-pointer items-center justify-center pixel-box bg-kairo-paper
							text-kairo-ink
							hover:bg-kairo-danger-soft hover:text-kairo-danger-deep
						"
						aria-label="关闭窗口"
						data-slot="dialog-close-button"
					>
						<PixelCloseIcon className="size-3.5" />
					</BaseDialog.Close>
				)}
			</BaseDialog.Popup>
		</BaseDialog.Portal>
	)
}

export function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-col gap-1 border-b border-kairo-border-hairline bg-kairo-amber-soft/65 px-4 py-3 pr-11 text-kairo-ink',
				className,
			)}
			data-slot="dialog-header"
			{...props}
		/>
	)
}

export function DialogTitle({ className, ...props }: BaseDialog.Title.Props) {
	return (
		<BaseDialog.Title
			className={cn('font-pixel text-sm/snug', className)}
			data-slot="dialog-title"
			{...props}
		/>
	)
}

export function DialogDescription({ className, ...props }: BaseDialog.Description.Props) {
	return (
		<BaseDialog.Description
			className={cn('text-xs/relaxed text-kairo-ink-muted', className)}
			data-slot="dialog-description"
			{...props}
		/>
	)
}

export function DialogBody({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('flex flex-col gap-4 p-4 text-sm', className)}
			data-slot="dialog-body"
			{...props}
		/>
	)
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-wrap items-center justify-end gap-2.5 border-t border-kairo-border-hairline bg-kairo-surface/40 px-4 py-3',
				className,
			)}
			data-slot="dialog-footer"
			{...props}
		/>
	)
}
