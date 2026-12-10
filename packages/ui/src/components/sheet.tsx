import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'

import { PixelCloseIcon } from '@/icons'
import { cn } from '@/lib/cn'

export const Sheet = BaseDialog.Root
export const SheetTrigger = BaseDialog.Trigger
export const SheetClose = BaseDialog.Close

export interface SheetPopupProps extends BaseDialog.Popup.Props {
	side?: 'bottom' | 'left' | 'right' | 'top'
}

export function SheetPopup({
	children,
	className,
	side = 'right',
	...props
}: SheetPopupProps) {
	return (
		<BaseDialog.Portal>
			<BaseDialog.Backdrop
				className="fixed inset-0 z-50 bg-kairo-backdrop backdrop-blur-[2px]"
				data-slot="sheet-backdrop"
			/>
			<BaseDialog.Popup
				className={cn(
					'fixed z-50 flex flex-col overflow-hidden pixel-popup bg-kairo-paper text-kairo-ink outline-none',
					side === 'right' && 'inset-y-3 right-3 w-[min(24rem,calc(100vw-1.5rem))]',
					side === 'left' && 'inset-y-3 left-3 w-[min(24rem,calc(100vw-1.5rem))]',
					side === 'top' && 'inset-x-3 top-3 max-h-[80vh]',
					side === 'bottom' && 'inset-x-3 bottom-3 max-h-[80vh]',
					className,
				)}
				data-side={side}
				data-slot="sheet-popup"
				{...props}
			>
				{children}
				<BaseDialog.Close
					className="
						absolute top-2.5 right-2.5 inline-flex size-6 cursor-pointer items-center justify-center pixel-box bg-kairo-paper
						text-kairo-ink
						hover:bg-kairo-danger-soft hover:text-kairo-danger-deep
					"
					aria-label="关闭抽屉"
					data-slot="sheet-close-button"
				>
					<PixelCloseIcon className="size-3.5" />
				</BaseDialog.Close>
			</BaseDialog.Popup>
		</BaseDialog.Portal>
	)
}

export function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-col gap-1 border-b border-kairo-border-hairline bg-kairo-sky-soft/75 px-4 py-3 pr-11 text-kairo-sky-deep',
				className,
			)}
			data-slot="sheet-header"
			{...props}
		/>
	)
}

export function SheetTitle({ className, ...props }: BaseDialog.Title.Props) {
	return (
		<BaseDialog.Title
			className={cn('font-pixel text-sm/snug', className)}
			data-slot="sheet-title"
			{...props}
		/>
	)
}

export function SheetDescription({ className, ...props }: BaseDialog.Description.Props) {
	return (
		<BaseDialog.Description
			className={cn('text-xs/relaxed text-kairo-ink-muted', className)}
			data-slot="sheet-description"
			{...props}
		/>
	)
}

export function SheetBody({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('flex-1 overflow-y-auto p-4 text-sm', className)}
			data-slot="sheet-body"
			{...props}
		/>
	)
}

export function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-wrap items-center justify-end gap-2 border-t border-kairo-border-hairline bg-kairo-surface/40 px-4 py-3',
				className,
			)}
			data-slot="sheet-footer"
			{...props}
		/>
	)
}
