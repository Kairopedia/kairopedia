import {
	Button,
	PixelArrowRightIcon,
	PixelArrowUpRightIcon,
	PixelMenuIcon,
	Sheet,
	SheetBody,
	SheetHeader,
	SheetPopup,
	SheetTitle,
	SheetTrigger,
} from '@kairopedia/ui'
import { useState } from 'react'

interface NavLink {
	description: string
	external?: boolean
	href: string
	label: string
}

const NAV_GROUPS: { heading: string, items: NavLink[] }[] = [
	{
		heading: '文档与展示',
		items: [
			{ description: 'Design System 色板、表面语法与全量组件', href: '/', label: '组件与规范概览' },
			{ description: 'packages/ui/DESIGN.md 完整规范阅读', href: '/design', label: '设计规范 · DESIGN.md' },
			{ description: '交互表单、浮层、导航与反馈组件', href: '/#actions', label: '组件库' },
			{ description: '16×16 控件图标、平台标志与 25 枚贴纸', href: '/#icons', label: '像素图标与贴纸' },
		],
	},
	{
		heading: '资源与站点',
		items: [
			{ description: '面向 AI Agent 与工程师的纯文本规范', href: '/DESIGN.md', label: 'Raw Markdown' },
			{ description: '开罗游戏百科主站', external: true, href: 'https://kairopedia.com', label: 'kairopedia.com' },
		],
	},
]

export function UiMobileMenu({ currentPath }: { currentPath: string }) {
	const [open, setOpen] = useState(false)

	return (
		<Sheet onOpenChange={setOpen} open={open} mobileDrawer>
			<SheetTrigger
				render={props => (
					<Button
						{...props}
						className="
							size-8 px-0 text-kairo-ink-muted
							hover:text-kairo-ink
						"
						aria-label="打开导航菜单"
						size="sm"
						variant="outline"
					>
						<PixelMenuIcon className="size-4" />
					</Button>
				)}
			/>
			<SheetPopup className="mx-auto h-auto max-w-2xl" side="bottom">
				<SheetHeader>
					<SheetTitle>Kairo-UI 导航</SheetTitle>
				</SheetHeader>
				<SheetBody className="p-2">
					<nav aria-label="移动端导航" className="space-y-3">
						{NAV_GROUPS.map(group => (
							<section key={group.heading}>
								<h2 className="px-3 pt-1 pb-1.5 font-label text-[11px] text-kairo-ink-muted">{group.heading}</h2>
								<ul className="space-y-0.5">
									{group.items.map((item) => {
										const active = item.href === currentPath
										return (
											<li key={item.href}>
												<a
													className={`
														group flex min-h-12 items-center gap-3 rounded-[6px] px-3 py-2 no-underline transition-colors
														hover:no-underline
														${active
												? 'bg-kairo-surface'
												: 'hover:bg-kairo-surface/60'}
													`}
													aria-current={active ? 'page' : undefined}
													href={item.href}
													onClick={() => setOpen(false)}
													rel={item.external ? 'noreferrer' : undefined}
													target={item.external ? '_blank' : undefined}
												>
													<span className="min-w-0 flex-1">
														<span className="block font-pixel text-xs text-kairo-ink">{item.label}</span>
														<span className="mt-0.5 block truncate text-xs text-kairo-ink-muted">{item.description}</span>
													</span>
													{item.external
														? (
																<PixelArrowUpRightIcon className="
																	size-3.5 shrink-0 text-kairo-ink-muted transition-colors
																	group-hover:text-kairo-amber-deep
																"
																/>
															)
														: (
																<PixelArrowRightIcon className="
																	size-3.5 shrink-0 text-kairo-ink-muted transition-colors
																	group-hover:text-kairo-amber-deep
																"
																/>
															)}
												</a>
											</li>
										)
									})}
								</ul>
							</section>
						))}
					</nav>
				</SheetBody>
			</SheetPopup>
		</Sheet>
	)
}
