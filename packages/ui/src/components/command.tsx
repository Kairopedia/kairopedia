import type { ComponentProps, ReactNode } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { Command as CommandPrimitive } from 'cmdk'
import { createContext, use } from 'react'
import {
	RoundedDrawer,
	RoundedDrawerBody,
	RoundedDrawerContent,
	RoundedDrawerProvider,
	RoundedDrawerTitle,
	RoundedDrawerVirtualKeyboardProvider,
} from 'rounded-drawer'

import { PixelSearchIcon } from '@/icons'
import { cn } from '@/lib/cn'
import { pinPageUnderDrawer } from '@/lib/drawer-scroll'
import { useIsMobile } from '@/lib/use-is-mobile'

const CommandSurfaceContext = createContext<'dialog' | 'drawer'>('dialog')

export function Command({ className, ...props }: ComponentProps<typeof CommandPrimitive>) {
	return (
		<CommandPrimitive
			className={cn(
				'flex w-full flex-col overflow-hidden pixel-window bg-kairo-paper text-kairo-ink',
				className,
			)}
			data-slot="command"
			{...props}
		/>
	)
}

export interface CommandDialogProps {
	children: ComponentProps<typeof CommandPrimitive>['children']
	className?: string
	defaultOpen?: boolean
	mobileDrawer?: boolean
	modal?: 'trap-focus' | boolean
	onOpenChange?: (open: boolean) => void
	open?: boolean
	shouldFilter?: boolean
	title?: string
}

export function CommandDialog({
	children,
	className,
	defaultOpen,
	mobileDrawer = true,
	modal = true,
	onOpenChange,
	open,
	shouldFilter,
	title = '命令检索',
}: CommandDialogProps) {
	const isMobile = useIsMobile()

	if (mobileDrawer && isMobile) {
		return (
			<CommandSurfaceContext value="drawer">
				<RoundedDrawerProvider>
					<RoundedDrawer
						defaultOpen={defaultOpen}
						modal={modal}
						onOpenChange={nextOpen => onOpenChange?.(nextOpen)}
						open={open}
						swipeDirection="down"
					>
						<RoundedDrawerVirtualKeyboardProvider>
							<RoundedDrawerContent
								className={cn(
									'flex h-[min(85dvh,calc(100dvh-20px))] flex-col overflow-hidden rounded-[38px] p-0 pb-(--kairo-drawer-toolbar-clearance,0px) text-left',
									className,
								)}
								overlayProps={{
									className: 'backdrop-blur-[2px]',
								}}
								portalProps={{
									keepMounted: false,
								}}
								data-slot="command-drawer-popup"
								ref={pinPageUnderDrawer}
							>
								<RoundedDrawerTitle className="sr-only">{title}</RoundedDrawerTitle>
								<div
									aria-hidden="true"
									className="flex shrink-0 items-center justify-center pt-2.5 pb-2"
									data-slot="command-drawer-handle"
								>
									<span className="h-1 w-9 rounded-full bg-kairo-border-soft/85" />
								</div>
								<RoundedDrawerBody
									className="flex min-h-0 flex-1 flex-col overflow-hidden"
									data-slot="command-drawer-body"
								>
									<CommandPrimitive
										className="flex min-h-0 flex-1 flex-col overflow-hidden bg-transparent text-kairo-ink"
										data-slot="command"
										shouldFilter={shouldFilter}
									>
										{children}
									</CommandPrimitive>
								</RoundedDrawerBody>
							</RoundedDrawerContent>
						</RoundedDrawerVirtualKeyboardProvider>
					</RoundedDrawer>
				</RoundedDrawerProvider>
			</CommandSurfaceContext>
		)
	}

	return (
		<CommandSurfaceContext value="dialog">
			<BaseDialog.Root
				defaultOpen={defaultOpen}
				modal={modal}
				onOpenChange={nextOpen => onOpenChange?.(nextOpen)}
				open={open}
			>
				<BaseDialog.Portal>
					<BaseDialog.Backdrop
						className="fixed inset-0 z-50 bg-kairo-backdrop backdrop-blur-[2px]"
						data-slot="command-dialog-backdrop"
					/>
					<BaseDialog.Popup
						className={cn(
							`
								fixed top-4 left-1/2 z-50 w-[min(34rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden pixel-popup bg-kairo-paper outline-none
								sm:top-[14vh] sm:w-[min(34rem,calc(100vw-2rem))]
							`,
							className,
						)}
						data-slot="command-dialog-popup"
					>
						<BaseDialog.Title className="sr-only">{title}</BaseDialog.Title>
						<CommandPrimitive
							className="flex w-full flex-col overflow-hidden bg-kairo-paper text-kairo-ink"
							data-slot="command"
							shouldFilter={shouldFilter}
						>
							{children}
						</CommandPrimitive>
					</BaseDialog.Popup>
				</BaseDialog.Portal>
			</BaseDialog.Root>
		</CommandSurfaceContext>
	)
}

