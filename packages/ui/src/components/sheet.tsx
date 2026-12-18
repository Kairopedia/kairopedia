import type { ComponentProps, ReactNode } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { createContext, use } from 'react'
import {
	RoundedDrawer,
	RoundedDrawerBody,
	RoundedDrawerClose,
	RoundedDrawerContent,
	RoundedDrawerDescription,
	RoundedDrawerProvider,
	RoundedDrawerTitle,
	RoundedDrawerTrigger,
	RoundedDrawerVirtualKeyboardProvider,
} from 'rounded-drawer'

import { PixelCloseIcon } from '@/icons'
import { cn } from '@/lib/cn'
import { pinPageUnderDrawer } from '@/lib/drawer-scroll'
import { useIsMobile } from '@/lib/use-is-mobile'

const SheetSurfaceContext = createContext<'dialog' | 'drawer'>('dialog')

export interface SheetProps {
	children?: ReactNode
	defaultOpen?: boolean
	mobileDrawer?: boolean
	modal?: 'trap-focus' | boolean
	onOpenChange?: (open: boolean) => void
	open?: boolean
}

export function Sheet({
	children,
	defaultOpen,
	mobileDrawer = false,
	modal = true,
	onOpenChange,
	open,
}: SheetProps) {
	const isMobile = useIsMobile()

	if (mobileDrawer && isMobile) {
		return (
			<SheetSurfaceContext value="drawer">
				<RoundedDrawerProvider>
					<RoundedDrawer
						defaultOpen={defaultOpen}
						modal={modal}
						onOpenChange={nextOpen => onOpenChange?.(nextOpen)}
						open={open}
						swipeDirection="down"
					>
						<RoundedDrawerVirtualKeyboardProvider>
							{children}
						</RoundedDrawerVirtualKeyboardProvider>
					</RoundedDrawer>
				</RoundedDrawerProvider>
			</SheetSurfaceContext>
		)
	}

	return (
		<SheetSurfaceContext value="dialog">
			<BaseDialog.Root
				defaultOpen={defaultOpen}
				modal={modal}
				onOpenChange={nextOpen => onOpenChange?.(nextOpen)}
				open={open}
			>
				{children}
			</BaseDialog.Root>
		</SheetSurfaceContext>
	)
}

export function SheetTrigger({
	children,
	className,
	render,
	...props
}: BaseDialog.Trigger.Props) {
	const surface = use(SheetSurfaceContext)

	if (surface === 'drawer') {
		return (
			<RoundedDrawerTrigger
				className={typeof className === 'string' ? className : undefined}
				render={render as ComponentProps<typeof RoundedDrawerTrigger>['render']}
			>
				{children}
			</RoundedDrawerTrigger>
		)
	}

	return (
		<BaseDialog.Trigger className={className} render={render} {...props}>
			{children}
		</BaseDialog.Trigger>
	)
}

export function SheetClose({
	children,
	className,
	render,
	...props
}: BaseDialog.Close.Props) {
	const surface = use(SheetSurfaceContext)

	if (surface === 'drawer') {
		return (
			<RoundedDrawerClose
				className={typeof className === 'string' ? className : undefined}
				render={render as ComponentProps<typeof RoundedDrawerClose>['render']}
			>
				{children}
			</RoundedDrawerClose>
		)
	}

	return (
		<BaseDialog.Close className={className} render={render} {...props}>
			{children}
		</BaseDialog.Close>
	)
}

export interface SheetPopupProps extends BaseDialog.Popup.Props {
	side?: 'bottom' | 'left' | 'right' | 'top'
}

