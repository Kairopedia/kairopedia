import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { GameIcon, PixelChevronDownIcon } from '@kairopedia/ui'

export interface NavItem {
	active: boolean
	/** How many games the page lists. */
	count?: number
	description: string
	href: string
	label: string
}

export interface NavEntry {
	href: string
	iconUrl?: string
	name: string
	note: string
}

export interface NavGroup {
	items: NavItem[]
	label: string
	/** The newest games or posts, listed beside the group's pages. */
	recent?: {
		entries: NavEntry[]
		/** Show each entry's game icon, or the fallback tile when the icon file is missing. */
		icons?: boolean
		title: string
	}
}

const TRIGGER_CLASS = `
	inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-pixel text-xs text-kairo-ink-muted no-underline transition-colors outline-none
	hover:bg-kairo-surface/75 hover:text-kairo-ink hover:no-underline
	focus-visible:ring-2 focus-visible:ring-kairo-amber/60
	data-active:bg-kairo-surface data-active:text-kairo-ink
	data-popup-open:bg-kairo-surface data-popup-open:text-kairo-ink
`

export function SiteNav({ groups }: { groups: NavGroup[] }) {
	return (
		<NavigationMenu.Root aria-label="主导航">
			<NavigationMenu.List className="flex items-center gap-1">
				{groups.map((group) => {
					const active = group.items.some(item => item.active)
					const { recent } = group
					return (
						<NavigationMenu.Item key={group.label}>
							<NavigationMenu.Trigger className={TRIGGER_CLASS} data-active={active ? '' : undefined}>
								{group.label}
								<NavigationMenu.Icon className="
									transition-transform duration-150
									data-popup-open:rotate-180
								"
								>
									<PixelChevronDownIcon className="size-3" />
								</NavigationMenu.Icon>
							</NavigationMenu.Trigger>
							<NavigationMenu.Content
								className={`
									transition-[opacity,translate] duration-200 ease-out
									data-ending-style:opacity-0
									data-starting-style:opacity-0
									data-ending-style:data-[activation-direction=left]:translate-x-1/4
									data-starting-style:data-[activation-direction=left]:-translate-x-1/4
									data-ending-style:data-[activation-direction=right]:-translate-x-1/4
									data-starting-style:data-[activation-direction=right]:translate-x-1/4
									${recent?.entries.length ? 'grid w-max grid-cols-[minmax(15rem,max-content)_14rem]' : 'w-80'}
								`}
								keepMounted
							>
								<ul className="grid content-start gap-0.5 p-2">
									{group.items.map(item => (
										<li key={item.href}>
											<NavigationMenu.Link
												className="
													block rounded-[6px] px-3 py-2.5 no-underline transition-colors outline-none
													hover:bg-kairo-surface hover:no-underline
													focus-visible:bg-kairo-surface
													data-active:bg-kairo-surface
												"
												active={item.active}
												href={item.href}
											>
												<span className="flex items-baseline justify-between gap-3">
													<span className="font-pixel text-xs text-kairo-ink">{item.label}</span>
													{item.count !== undefined && (
														<span className="font-label text-[11px] text-kairo-ink-muted">
															<span className="font-pixel-en text-kairo-ink">{item.count}</span>
															{' '}
															款
														</span>
													)}
												</span>
												<span className="mt-1 block text-xs text-kairo-ink-muted">{item.description}</span>
											</NavigationMenu.Link>
										</li>
									))}
								</ul>
								{recent && recent.entries.length > 0 && (
									<div className="border-l border-kairo-border-hairline bg-kairo-surface/60 p-2">
										<p className="px-2 pt-2 pb-1 font-label text-[11px] text-kairo-ink-muted">{recent.title}</p>
										<ul className="grid grid-cols-1 gap-0.5">
											{recent.entries.map(entry => (
												<li key={entry.href}>
													<NavigationMenu.Link
														className="
															flex items-center gap-2.5 rounded-[6px] p-1.5 no-underline transition-colors outline-none
															hover:bg-kairo-paper hover:no-underline
															focus-visible:bg-kairo-paper
														"
														href={entry.href}
													>
														{recent.icons && <GameIcon alt="" className="size-8 rounded-lg" src={entry.iconUrl} />}
														<span className="min-w-0">
															<span className="block truncate font-pixel text-xs text-kairo-ink">{entry.name}</span>
															<span className="mt-0.5 block font-label text-[11px] text-kairo-ink-muted">{entry.note}</span>
														</span>
													</NavigationMenu.Link>
												</li>
											))}
										</ul>
									</div>
								)}
							</NavigationMenu.Content>
						</NavigationMenu.Item>
					)
				})}
			</NavigationMenu.List>

			<NavigationMenu.Portal>
				<NavigationMenu.Positioner
					className="
						z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[top,left] duration-200 ease-out
						before:absolute before:inset-x-0 before:-top-3.5 before:h-3.5 before:content-['']
						data-instant:transition-none
					"
					align="start"
					collisionPadding={16}
					sideOffset={14}
				>
					<NavigationMenu.Popup
						className="
							relative h-(--popup-height) w-(--popup-width) origin-(--transform-origin) overflow-hidden pixel-popup bg-kairo-paper text-kairo-ink transition-[opacity,scale,width,height] duration-200
							ease-out outline-none
							data-ending-style:scale-95 data-ending-style:opacity-0
							data-starting-style:scale-95 data-starting-style:opacity-0
							motion-reduce:transition-none
						"
						aria-label="栏目"
					>
						<NavigationMenu.Viewport className="relative size-full overflow-hidden" />
					</NavigationMenu.Popup>
				</NavigationMenu.Positioner>
			</NavigationMenu.Portal>
		</NavigationMenu.Root>
	)
}
