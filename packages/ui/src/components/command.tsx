import type { ComponentProps, ReactNode } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { Command as CommandPrimitive } from 'cmdk'

import { PixelSearchIcon } from '@/icons'
import { cn } from '@/lib/cn'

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

export interface CommandDialogProps extends BaseDialog.Root.Props {
	children: ComponentProps<typeof CommandPrimitive>['children']
	className?: string
	title?: string
}

export function CommandDialog({
	children,
	className,
	title = '命令检索',
	...props
}: CommandDialogProps) {
	return (
		<BaseDialog.Root {...props}>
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
					>
						{children}
					</CommandPrimitive>
				</BaseDialog.Popup>
			</BaseDialog.Portal>
		</BaseDialog.Root>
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
	return (
		<div
			className="flex items-center gap-2.5 border-b border-kairo-border-hairline bg-kairo-surface/35 px-3.5 py-2.5"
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
	return (
		<CommandPrimitive.List
			className={cn('max-h-80 overflow-y-auto p-2', className)}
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
	return (
		<CommandPrimitive.Item
			className={cn(
				`
					flex cursor-pointer items-center justify-between gap-3 rounded-[4px] px-2.5 py-2 text-xs text-kairo-ink
					outline-none select-none
					data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-45
					data-[selected=true]:bg-kairo-amber-soft/75 data-[selected=true]:text-kairo-amber-ink
				`,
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