export interface CommandInputProps extends ComponentProps<typeof CommandPrimitive.Input> {
	endAddon?: ReactNode
}

export function CommandInput({
	className,
	endAddon,
	...props
}: CommandInputProps) {
	const surface = use(CommandSurfaceContext)

	return (
		<div
			className={cn(
				'flex shrink-0 items-center gap-2.5',
				surface === 'drawer'
					? 'mx-4 mb-2 rounded-2xl border border-kairo-border-hairline bg-kairo-surface/65 px-3.5 py-2'
					: 'border-b border-kairo-border-hairline bg-kairo-surface/35 px-3.5 py-2.5',
			)}
			data-slot="command-input-wrapper"
		>
			<PixelSearchIcon className="size-4 shrink-0 text-kairo-ink-muted" />
			<CommandPrimitive.Input
				className={cn(
					`
						w-full bg-transparent text-sm text-kairo-ink
						placeholder:text-kairo-ink-muted/80
						focus:outline-none
					`,
					surface === 'drawer' && 'text-base',
					className,
				)}
				data-slot="command-input"
				{...props}
			/>
			{endAddon}
		</div>
	)
}

export function CommandList({
	className,
	...props
}: ComponentProps<typeof CommandPrimitive.List>) {
	const surface = use(CommandSurfaceContext)

	return (
		<CommandPrimitive.List
			className={cn(
				'overflow-y-auto',
				surface === 'drawer'
					? 'min-h-0 flex-1 overscroll-contain px-3 pt-1 pb-[calc(1.75rem+var(--drawer-keyboard-inset,0px))]'
					: 'max-h-80 p-2',
				className,
				surface === 'drawer' && 'max-h-none',
			)}
			data-slot="command-list"
			{...props}
		/>
	)
}

export function CommandEmpty({
	className,
	...props
}: ComponentProps<typeof CommandPrimitive.Empty>) {
	return (
		<CommandPrimitive.Empty
			className={cn('py-8 text-center font-pixel text-xs text-kairo-ink-muted', className)}
			data-slot="command-empty"
			{...props}
		/>
	)
}

export function CommandGroup({
	className,
	...props
}: ComponentProps<typeof CommandPrimitive.Group>) {
	return (
		<CommandPrimitive.Group
			className={cn(
				`
					overflow-hidden py-1
					**:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:font-pixel-en **:[[cmdk-group-heading]]:text-[10px] **:[[cmdk-group-heading]]:tracking-wider **:[[cmdk-group-heading]]:text-kairo-ink-muted **:[[cmdk-group-heading]]:uppercase
				`,
				className,
			)}
			data-slot="command-group"
			{...props}
		/>
	)
}

export function CommandItem({
	className,
	...props
}: ComponentProps<typeof CommandPrimitive.Item>) {
	const surface = use(CommandSurfaceContext)

	return (
		<CommandPrimitive.Item
			className={cn(
				`
					flex cursor-pointer items-center justify-between gap-3 text-kairo-ink outline-none select-none
					data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-45
					data-[selected=true]:bg-kairo-amber-soft/75 data-[selected=true]:text-kairo-amber-ink
				`,
				surface === 'drawer'
					? 'rounded-xl px-3 py-2.5 text-sm'
					: 'rounded-[4px] px-2.5 py-2 text-xs',
				className,
			)}
			data-slot="command-item"
			{...props}
		/>
	)
}

export function CommandSeparator({
	className,
	...props
}: ComponentProps<typeof CommandPrimitive.Separator>) {
	return (
		<CommandPrimitive.Separator
			className={cn('my-1.5 h-px bg-kairo-border-hairline', className)}
			data-slot="command-separator"
			{...props}
		/>
	)
}

export function CommandShortcut({ className, ...props }: ComponentProps<'span'>) {
	return (
		<span
			className={cn('ml-auto font-pixel-en text-[10px] text-kairo-ink-muted', className)}
			data-slot="command-shortcut"
			{...props}
		/>
	)
}

export function CommandFooter({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				`
					flex items-center justify-between gap-2 border-t border-kairo-border-hairline bg-kairo-surface/35 px-3.5 py-2 font-pixel-en
					text-[10px] text-kairo-ink-muted
				`,
				className,
			)}
			data-slot="command-footer"
			{...props}
		/>
	)
}
