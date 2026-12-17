import {
	Button,
	PixelArrowRightIcon,
	PixelMenuIcon,
	Sheet,
	SheetBody,
	SheetHeader,
	SheetPopup,
	SheetTitle,
	SheetTrigger,
} from '@kairopedia/ui'

export interface MenuItem {
	active: boolean
	description: string
	href: string
	label: string
}

export function MobileMenu({ items }: { items: MenuItem[] }) {
	return (
		<Sheet mobileDrawer>
			<SheetTrigger
				render={props => (
					<Button
						{...props}
						className="
							size-8 px-0 text-kairo-ink-muted
							hover:text-kairo-ink
						"
						aria-label="打开栏目菜单"
						size="sm"
						variant="outline"
					>
						<PixelMenuIcon className="size-4" />
					</Button>
				)}
			/>
			<SheetPopup className="mx-auto h-auto max-w-2xl" side="bottom">
				<SheetHeader>
					<SheetTitle>全部栏目</SheetTitle>
				</SheetHeader>
				<SheetBody className="p-2">
					<nav aria-label="栏目菜单">
						<ul className="space-y-0.5">
							{items.map(item => (
								<li key={item.href}>
									<a
										className={`
											group flex min-h-12 items-center gap-3 rounded-[6px] px-3 py-2 no-underline transition-colors
											hover:no-underline
											${item.active
									? 'bg-kairo-surface'
									: 'hover:bg-kairo-surface/60'}
										`}
										aria-current={item.active ? 'page' : undefined}
										href={item.href}
									>
										<span className="min-w-0 flex-1">
											<span className="block font-pixel text-xs text-kairo-ink">{item.label}</span>
											<span className="mt-1 block truncate text-xs text-kairo-ink-muted">{item.description}</span>
										</span>
										<PixelArrowRightIcon className="
											size-3.5 shrink-0 text-kairo-ink-muted transition-colors
											group-hover:text-kairo-amber-deep
										"
										/>
									</a>
								</li>
							))}
						</ul>
					</nav>
				</SheetBody>
			</SheetPopup>
		</Sheet>
	)
}
