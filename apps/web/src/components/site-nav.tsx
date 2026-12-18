import {
	GameIcon,
	NavigationMenu,
	NavigationMenuContent,
	NavigationMenuIcon,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	NavigationMenuPopup,
	NavigationMenuTrigger,
	PixelChevronDownIcon,
} from '@kairopedia/ui'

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

export function SiteNav({ groups }: { groups: NavGroup[] }) {
	return (
		<NavigationMenu aria-label="主导航">
			<NavigationMenuList>
				{groups.map((group) => {
					const active = group.items.some(item => item.active)
					const { recent } = group
					return (
						<NavigationMenuItem key={group.label}>
							<NavigationMenuTrigger data-active={active ? '' : undefined}>
								{group.label}
								<NavigationMenuIcon>
									<PixelChevronDownIcon className="size-3" />
								</NavigationMenuIcon>
							</NavigationMenuTrigger>
							<NavigationMenuContent
								className={recent?.entries.length ? 'grid w-max grid-cols-[minmax(15rem,max-content)_14rem]' : 'w-80'}
								keepMounted
							>
								<ul className="grid content-start gap-0.5 p-2">
									{group.items.map(item => (
										<li key={item.href}>
											<NavigationMenuLink active={item.active} href={item.href}>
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
											</NavigationMenuLink>
										</li>
									))}
								</ul>
								{recent && recent.entries.length > 0 && (
									<div className="border-l border-kairo-border-hairline bg-kairo-surface/60 p-2">
										<p className="px-2 pt-2 pb-1 font-label text-[11px] text-kairo-ink-muted">{recent.title}</p>
										<ul className="grid grid-cols-1 gap-0.5">
											{recent.entries.map(entry => (
												<li key={entry.href}>
													<NavigationMenuLink
														className="
															flex items-center gap-2.5 p-1.5
															hover:bg-kairo-paper
															focus-visible:bg-kairo-paper
														"
														href={entry.href}
													>
														{recent.icons && <GameIcon alt="" className="size-8 rounded-lg" src={entry.iconUrl} />}
														<span className="min-w-0">
															<span className="block truncate font-pixel text-xs text-kairo-ink">{entry.name}</span>
															<span className="mt-0.5 block font-label text-[11px] text-kairo-ink-muted">{entry.note}</span>
														</span>
													</NavigationMenuLink>
												</li>
											))}
										</ul>
									</div>
								)}
							</NavigationMenuContent>
						</NavigationMenuItem>
					)
				})}
			</NavigationMenuList>

			<NavigationMenuPopup aria-label="栏目" />
		</NavigationMenu>
	)
}