export function SheetPopup({
	children,
	className,
	side = 'right',
	...props
}: SheetPopupProps) {
	const surface = use(SheetSurfaceContext)

	if (surface === 'drawer') {
		return (
			<RoundedDrawerContent
				className={cn(
					'flex h-[min(84dvh,calc(100dvh-20px))] flex-col overflow-hidden rounded-[38px] p-0 pb-(--kairo-drawer-toolbar-clearance,0px) text-left',
					typeof className === 'string' ? className : undefined,
				)}
				overlayProps={{
					className: 'backdrop-blur-[2px]',
				}}
				portalProps={{
					keepMounted: false,
				}}
				data-side="bottom"
				data-slot="sheet-drawer-popup"
				ref={pinPageUnderDrawer}
			>
				<div
					aria-hidden="true"
					className="flex shrink-0 items-center justify-center pt-2.5 pb-1.5"
					data-slot="sheet-drawer-handle"
				>
					<span className="h-1 w-9 rounded-full bg-kairo-border-soft/85" />
				</div>
				{children}
				<RoundedDrawerClose
					className="
						absolute top-4 right-5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border
						border-kairo-border-hairline bg-kairo-surface text-kairo-ink
						hover:bg-kairo-danger-soft hover:text-kairo-danger-deep
					"
					aria-label="关闭抽屉"
					data-slot="sheet-close-button"
				>
					<PixelCloseIcon className="size-3.5" />
				</RoundedDrawerClose>
			</RoundedDrawerContent>
		)
	}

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
	const surface = use(SheetSurfaceContext)

	return (
		<div
			className={cn(
				'flex shrink-0 flex-col gap-1 border-b border-kairo-border-hairline',
				surface === 'drawer'
					? 'bg-transparent px-5 pt-1 pr-14 pb-3 text-kairo-ink'
					: 'bg-kairo-sky-soft/75 px-4 py-3 pr-11 text-kairo-sky-deep',
				className,
			)}
			data-slot="sheet-header"
			{...props}
		/>
	)
}

export function SheetTitle({ className, ...props }: BaseDialog.Title.Props) {
	const surface = use(SheetSurfaceContext)

	if (surface === 'drawer') {
		return (
			<RoundedDrawerTitle
				className={cn(
					'font-pixel text-sm/snug text-kairo-ink',
					typeof className === 'string' ? className : undefined,
				)}
				data-slot="sheet-title"
			>
				{props.children}
			</RoundedDrawerTitle>
		)
	}

	return (
		<BaseDialog.Title
			className={cn('font-pixel text-sm/snug', className)}
			data-slot="sheet-title"
			{...props}
		/>
	)
}

export function SheetDescription({ className, ...props }: BaseDialog.Description.Props) {
	const surface = use(SheetSurfaceContext)

	if (surface === 'drawer') {
		return (
			<RoundedDrawerDescription
				className={cn(
					'text-xs/relaxed text-kairo-ink-muted',
					typeof className === 'string' ? className : undefined,
				)}
				data-slot="sheet-description"
			>
				{props.children}
			</RoundedDrawerDescription>
		)
	}

	return (
		<BaseDialog.Description
			className={cn('text-xs/relaxed text-kairo-ink-muted', className)}
			data-slot="sheet-description"
			{...props}
		/>
	)
}

export function SheetBody({ className, ...props }: ComponentProps<'div'>) {
	const surface = use(SheetSurfaceContext)

	if (surface === 'drawer') {
		return (
			<RoundedDrawerBody
				className={cn(
					'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+var(--drawer-keyboard-inset,0px))] text-sm',
					className,
				)}
				data-slot="sheet-body"
				{...props}
			/>
		)
	}

	return (
		<div
			className={cn('flex-1 overflow-y-auto p-4 text-sm', className)}
			data-slot="sheet-body"
			{...props}
		/>
	)
}

export function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
	const surface = use(SheetSurfaceContext)

	return (
		<div
			className={cn(
				'flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-kairo-border-hairline',
				surface === 'drawer'
					? 'bg-transparent px-5 pt-3 pb-5'
					: 'bg-kairo-surface/40 px-4 py-3',
				className,
			)}
			data-slot="sheet-footer"
			{...props}
		/>
	)
}
