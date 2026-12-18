import { NavigationMenu as BaseNavigationMenu } from '@base-ui/react/navigation-menu'

import { cn } from '@/lib/cn'

export function NavigationMenu({ className, ...props }: BaseNavigationMenu.Root.Props) {
	return (
		<BaseNavigationMenu.Root
			className={cn(className)}
			data-slot="navigation-menu"
			{...props}
		/>
	)
}

export function NavigationMenuList({ className, ...props }: BaseNavigationMenu.List.Props) {
	return (
		<BaseNavigationMenu.List
			className={cn('flex items-center gap-1', className)}
			data-slot="navigation-menu-list"
			{...props}
		/>
	)
}

export function NavigationMenuItem(props: BaseNavigationMenu.Item.Props) {
	return <BaseNavigationMenu.Item data-slot="navigation-menu-item" {...props} />
}

export function NavigationMenuTrigger({ className, ...props }: BaseNavigationMenu.Trigger.Props) {
	return (
		<BaseNavigationMenu.Trigger
			className={cn(
				`
					inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-pixel text-xs text-kairo-ink-muted no-underline
					transition-colors outline-none
					hover:bg-kairo-surface/75 hover:text-kairo-ink hover:no-underline
					focus-visible:ring-2 focus-visible:ring-kairo-amber/60
					data-active:bg-kairo-surface data-active:text-kairo-ink
					data-popup-open:bg-kairo-surface data-popup-open:text-kairo-ink
				`,
				className,
			)}
			data-slot="navigation-menu-trigger"
			{...props}
		/>
	)
}

export function NavigationMenuIcon({ className, ...props }: BaseNavigationMenu.Icon.Props) {
	return (
		<BaseNavigationMenu.Icon
			className={cn(
				`
					transition-transform duration-150
					data-popup-open:rotate-180
				`,
				className,
			)}
			data-slot="navigation-menu-icon"
			{...props}
		/>
	)
}

export function NavigationMenuContent({ className, ...props }: BaseNavigationMenu.Content.Props) {
	return (
		<BaseNavigationMenu.Content
			className={cn(
				`
					transition-[opacity,translate] duration-200 ease-out
					data-ending-style:opacity-0
					data-starting-style:opacity-0
					data-ending-style:data-[activation-direction=left]:translate-x-1/4
					data-starting-style:data-[activation-direction=left]:-translate-x-1/4
					data-ending-style:data-[activation-direction=right]:-translate-x-1/4
					data-starting-style:data-[activation-direction=right]:translate-x-1/4
				`,
				className,
			)}
			data-slot="navigation-menu-content"
			{...props}
		/>
	)
}

export function NavigationMenuLink({ className, ...props }: BaseNavigationMenu.Link.Props) {
	return (
		<BaseNavigationMenu.Link
			className={cn(
				`
					block rounded-[6px] px-3 py-2.5 no-underline transition-colors outline-none
					hover:bg-kairo-surface hover:no-underline
					focus-visible:bg-kairo-surface
					data-active:bg-kairo-surface
				`,
				className,
			)}
			data-slot="navigation-menu-link"
			{...props}
		/>
	)
}

export interface NavigationMenuPopupProps extends BaseNavigationMenu.Popup.Props {
	align?: BaseNavigationMenu.Positioner.Props['align']
	collisionPadding?: BaseNavigationMenu.Positioner.Props['collisionPadding']
	positionerClassName?: string
	sideOffset?: BaseNavigationMenu.Positioner.Props['sideOffset']
	viewportClassName?: string
}

export function NavigationMenuPopup({
	align = 'start',
	className,
	collisionPadding = 16,
	positionerClassName,
	sideOffset = 14,
	viewportClassName,
	...props
}: NavigationMenuPopupProps) {
	return (
		<BaseNavigationMenu.Portal>
			<BaseNavigationMenu.Positioner
				className={cn(
					`
						z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[top,left] duration-200 ease-out
						before:absolute before:inset-x-0 before:-top-3.5 before:h-3.5 before:content-['']
						data-instant:transition-none
					`,
					positionerClassName,
				)}
				align={align}
				collisionPadding={collisionPadding}
				data-slot="navigation-menu-positioner"
				sideOffset={sideOffset}
			>
				<BaseNavigationMenu.Popup
					className={cn(
						`
							relative h-(--popup-height) w-(--popup-width) origin-(--transform-origin) overflow-hidden pixel-popup bg-kairo-paper text-kairo-ink transition-[opacity,scale,width,height] duration-200
							ease-out outline-none
							data-ending-style:scale-95 data-ending-style:opacity-0
							data-starting-style:scale-95 data-starting-style:opacity-0
							motion-reduce:transition-none
						`,
						className,
					)}
					data-slot="navigation-menu-popup"
					{...props}
				>
					<BaseNavigationMenu.Viewport
						className={cn('relative size-full overflow-hidden', viewportClassName)}
						data-slot="navigation-menu-viewport"
					/>
				</BaseNavigationMenu.Popup>
			</BaseNavigationMenu.Positioner>
		</BaseNavigationMenu.Portal>
	)
}
