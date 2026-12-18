import type { NavGroup } from '@/components/site-nav'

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

export function MobileMenu({ groups }: { groups: NavGroup[] }) {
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
					<nav aria-label="栏目菜单" className="space-y-3">
						{groups.map(group => (
							<section key={group.label}>
								<h2 className="px-3 pt-1 pb-1.5 font-label text-[11px] text-kairo-ink-muted">{group.label}</h2>
								<ul className="space-y-0.5">
									{group.items.map(item => (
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
													<span className="flex items-baseline gap-2">
														<span className="font-pixel text-xs text-kairo-ink">{item.label}</span>
														{item.count !== undefined && (
															<span className="font-label text-[11px] text-kairo-ink-muted">
																<span className="font-pixel-en text-kairo-ink">{item.count}</span>
																{' '}
																款
															</span>
														)}
													</span>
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
							</section>
						))}
					</nav>
				</SheetBody>
			</SheetPopup>
		</Sheet>
	)
}
