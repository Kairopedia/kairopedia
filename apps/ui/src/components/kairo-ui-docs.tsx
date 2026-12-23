import type { PlatformIconKey } from '@kairopedia/ui'

import {
	ACCENT_STYLE,
	Accordion,
	AccordionItem,
	AccordionPanel,
	AccordionTrigger,
	Alert,
	AlertAction,
	AlertDescription,
	AlertDialog,
	AlertDialogClose,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogPopup,
	AlertDialogTitle,
	AlertDialogTrigger,
	AlertTitle,
	Avatar,
	AvatarFallback,
	AvatarGroup,
	AvatarImage,
	Badge,
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
	Button,
	buttonVariants,
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
	CardTitleBar,
	Checkbox,
	CheckboxGroup,
	Collapsible,
	CollapsiblePanel,
	CollapsibleTrigger,
	Combobox,
	ComboboxClear,
	ComboboxCollection,
	ComboboxEmpty,
	ComboboxGroup,
	ComboboxGroupLabel,
	ComboboxInput,
	ComboboxInputGroup,
	ComboboxItem,
	ComboboxList,
	ComboboxPopup,
	ComboboxTrigger,
	CommandDialog,
	CommandEmpty,
	CommandFooter,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
	CommandShortcut,
	Dialog,
	DialogBody,
	DialogClose,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogPopup,
	DialogTitle,
	DialogTrigger,
	EDITOR_STICKERS,
	EditorSticker,
	Empty,
	EmptyAction,
	EmptyDescription,
	EmptyIcon,
	EmptyTitle,
	Field,
	FieldControl,
	FieldDescription,
	FieldError,
	FieldLabel,
	Fieldset,
	FieldsetLegend,
	FOOTER_MOTIFS,
	GameIcon,
	Input,
	InputAddon,
	InputGroup,
	KAIRO_ACCENTS,
	Kbd,
	KbdGroup,
	Label,
	Menu,
	MenuCheckboxItem,
	MenuGroup,
	MenuGroupLabel,
	MenuItem,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuShortcut,
	MenuSub,
	MenuSubTrigger,
	MenuTrigger,
	Meter,
	MeterIndicator,
	MeterLabel,
	MeterTrack,
	MeterValue,
	NavigationMenu,
	NavigationMenuContent,
	NavigationMenuIcon,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
	NavigationMenuPopup,
	NavigationMenuTrigger,
	NumberField,
	NumberFieldDecrement,
	NumberFieldGroup,
	NumberFieldIncrement,
	NumberFieldInput,
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
	PixelAlertIcon,
	PixelArrowRightIcon,
	PixelArrowUpRightIcon,
	PixelBookLogoIcon,
	PixelCheckIcon,
	PixelChevronDownIcon,
	PixelChevronLeftIcon,
	PixelChevronRightIcon,
	PixelChevronsUpDownIcon,
	PixelChevronUpIcon,
	PixelCloseIcon,
	PixelCopyIcon,
	PixelDotsHorizontalIcon,
	PixelFullScreenExitIcon,
	PixelFullScreenIcon,
	PixelImageIcon,
	PixelInfoIcon,
	PixelLoader,
	PixelMenuIcon,
	PixelMinusIcon,
	PixelMonitorIcon,
	PixelMoonIcon,
	PixelPlusIcon,
	PixelRedoIcon,
	PixelSearchIcon,
	PixelSlidersIcon,
	PixelSparkleIcon,
	PixelStarIcon,
	PixelSunIcon,
	PixelTrashIcon,
	PixelUndoIcon,
	PlatformIcon,
	Popover,
	PopoverClose,
	PopoverDescription,
	PopoverPopup,
	PopoverTitle,
	PopoverTrigger,
	Progress,
	ProgressIndicator,
	ProgressLabel,
	ProgressTrack,
	ProgressValue,
	RadioGroup,
	RadioItem,
	ScrollArea,
	Select,
	SelectGroup,
	SelectGroupLabel,
	SelectItem,
	SelectPopup,
	SelectSeparator,
	SelectTrigger,
	SelectValue,
	Separator,
	Sheet,
	SheetBody,
	SheetClose,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetPopup,
	SheetTitle,
	SheetTrigger,
	Skeleton,
	Slider,
	SliderControl,
	SliderIndicator,
	SliderLabel,
	SliderThumb,
	SliderTrack,
	SliderValue,
	Spinner,
	Switch,
	Table,
	TableBody,
	TableCaption,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
	Tabs,
	TabsList,
	TabsPanel,
	TabsTab,
	Textarea,
	ThemeToggle,
	Timeline,
	TimelineContent,
	TimelineDot,
	TimelineHeader,
	TimelineItem,
	toastManager,
	ToastProvider,
	Toggle,
	ToggleGroup,
	Tooltip,
	TooltipPopup,
	TooltipProvider,
	TooltipTrigger,
} from '@kairopedia/ui'
import { useEffect, useState } from 'react'

const SIDEBAR_GROUPS = [
	{
		heading: 'DESIGN SYSTEM',
		items: [
			{ href: '/design', label: 'DESIGN.md 全文' },
			{ href: '/DESIGN.md', label: 'Raw Markdown' },
			{ href: '#colors', label: '色彩与语义 Token' },
			{ href: '#geometry', label: '表面与像素窗语法' },
			{ href: '#typography', label: '字体与步进动效' },
		],
	},
	{
		heading: 'COMPONENTS',
		items: [
			{ href: '#actions', label: '01 操作与反馈' },
			{ href: '#windows', label: '02 窗口与数据' },
			{ href: '#forms', label: '03 Base UI 表单' },
			{ href: '#overlays', label: '04 标签与浮窗' },
			{ href: '#icons', label: '05 像素图标与贴纸' },
		],
	},
] as const

const SURFACE_SWATCHES = [
	{ className: 'bg-kairo-canvas', darkHex: '#1A1512', hex: '#FAF8F3', name: 'Canvas', token: '--kairo-canvas' },
	{ className: 'bg-kairo-paper', darkHex: '#241E19', hex: '#FFFFFF', name: 'Paper', token: '--kairo-paper' },
	{ className: 'bg-kairo-surface', darkHex: '#2E2620', hex: '#F4EFE4', name: 'Surface', token: '--kairo-surface' },
	{ className: 'bg-kairo-surface-deep', darkHex: '#3A3028', hex: '#EAE1CF', name: 'Surface Deep', token: '--kairo-surface-deep' },
	{ className: 'bg-kairo-border-hairline', darkHex: '#3D332A', hex: '#E4DAC7', name: 'Hairline', token: '--kairo-border-hairline' },
	{ className: 'bg-kairo-border-soft', darkHex: '#57493C', hex: '#CBBCA3', name: 'Border Soft', token: '--kairo-border-soft' },
	{ className: 'bg-kairo-border-accent', darkHex: '#C98A2E', hex: '#E5B769', name: 'Accent Line', token: '--kairo-border-accent' },
	{ className: 'bg-kairo-ink', dark: true, darkHex: '#F3EADC', hex: '#2C2119', name: 'Ink', token: '--kairo-ink' },
	{ className: 'bg-kairo-ink-muted', dark: true, darkHex: '#B1A18F', hex: '#766658', name: 'Muted', token: '--kairo-ink-muted' },
	{ className: 'bg-kairo-on-accent', darkHex: '#2C2119', hex: '#2C2119', name: 'On Accent', token: '--kairo-on-accent' },
]

const ACCENT_SWATCHES = [
	{ className: 'bg-kairo-amber', deepClass: 'bg-kairo-amber-deep', hex: '#F59E0B', name: 'Amber', softClass: 'bg-kairo-amber-soft', token: '--kairo-amber' },
	{ className: 'bg-kairo-sky', deepClass: 'bg-kairo-sky-deep', hex: '#38BDF8', name: 'Sky', softClass: 'bg-kairo-sky-soft', token: '--kairo-sky' },
	{ className: 'bg-kairo-rose', deepClass: 'bg-kairo-rose-deep', hex: '#FB7185', name: 'Rose', softClass: 'bg-kairo-rose-soft', token: '--kairo-rose' },
	{ className: 'bg-kairo-emerald', deepClass: 'bg-kairo-emerald-deep', hex: '#34D399', name: 'Emerald', softClass: 'bg-kairo-emerald-soft', token: '--kairo-emerald' },
	{ className: 'bg-kairo-violet', deepClass: 'bg-kairo-violet-deep', hex: '#A78BFA', name: 'Violet', softClass: 'bg-kairo-violet-soft', token: '--kairo-violet' },
	{ className: 'bg-kairo-danger', deepClass: 'bg-kairo-danger-deep', hex: '#EF4444', name: 'Danger', softClass: 'bg-kairo-danger-soft', token: '--kairo-danger' },
]

const FACILITY_ITEMS = [
	'自动贩卖机',
	'按摩椅',
	'漫画角',
	'天然温泉',
	'日式庭院',
	'食堂',
	'咖啡厅',
	'卡拉OK房',
]

const FACILITY_GROUPS = [
	{ items: ['自动贩卖机', '按摩椅', '漫画角'], value: '休闲设施' },
	{ items: ['天然温泉', '日式庭院'], value: '景观温泉' },
	{ items: ['食堂', '咖啡厅', '卡拉OK房'], value: '餐饮娱乐' },
]

const ICON_GALLERY = [
	{ Icon: PixelCheckIcon, name: 'Check' },
	{ Icon: PixelCloseIcon, name: 'Close' },
	{ Icon: PixelPlusIcon, name: 'Plus' },
	{ Icon: PixelMinusIcon, name: 'Minus' },
	{ Icon: PixelSearchIcon, name: 'Search' },
	{ Icon: PixelChevronDownIcon, name: 'Down' },
	{ Icon: PixelChevronUpIcon, name: 'Up' },
	{ Icon: PixelChevronLeftIcon, name: 'Left' },
	{ Icon: PixelChevronRightIcon, name: 'Right' },
	{ Icon: PixelChevronsUpDownIcon, name: 'UpDown' },
	{ Icon: PixelArrowRightIcon, name: 'ArrowR' },
	{ Icon: PixelArrowUpRightIcon, name: 'ArrowUR' },
	{ Icon: PixelInfoIcon, name: 'Info' },
	{ Icon: PixelAlertIcon, name: 'Alert' },
	{ Icon: PixelSparkleIcon, name: 'Sparkle' },
	{ Icon: PixelStarIcon, name: 'Star' },
	{ Icon: PixelMenuIcon, name: 'Menu' },
	{ Icon: PixelSlidersIcon, name: 'Sliders' },
	{ Icon: PixelCopyIcon, name: 'Copy' },
	{ Icon: PixelImageIcon, name: 'Image' },
	{ Icon: PixelFullScreenIcon, name: 'Full' },
	{ Icon: PixelFullScreenExitIcon, name: 'FullExit' },
	{ Icon: PixelTrashIcon, name: 'Trash' },
	{ Icon: PixelUndoIcon, name: 'Undo' },
	{ Icon: PixelRedoIcon, name: 'Redo' },
	{ Icon: PixelDotsHorizontalIcon, name: 'Dots' },
	{ Icon: PixelSunIcon, name: 'Sun' },
	{ Icon: PixelMoonIcon, name: 'Moon' },
	{ Icon: PixelMonitorIcon, name: 'Monitor' },
]

const PLATFORM_ICON_GALLERY: { key: PlatformIconKey, label: string }[] = [
	{ key: 'ios', label: 'iOS' },
	{ key: 'android', label: 'Android' },
	{ key: 'switch', label: 'Switch' },
	{ key: 'switch2', label: 'Switch 2' },
	{ key: 'steam', label: 'Steam' },
	{ key: 'ps4', label: 'PS4' },
	{ key: 'xbox', label: 'Xbox' },
	{ key: 'pc', label: 'PC' },
	{ key: 'mobile-jp', label: '功能机' },
	{ key: 'web', label: 'Web' },
]

function SectionHeading({
	eyebrow,
	id,
	title,
}: {
	eyebrow: string
	id: string
	title: string
}) {
	return (
		<div className="mb-4 scroll-mt-20 border-b border-kairo-border-hairline pb-2" id={id}>
			<p className="font-pixel-en text-[11px] text-kairo-amber-deep">{eyebrow}</p>
			<h2 className="mt-0.5 font-pixel text-lg text-kairo-ink">{title}</h2>
		</div>
	)
}

function DocsInner() {
	const [sliderValue, setSliderValue] = useState(72)
	const [checkedPlatforms, setCheckedPlatforms] = useState<string[]>(['ios', 'switch'])
	const [ratingFilter, setRatingFilter] = useState('great')
	const [chineseOnly, setChineseOnly] = useState(true)
	const [selectedGame, setSelectedGame] = useState<null | string>('hot-springs-story-2')
	const [selectedFacility, setSelectedFacility] = useState<null | string>('天然温泉')
	const [collapsibleOpen, setCollapsibleOpen] = useState(false)
	const [commandOpen, setCommandOpen] = useState(false)
	const [showMenuBadge, setShowMenuBadge] = useState(true)
	const [menuSort, setMenuSort] = useState('desc')

	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault()
				setCommandOpen(prev => !prev)
			}
		}
		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	}, [])

	function copyToken(token: string, hex: string) {
		void navigator.clipboard?.writeText(`var(${token})`)
		toastManager.add({
			description: `已复制 var(${token})（${hex}）`,
			title: 'Token 已复制',
			type: 'success',
		})
	}

	function jumpTo(href: string) {
		setCommandOpen(false)
		if (href.startsWith('#')) {
			window.location.hash = href
			return
		}
		window.location.href = href
	}

	return (
		<div className="
			grid items-start gap-8
			lg:grid-cols-[200px_minmax(0,1fr)]
		"
		>
			{/* Sticky left docs index */}
			<aside className="
				hidden space-y-5
				lg:sticky lg:top-20 lg:block
			"
			>
				<Button
					className="w-full justify-between"
					onClick={() => setCommandOpen(true)}
					size="sm"
					variant="outline"
				>
					<span className="inline-flex items-center gap-1.5 text-kairo-ink-muted">
						<PixelSearchIcon className="size-3.5" />
						<span>快速跳转</span>
					</span>
					<Kbd>⌘K</Kbd>
				</Button>

				<nav aria-label="文档目录" className="space-y-5">
					{SIDEBAR_GROUPS.map(group => (
						<div className="space-y-1.5" key={group.heading}>
							<p className="px-2 font-pixel-en text-[10px] text-kairo-amber-deep">
								{group.heading}
							</p>
							<ul className="space-y-1">
								{group.items.map(item => (
									<li key={item.href}>
										<a
											className="
												block px-2 py-1.5 font-pixel text-xs text-kairo-ink-muted no-underline transition-colors
												hover:bg-kairo-surface hover:text-kairo-ink
											"
											href={item.href}
										>
											{item.label}
										</a>
									</li>
								))}
							</ul>
						</div>
					))}
				</nav>
			</aside>

			{/* Main docs & interactive showcase column */}
			<div className="min-w-0 space-y-12 pb-8">
				{/* Hero Pixel Window */}
				<Card>
					<CardTitleBar tone="amber">
						KAIRO-UI · UI.KAIROPEDIA.COM
					</CardTitleBar>
					<CardContent className="pixel-dot-grid p-6">
						<div className="space-y-3">
							<div className="flex flex-wrap items-center gap-2">
								<Badge variant="amber">Base UI 1.9</Badge>
								<Badge variant="sky">UI SDK data-slot</Badge>
								<Badge variant="emerald">MIT</Badge>
								<Badge variant="rose">43 组件</Badge>
							</div>
							<h1 className="font-pixel text-2xl/tight text-kairo-ink">
								Kairo-UI 设计系统与像素组件库
							</h1>
							<p className="max-w-xl text-sm/relaxed text-kairo-ink-muted">
								90% 暖纸轻盈留白 + 10% 像素触感点缀：1px 温润细边、2px 微凸像素底沿与 steps(2) 干脆按压反馈，基于 Base UI 打造。
							</p>
							<div className="flex flex-wrap items-center gap-3 pt-1">
								<Button
									onClick={() => {
										void navigator.clipboard?.writeText('pnpm add @kairopedia/ui')
										toastManager.add({
											description: 'pnpm add @kairopedia/ui',
											title: '安装命令已复制',
											type: 'success',
										})
									}}
									variant="primary"
								>
									<PixelCopyIcon className="size-3.5" />
									<span>pnpm add @kairopedia/ui</span>
								</Button>
								<Button onClick={() => setCommandOpen(true)} variant="outline">
									<PixelSearchIcon className="size-3.5" />
									<span>快速定位</span>
									<Kbd>⌘K</Kbd>
								</Button>
								<a className={buttonVariants({ className: 'no-underline', variant: 'secondary' })} href="/design">
									<span>完整 DESIGN.md</span>
									<PixelArrowRightIcon className="size-3.5" />
								</a>
							</div>
						</div>
					</CardContent>
				</Card>

				{/* DESIGN SYSTEM FOUNDATION */}
				<section className="scroll-mt-20 space-y-8" id="design-system">
					{/* Colors */}
					<div className="space-y-4">
						<div className="flex flex-wrap items-end justify-between gap-3">
							<SectionHeading
								eyebrow="DESIGN SYSTEM · 01 COLORS"
								id="colors"
								title="暖调像素色板与双主题 Token（点击复制）"
							/>
							<ThemeToggle mode="segmented" />
						</div>

						<div className="space-y-3">
							<p className="font-pixel text-xs text-kairo-ink-muted">画布、纸面、三级边框与可可墨色</p>
							<div className="
								grid grid-cols-2 gap-3
								sm:grid-cols-5
							"
							>
								{SURFACE_SWATCHES.map(swatch => (
									<button
										className="group pixel-window-hover cursor-pointer bg-kairo-paper p-2 text-left"
										key={swatch.token}
										onClick={() => copyToken(swatch.token, swatch.hex)}
										type="button"
									>
										<div className={`
											h-10 w-full pixel-box
											${swatch.className}
										`}
										/>
										<div className="mt-2 space-y-0.5">
											<p className="font-pixel text-xs text-kairo-ink">{swatch.name}</p>
											<p className="font-pixel-en text-[10px] text-kairo-ink-muted">
												<span className="dark:hidden">{swatch.hex}</span>
												<span className="
													hidden
													dark:inline
												"
												>
													{swatch.darkHex}
												</span>
											</p>
										</div>
									</button>
								))}
							</div>
						</div>

						<div className="space-y-3">
							<p className="font-pixel text-xs text-kairo-ink-muted">开罗语义强调色（柔底 / 主色 / 深字三阶）</p>
							<div className="
								grid grid-cols-2 gap-3
								sm:grid-cols-3
								md:grid-cols-6
							"
							>
								{ACCENT_SWATCHES.map(swatch => (
									<button
										className="group pixel-window-hover cursor-pointer bg-kairo-paper p-2 text-left"
										key={swatch.token}
										onClick={() => copyToken(swatch.token, swatch.hex)}
										type="button"
									>
										<div className="grid h-11 grid-cols-3 overflow-hidden pixel-box">
											<div className={swatch.softClass} />
											<div className={swatch.className} />
											<div className={swatch.deepClass} />
										</div>
										<div className="mt-2 space-y-0.5">
											<p className="font-pixel text-xs text-kairo-ink">{swatch.name}</p>
											<p className="font-pixel-en text-[10px] text-kairo-ink-muted">{swatch.hex}</p>
										</div>
									</button>
								))}
							</div>
						</div>

						<div className="space-y-3">
							<p className="font-pixel text-xs text-kairo-ink-muted">作品主题色映射 · ACCENT_STYLE（5 套）</p>
							<div className="
								grid grid-cols-2 gap-3
								sm:grid-cols-5
							"
							>
								{KAIRO_ACCENTS.map((accent) => {
									const style = ACCENT_STYLE[accent]
									return (
										<div className="overflow-hidden pixel-window bg-kairo-paper" key={accent}>
											<div className={`
												border-b border-kairo-border-hairline bg-linear-to-b px-3 py-2
												${style.bannerBg}
											`}
											>
												<p className={`
													font-pixel-en text-xs uppercase
													${style.text}
												`}
												>
													{accent}
												</p>
											</div>
											<div className="flex items-center justify-between gap-2 px-3 py-2.5">
												<Badge variant={accent}>徽章</Badge>
												<Button size="xs" variant={style.buttonVariant}>按钮</Button>
											</div>
										</div>
									)
								})}
							</div>
						</div>
					</div>

					{/* Geometry */}
					<div className="space-y-4">
						<SectionHeading
							eyebrow="DESIGN SYSTEM · 02 SURFACE GRAMMAR"
							id="geometry"
							title="轻盈纸卡、装饰纹理与可选复古像素窗语法"
						/>

						<div className="
							grid gap-4
							sm:grid-cols-2
							lg:grid-cols-3
						"
						>
							<div className="pixel-window bg-kairo-paper p-4">
								<p className="font-pixel-en text-xs text-kairo-ink">pixel-window</p>
								<p className="mt-1 text-xs text-kairo-ink-muted">默认精装纸卡：1px 暖棕细边 + 2px 平直底沿，克制不喧宾夺主。</p>
							</div>
							<div className="pixel-window-hover bg-kairo-paper p-4">
								<p className="font-pixel-en text-xs text-kairo-ink">pixel-window-hover</p>
								<p className="mt-1 text-xs text-kairo-ink-muted">悬停 80ms steps(2) 上浮 1px，点亮暖琥珀细边与底沿。</p>
							</div>
							<div className="pixel-frame bg-kairo-paper p-4">
								<p className="font-pixel-en text-xs text-kairo-ink">pixel-frame（可选）</p>
								<p className="mt-1 text-xs text-kairo-ink-muted">真 2px 阶梯切角游戏窗，仅在 Card variant="window" 按需开启。</p>
							</div>
							<div className="pixel-popup bg-kairo-paper p-4">
								<p className="font-pixel-en text-xs text-kairo-ink">pixel-popup</p>
								<p className="mt-1 text-xs text-kairo-ink-muted">浮层抬升与柔边投影；用于 Dialog、Command、Menu 与 Toast。</p>
							</div>
							<div className="pixel-btn bg-kairo-amber p-4 text-kairo-on-accent">
								<p className="font-pixel-en text-xs">pixel-btn</p>
								<p className="mt-1 text-xs opacity-85">主操作触感按钮，按下 60ms steps(2) 下沉 1px。</p>
							</div>
							<div className="pixel-btn-subtle bg-kairo-surface p-4">
								<p className="font-pixel-en text-xs text-kairo-ink">pixel-btn-subtle</p>
								<p className="mt-1 text-xs text-kairo-ink-muted">次级按钮与筛选芯片：1px 细边 + 1px 极轻底沿。</p>
							</div>
							<div className="pixel-well bg-kairo-surface p-4">
								<p className="font-pixel-en text-xs text-kairo-ink">pixel-well</p>
								<p className="mt-1 text-xs text-kairo-ink-muted">1px 轻盈内凹槽；用于输入框、进度轨与滑块轨道。</p>
							</div>
							<div className="pixel-box bg-kairo-paper p-4">
								<div className="flex items-center justify-between gap-2">
									<p className="font-pixel-en text-xs text-kairo-ink">pixel-box / pixel-chip-ink</p>
									<span className="pixel-chip-ink bg-kairo-surface px-1.5 py-0.5 font-pixel-en text-[10px]">CHIP</span>
								</div>
								<p className="mt-1 text-xs text-kairo-ink-muted">5px 内嵌小框与 4px 徽章/按键小芯片。</p>
							</div>
							<div className="pixel-window bg-kairo-paper pixel-dot-grid p-4">
								<div className="mb-2 grid grid-cols-2 gap-2">
									<div className="h-3 rounded-xs bg-kairo-amber pixel-gauge-stripes" />
									<div className="h-3 rounded-xs bg-kairo-surface-deep pixel-dither" />
								</div>
								<p className="font-pixel-en text-xs text-kairo-ink">stripes · dither · dot-grid</p>
								<p className="mt-1 text-xs text-kairo-ink-muted">进度条纹、骨架屏抖动斜纹与轻点阵底纹。</p>
							</div>
						</div>
					</div>

					{/* Typography & Motion */}
					<div className="space-y-4">
						<SectionHeading
							eyebrow="DESIGN SYSTEM · 03 TYPOGRAPHY & MOTION"
							id="typography"
							title="400 单字重像素字阶与步进动效"
						/>

						<Card>
							<CardContent className="space-y-4">
								<div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-dashed border-kairo-border-hairline pb-3">
									<span className="font-pixel text-2xl text-kairo-ink">开罗游戏百科</span>
									<span className="font-mono text-xs text-kairo-ink-muted">font-pixel · 24px · weight 400</span>
								</div>
								<div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-dashed border-kairo-border-hairline pb-3">
									<span className="font-pixel text-lg text-kairo-ink">作品发展时间线 · 设施相性辞典</span>
									<span className="font-mono text-xs text-kairo-ink-muted">font-pixel · 18px · weight 400</span>
								</div>
								<div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-dashed border-kairo-border-hairline pb-3">
									<span className="font-pixel-en text-base text-kairo-amber-deep">KAIRO-UI · 2010–2026 · ◎ 62</span>
									<span className="font-mono text-xs text-kairo-ink-muted">font-pixel-en · 16px · Silkscreen 400</span>
								</div>
								<div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-dashed border-kairo-border-hairline pb-3">
									<span className="font-label text-[11px]/[14px] text-kairo-ink">简体中文 · 免费内购 · 12px 以下中文小标签（1× 屏用无衬线，2× 屏切像素字）</span>
									<span className="font-mono text-xs text-kairo-ink-muted">font-label · 11px · 2dppx adaptive</span>
								</div>
								<div className="flex flex-wrap items-baseline justify-between gap-3">
									<span className="text-sm text-kairo-ink-muted">长段攻略正文、词条描述与输入框内容坚持现代无衬线字体，保障高频阅读与查表舒适度。</span>
									<span className="font-mono text-xs text-kairo-ink-muted">font-sans · 14px–15px</span>
								</div>
							</CardContent>
						</Card>
					</div>
				</section>

				{/* 01. Actions, Badges, Kbd, Alerts & Feedback */}
				<section className="space-y-6">
					<SectionHeading eyebrow="COMPONENTS · 01 ACTIONS & FEEDBACK" id="actions" title="按钮、徽章、按键与提示窗口" />

					<div className="
						grid gap-6
						xl:grid-cols-2
					"
					>
						<Card>
							<CardTitleBar tone="surface">BUTTONS · 像素按压按钮</CardTitleBar>
							<CardContent className="space-y-4">
								<div className="flex flex-wrap items-center gap-3">
									<Button variant="primary">主要操作</Button>
									<Button variant="sky">晴空蓝</Button>
									<Button variant="rose">樱花粉</Button>
									<Button variant="emerald">草地绿</Button>
									<Button variant="violet">紫罗兰</Button>
									<Button variant="secondary">奶油灰</Button>
									<Button variant="outline">白底描边</Button>
									<Button variant="destructive">危险删除</Button>
									<Button variant="ghost">幽灵</Button>
									<Button variant="link">文字链</Button>
								</div>
								<Separator dashed />
								<div className="flex flex-wrap items-center gap-3">
									<Button size="xs">XS</Button>
									<Button size="sm">SM 小号</Button>
									<Button size="md">MD 默认</Button>
									<Button size="lg">LG 大号</Button>
									<Button aria-label="新增" size="icon" variant="outline">
										<PixelPlusIcon className="size-4" />
									</Button>
									<Button variant="primary" disabled>禁用态</Button>
								</div>
							</CardContent>
						</Card>

						<Card>
							<CardTitleBar tone="surface">BADGES, KBD &amp; LOADERS</CardTitleBar>
							<CardContent className="space-y-4">
								<div className="flex flex-wrap items-center gap-2.5">
									<Badge variant="amber">◎ 杰作</Badge>
									<Badge variant="emerald">○ 不错</Badge>
									<Badge variant="sky">NEW</Badge>
									<Badge variant="rose">温泉物语2</Badge>
									<Badge variant="violet">联名</Badge>
									<Badge variant="destructive">× 不佳</Badge>
									<Badge variant="solid">2026</Badge>
									<Badge variant="default">SWITCH 2</Badge>
									<Badge variant="outline">经典代表</Badge>
									<Badge size="sm" variant="sky">简体中文</Badge>
									<Badge size="sm">无内购</Badge>
								</div>
								<Separator dashed />
								<div className="flex flex-wrap items-center justify-between gap-4">
									<KbdGroup>
										<Kbd>⌘</Kbd>
										<Kbd>K</Kbd>
										<Kbd>ESC</Kbd>
										<Kbd>↵</Kbd>
									</KbdGroup>
									<div className="flex items-center gap-4">
										<Spinner />
										<PixelLoader label="SYNCING" />
									</div>
								</div>
								<Separator dashed />
								<div className="grid grid-cols-3 gap-3">
									<Skeleton className="h-7" />
									<Skeleton className="h-7" />
									<Skeleton className="h-7" />
								</div>
							</CardContent>
						</Card>
					</div>

					<div className="
						grid gap-4
						md:grid-cols-2
					"
					>
						<Alert variant="info">
							<PixelInfoIcon />
							<AlertTitle>新版本情报已同步</AlertTitle>
							<AlertDescription>
								《ONE PIECE 海洋盛宴》支持 Switch 2 / Switch / Steam / 移动端全平台发售。
							</AlertDescription>
						</Alert>
						<Alert variant="warning">
							<PixelAlertIcon />
							<AlertTitle>部分组合没有评价</AlertTitle>
							<AlertDescription>
								模拟角色扮演、教育游戏、卡牌游戏与任何内容组合都不显示相性评价。
							</AlertDescription>
							<AlertAction>
								<Button size="xs" variant="outline">提交勘误</Button>
							</AlertAction>
						</Alert>
						<Alert variant="success">
							<PixelCheckIcon />
							<AlertTitle>契合辞典已解锁</AlertTitle>
							<AlertDescription>3 设施相邻加成已生效，温泉旅馆人气 +18。</AlertDescription>
						</Alert>
						<Alert variant="destructive">
							<PixelAlertIcon />
							<AlertTitle>设施相性冲突</AlertTitle>
							<AlertDescription>部分设施相邻会降低安静度，请调整布局位置。</AlertDescription>
						</Alert>
					</div>
				</section>

				{/* 02. Retro Windows, Gauges, Avatars, Tables & Timeline */}
				<section className="space-y-6">
					<SectionHeading eyebrow="COMPONENTS · 02 WINDOWS & DATA" id="windows" title="复古游戏窗口、数值槽、表格与编年时间线" />

					<div className="
						grid gap-6
						xl:grid-cols-3
					"
					>
						<Card interactive>
							<CardTitleBar tone="rose">温泉物语2 · STATUS</CardTitleBar>
							<CardHeader>
								<div className="flex items-center gap-3">
									<GameIcon alt="温泉物语2" src="/game-icons/hot-springs-story-2.jpg" />
									<div>
										<CardTitle>温泉物语2</CardTitle>
										<CardDescription>ゆけむり温泉郷2</CardDescription>
									</div>
								</div>
								<CardAction>
									<Badge variant="rose">2020</Badge>
								</CardAction>
							</CardHeader>
							<CardContent className="space-y-3 pt-3">
								<Progress value={78}>
									<div className="flex items-center justify-between">
										<ProgressLabel>词条收录进度</ProgressLabel>
										<ProgressValue />
									</div>
									<ProgressTrack>
										<ProgressIndicator tone="rose" />
									</ProgressTrack>
								</Progress>
								<Meter max={100} min={0} value={92}>
									<div className="flex items-center justify-between">
										<MeterLabel>旅馆好评度</MeterLabel>
										<MeterValue />
									</div>
									<MeterTrack>
										<MeterIndicator tone="emerald" />
									</MeterTrack>
								</Meter>
							</CardContent>
							<CardFooter>
								<span className="font-pixel text-xs text-kairo-ink-muted">设施相性 · 62</span>
								<Button size="xs" variant="rose">进入</Button>
							</CardFooter>
						</Card>

						<Card variant="window">
							<CardTitleBar tone="ink">RETRO WINDOW · Card variant=&quot;window&quot;</CardTitleBar>
							<CardContent className="space-y-4">
								<div className="flex items-center justify-between gap-3">
									<AvatarGroup>
										<Avatar>
											<AvatarImage alt="游戏开发物语" src="/game-icons/game-dev-story.jpg" />
											<AvatarFallback>GD</AvatarFallback>
										</Avatar>
										<Avatar>
											<AvatarImage alt="温泉物语2" src="/game-icons/hot-springs-story-2.jpg" />
											<AvatarFallback>HS</AvatarFallback>
										</Avatar>
										<Avatar>
											<AvatarImage alt="海贼王" src="/game-icons/one-piece-grand-gourmet.jpg" />
											<AvatarFallback>OP</AvatarFallback>
										</Avatar>
										<Avatar>
											<AvatarFallback>+99</AvatarFallback>
										</Avatar>
									</AvatarGroup>
									<Badge variant="sky">全系列</Badge>
								</div>

								<ScrollArea className="h-32 pixel-well bg-kairo-surface/40">
									<ul className="divide-y-2 divide-kairo-border-soft/50 py-1.5 pr-5 pl-2.5 text-xs">
										{FACILITY_ITEMS.map((item, idx) => (
											<li className="flex items-center justify-between py-1.5" key={item}>
												<span className="font-pixel text-kairo-ink">{item}</span>
												<span className="font-pixel-en text-[10px] text-kairo-ink-muted">
													#
													{String(idx + 1).padStart(2, '0')}
												</span>
											</li>
										))}
									</ul>
								</ScrollArea>
							</CardContent>
						</Card>

						<Empty>
							<EmptyIcon>
								<PixelSearchIcon className="size-5" />
							</EmptyIcon>
							<EmptyTitle>暂未收录该作词条</EmptyTitle>
							<EmptyDescription>
								试试其他筛选条件，或重置筛选查看全部组合。
							</EmptyDescription>
							<EmptyAction>
								<Button size="sm" variant="primary">重置筛选</Button>
							</EmptyAction>
						</Empty>
					</div>

					<div className="
						grid gap-6
						xl:grid-cols-12
					"
					>
						<div className="
							space-y-4
							xl:col-span-7
						"
						>
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>组合要素</TableHead>
										<TableHead>评级</TableHead>
										<TableHead>加成说明</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									<TableRow>
										<TableCell className="font-medium">RPG + 幻想</TableCell>
										<TableCell><Badge variant="amber">◎ 杰作</Badge></TableCell>
										<TableCell>游戏开发物语经典百万销量组合</TableCell>
									</TableRow>
									<TableRow>
										<TableCell className="font-medium">天然温泉 + 日式庭院 + 食堂</TableCell>
										<TableCell><Badge variant="emerald">○ 不错</Badge></TableCell>
										<TableCell>温泉物语2 观景美食区加成</TableCell>
									</TableRow>
									<TableRow>
										<TableCell className="font-medium">自动贩卖机 + 按摩椅 + 漫画角</TableCell>
										<TableCell><Badge variant="amber">◎ 杰作</Badge></TableCell>
										<TableCell>旅馆放松休憩角契合辞典</TableCell>
									</TableRow>
								</TableBody>
								<TableFooter>
									<TableRow>
										<TableCell colSpan={2}>示例组合合计</TableCell>
										<TableCell className="text-right font-pixel-en">3 ITEMS</TableCell>
									</TableRow>
								</TableFooter>
								<TableCaption>支持 TableHeader / TableBody / TableFooter / TableCaption 组合。</TableCaption>
							</Table>

							<div className="flex flex-wrap items-center justify-between gap-4 pt-1">
								<Breadcrumb>
									<BreadcrumbList>
										<BreadcrumbItem><BreadcrumbLink href="#top">全部作品</BreadcrumbLink></BreadcrumbItem>
										<BreadcrumbSeparator />
										<BreadcrumbItem><BreadcrumbLink href="#top">2020</BreadcrumbLink></BreadcrumbItem>
										<BreadcrumbSeparator />
										<BreadcrumbItem><BreadcrumbPage>温泉物语2</BreadcrumbPage></BreadcrumbItem>
									</BreadcrumbList>
								</Breadcrumb>

								<Pagination className="mx-0 w-auto">
									<PaginationContent>
										<PaginationItem><PaginationPrevious href="#windows" /></PaginationItem>
										<PaginationItem><PaginationLink href="#windows" isActive>1</PaginationLink></PaginationItem>
										<PaginationItem><PaginationLink href="#windows">2</PaginationLink></PaginationItem>
										<PaginationItem><PaginationEllipsis /></PaginationItem>
										<PaginationItem><PaginationNext href="#windows" /></PaginationItem>
									</PaginationContent>
								</Pagination>
							</div>
						</div>

						<div className="xl:col-span-5">
							<Timeline>
								<TimelineItem>
									<TimelineDot tone="sky" />
									<TimelineContent>
										<TimelineHeader>
											<span className="font-pixel-en text-base text-kairo-ink">2026</span>
											<Badge variant="sky">NEW</Badge>
										</TimelineHeader>
										<p className="text-sm font-semibold text-kairo-ink">ONE PIECE 海洋盛宴</p>
									</TimelineContent>
								</TimelineItem>
								<TimelineItem>
									<TimelineDot tone="rose" />
									<TimelineContent>
										<TimelineHeader>
											<span className="font-pixel-en text-base text-kairo-ink">2020</span>
											<Badge variant="rose">◎ 设施相性 2</Badge>
										</TimelineHeader>
										<p className="text-sm font-semibold text-kairo-ink">温泉物语2</p>
									</TimelineContent>
								</TimelineItem>
								<TimelineItem>
									<TimelineDot tone="amber" />
									<TimelineContent>
										<TimelineHeader>
											<span className="font-pixel-en text-base text-kairo-ink">2010</span>
											<Badge variant="amber">◎ 搭配相性 3</Badge>
										</TimelineHeader>
										<p className="text-sm font-semibold text-kairo-ink">游戏开发物语</p>
									</TimelineContent>
								</TimelineItem>
							</Timeline>
						</div>
					</div>
				</section>

				{/* 03. Base UI Forms & Selection Controls */}
				<section className="space-y-6">
					<SectionHeading eyebrow="COMPONENTS · 03 FORMS (BASE UI)" id="forms" title="表单、输入与选择器控件" />

					<div className="
						grid gap-6
						xl:grid-cols-2
					"
					>
						<Fieldset>
							<FieldsetLegend>词条筛选与表单控件</FieldsetLegend>

							<div className="
								grid gap-4
								sm:grid-cols-2
							"
							>
								<Field>
									<FieldLabel>作品名称</FieldLabel>
									<FieldControl defaultValue="温泉物语2" placeholder="输入中 / 日 / 英名称..." />
									<FieldDescription>支持多语种名称与拼音首字母检索。</FieldDescription>
								</Field>
								<Field invalid>
									<FieldLabel>校验错误示例（FieldError）</FieldLabel>
									<FieldControl defaultValue="invalid_slug!" />
									<FieldError match>仅允许小写字母、数字与连字符。</FieldError>
								</Field>
							</div>

							<div className="
								grid gap-4
								sm:grid-cols-2
							"
							>
								<div className="space-y-1.5">
									<Label htmlFor="ui-search-input">带前缀输入框</Label>
									<InputGroup>
										<InputAddon>
											<PixelSearchIcon className="size-3.5" />
										</InputAddon>
										<Input id="ui-search-input" placeholder="筛设施名..." />
									</InputGroup>
								</div>

								<NumberField defaultValue={12} max={99} min={1}>
									<Label>旅馆楼层数</Label>
									<NumberFieldGroup>
										<NumberFieldDecrement />
										<NumberFieldInput />
										<NumberFieldIncrement />
									</NumberFieldGroup>
								</NumberField>
							</div>

							<div className="
								grid gap-4
								sm:grid-cols-2
							"
							>
								<div className="space-y-1.5">
									<Label>Select 下拉选择</Label>
									<Select
										items={{
											'game-dev-story': '游戏开发物语',
											'hot-springs-story-2': '温泉物语2',
											'one-piece-grand-gourmet': 'ONE PIECE 海洋盛宴',
										}}
										onValueChange={val => setSelectedGame(val)}
										value={selectedGame}
									>
										<SelectTrigger>
											<SelectValue placeholder="选择作品..." />
										</SelectTrigger>
										<SelectPopup>
											<SelectGroup>
												<SelectGroupLabel>经典作品</SelectGroupLabel>
												<SelectItem value="game-dev-story">游戏开发物语</SelectItem>
												<SelectItem value="hot-springs-story-2">温泉物语2</SelectItem>
											</SelectGroup>
											<SelectSeparator />
											<SelectGroup>
												<SelectGroupLabel>IP 联名</SelectGroupLabel>
												<SelectItem value="one-piece-grand-gourmet">ONE PIECE 海洋盛宴</SelectItem>
											</SelectGroup>
										</SelectPopup>
									</Select>
								</div>

								<div className="space-y-1.5">
									<Label>Combobox 检索选择</Label>
									<Combobox
										items={FACILITY_GROUPS}
										onValueChange={val => setSelectedFacility(val)}
										value={selectedFacility}
									>
										<ComboboxInputGroup>
											<ComboboxInput placeholder="输入设施反查..." />
											<ComboboxClear />
											<ComboboxTrigger />
										</ComboboxInputGroup>
										<ComboboxPopup>
											<ComboboxEmpty>未找到对应设施</ComboboxEmpty>
											<ComboboxList>
												{(group: (typeof FACILITY_GROUPS)[number]) => (
													<ComboboxGroup items={group.items} key={group.value}>
														<ComboboxGroupLabel>{group.value}</ComboboxGroupLabel>
														<ComboboxCollection>
															{(item: string) => (
																<ComboboxItem key={item} value={item}>
																	{item}
																</ComboboxItem>
															)}
														</ComboboxCollection>
													</ComboboxGroup>
												)}
											</ComboboxList>
										</ComboboxPopup>
									</Combobox>
								</div>
							</div>

							<div className="space-y-1.5">
								<Label htmlFor="ui-textarea">备注</Label>
								<Textarea id="ui-textarea" placeholder="记录设施摆放格数与客层满意度变化..." />
							</div>
						</Fieldset>

						<Card>
							<CardTitleBar tone="emerald">CONTROLS · 开关、复选、单选与滑块</CardTitleBar>
							<CardContent className="space-y-5">
								<div className="flex items-center justify-between gap-4 pixel-box bg-kairo-surface/55 p-3">
									<div>
										<p className="font-pixel text-xs text-kairo-ink">仅显示支持中文的作品</p>
										<p className="text-xs text-kairo-ink-muted">隐藏没有简体或繁体中文的作品</p>
									</div>
									<Switch checked={chineseOnly} onCheckedChange={setChineseOnly} />
								</div>

								<div className="
									grid gap-5
									sm:grid-cols-2
								"
								>
									<div className="space-y-2.5">
										<p className="font-pixel text-xs text-kairo-ink">发售平台（CheckboxGroup）</p>
										<CheckboxGroup
											onValueChange={setCheckedPlatforms}
											value={checkedPlatforms}
										>
											{[
												{ id: 'ios', label: 'iOS' },
												{ id: 'switch', label: 'Nintendo Switch' },
												{ id: 'steam', label: 'Steam PC' },
											].map(item => (
												<label className="flex cursor-pointer items-center gap-2.5 text-xs" key={item.id}>
													<Checkbox value={item.id} />
													<span>{item.label}</span>
												</label>
											))}
										</CheckboxGroup>
									</div>

									<div className="space-y-2.5">
										<p className="font-pixel text-xs text-kairo-ink">相性评级（RadioGroup）</p>
										<RadioGroup
											onValueChange={val => setRatingFilter(String(val))}
											value={ratingFilter}
										>
											{[
												{ id: 'great', label: '◎ 杰作' },
												{ id: 'good', label: '○ 不错' },
												{ id: 'normal', label: '△ 普通' },
											].map(item => (
												<label className="flex cursor-pointer items-center gap-2.5 text-xs" key={item.id}>
													<RadioItem value={item.id} />
													<span className="font-pixel">{item.label}</span>
												</label>
											))}
										</RadioGroup>
									</div>
								</div>

								<Separator dashed />

								<Slider
									max={100}
									min={0}
									onValueChange={val => setSliderValue(Array.isArray(val) ? (val[0] ?? 0) : val)}
									value={sliderValue}
								>
									<div className="flex items-center justify-between">
										<SliderLabel>像素缩放倍率 / 满意度阈值</SliderLabel>
										<SliderValue />
									</div>
									<SliderControl>
										<SliderTrack>
											<SliderIndicator />
											<SliderThumb />
										</SliderTrack>
									</SliderControl>
								</Slider>

								<div className="flex flex-wrap items-center gap-3">
									<ToggleGroup defaultValue={['timeline']}>
										<Toggle size="sm" value="timeline" variant="flat">时间线</Toggle>
										<Toggle size="sm" value="grid" variant="flat">卡片墙</Toggle>
										<Toggle size="sm" value="table" variant="flat">表格</Toggle>
									</ToggleGroup>
									<Toggle size="sm" variant="rose" defaultPressed>
										<PixelStarIcon className="size-3.5" />
										<span>收藏</span>
									</Toggle>
								</div>
							</CardContent>
						</Card>
					</div>
				</section>

				{/* 04. Navigation, Disclosure & Overlays */}
				<section className="space-y-6">
					<SectionHeading eyebrow="COMPONENTS · 04 TABS & OVERLAYS" id="overlays" title="标签页、折叠面板与像素浮窗" />

					<div className="
						grid gap-6
						xl:grid-cols-2
					"
					>
						<Card>
							<CardTitleBar tone="violet">TABS · 三种像素标签页风格</CardTitleBar>
							<CardContent className="space-y-5">
								<Tabs defaultValue="overview">
									<TabsList variant="folder">
										<TabsTab value="overview" variant="folder">概览</TabsTab>
										<TabsTab value="combos" variant="folder">◎ 设施相性</TabsTab>
										<TabsTab value="guides" variant="folder">攻略</TabsTab>
									</TabsList>
									<TabsPanel className="pixel-box bg-kairo-surface/40 p-3 text-xs" value="overview">
										复古文件夹标签（Folder Tabs）—— 还原经典开罗图鉴手册切页质感。
									</TabsPanel>
									<TabsPanel className="pixel-box bg-kairo-surface/40 p-3 text-xs" value="combos">
										按元素双向反查相邻设施契合辞典与温泉功效条件。
									</TabsPanel>
									<TabsPanel className="pixel-box bg-kairo-surface/40 p-3 text-xs" value="guides">
										作品专属原创图文攻略与周目继承要点。
									</TabsPanel>
								</Tabs>

								<Tabs defaultValue="desc">
									<TabsList variant="segmented">
										<TabsTab value="desc" variant="segmented">最新发售 ↓</TabsTab>
										<TabsTab value="asc" variant="segmented">历史编年 ↑</TabsTab>
									</TabsList>
								</Tabs>

								<Tabs defaultValue="a">
									<TabsList variant="underline">
										<TabsTab value="a" variant="underline">概览</TabsTab>
										<TabsTab value="b" variant="underline">◎ 搭配相性</TabsTab>
										<TabsTab value="c" variant="underline">词条图鉴</TabsTab>
									</TabsList>
								</Tabs>
							</CardContent>
						</Card>

						<div className="space-y-4">
							<Accordion defaultValue={['q1']}>
								<AccordionItem value="q1">
									<AccordionTrigger>Kairo-UI 与 Kairopedia 主站为何拆分为独立子域？</AccordionTrigger>
									<AccordionPanel>
										ui.kairopedia.com 独立托管 Kairo-UI 的设计规范、色板与 43 组组件交互文档，主站 kairopedia.com 则专注游戏图鉴内容，双方通过 @kairopedia/ui 包清晰解耦。
									</AccordionPanel>
								</AccordionItem>
								<AccordionItem value="q2">
									<AccordionTrigger>如何保证中英文像素字体粗细一致？</AccordionTrigger>
									<AccordionPanel>
										严格遵循 DESIGN.md：全站仅加载 Fusion Pixel 12px SC 与 Silkscreen 400 单字重并禁用 font-synthesis，用 12px / 18px / 24px 字阶建立视觉层次。
									</AccordionPanel>
								</AccordionItem>
							</Accordion>

							<Collapsible onOpenChange={setCollapsibleOpen} open={collapsibleOpen}>
								<div className="flex items-center justify-between pixel-window bg-kairo-paper px-4 py-2.5">
									<span className="font-pixel text-xs text-kairo-ink">Collapsible 可折叠筛选抽屉</span>
									<CollapsibleTrigger render={<Button size="xs" variant="outline" />}>
										{collapsibleOpen ? '收起' : '展开'}
									</CollapsibleTrigger>
								</div>
								<CollapsiblePanel>
									<div className="mt-2 pixel-box bg-kairo-surface/55 p-3 text-xs text-kairo-ink-muted">
										可无感用于首页轻量筛选栏或长词条展开说明。
									</div>
								</CollapsiblePanel>
							</Collapsible>
						</div>
					</div>

					{/* Interactive Overlays Strip */}
					<Card>
						<CardTitleBar tone="ink">OVERLAYS · 导航菜单、弹框、抽屉、菜单、气泡、提示与通知</CardTitleBar>
						<CardContent className="space-y-4">
							<div className="flex flex-wrap items-center justify-between gap-3 pixel-box bg-kairo-canvas/60 px-3 py-2">
								<span className="font-pixel text-xs text-kairo-ink-muted">NavigationMenu 悬停/点击分组导航</span>
								<NavigationMenu aria-label="示例导航">
									<NavigationMenuList>
										<NavigationMenuItem>
											<NavigationMenuTrigger data-active="">
												作品
												<NavigationMenuIcon>
													<PixelChevronDownIcon className="size-3" />
												</NavigationMenuIcon>
											</NavigationMenuTrigger>
											<NavigationMenuContent className="w-72 p-2">
												<ul className="grid gap-0.5">
													<li>
														<NavigationMenuLink href="#actions" active>
															<span className="block font-pixel text-xs text-kairo-ink">作品图鉴</span>
															<span className="mt-1 block text-xs text-kairo-ink-muted">现代作品的图鉴、相性与玩法问答</span>
														</NavigationMenuLink>
													</li>
													<li>
														<NavigationMenuLink href="#windows">
															<span className="block font-pixel text-xs text-kairo-ink">早期作品</span>
															<span className="mt-1 block text-xs text-kairo-ink-muted">PC 与功能机时代的早期档案</span>
														</NavigationMenuLink>
													</li>
												</ul>
											</NavigationMenuContent>
										</NavigationMenuItem>
										<NavigationMenuItem>
											<NavigationMenuTrigger>
												图标
												<NavigationMenuIcon>
													<PixelChevronDownIcon className="size-3" />
												</NavigationMenuIcon>
											</NavigationMenuTrigger>
											<NavigationMenuContent className="w-64 p-2">
												<ul className="grid gap-0.5">
													<li>
														<NavigationMenuLink href="#icons">
															<span className="block font-pixel text-xs text-kairo-ink">像素图标与贴纸</span>
															<span className="mt-1 block text-xs text-kairo-ink-muted">控件图标、平台标志与 25 枚编者表情</span>
														</NavigationMenuLink>
													</li>
												</ul>
											</NavigationMenuContent>
										</NavigationMenuItem>
									</NavigationMenuList>
									<NavigationMenuPopup aria-label="示例导航面板" />
								</NavigationMenu>
							</div>

							<div className="flex flex-wrap items-center gap-3">
								<Dialog>
									<DialogTrigger render={<Button variant="primary" />}>Dialog 窗口</DialogTrigger>
									<DialogPopup>
										<DialogHeader>
											<DialogTitle>新建开罗词条档案</DialogTitle>
										</DialogHeader>
										<DialogBody>
											<DialogDescription>
												填写入库基础信息，提交后将自动执行 Zod Schema 与跨文件引用校验。
											</DialogDescription>
											<Field>
												<FieldLabel>词条名称</FieldLabel>
												<FieldControl defaultValue="樱花温泉" />
											</Field>
										</DialogBody>
										<DialogFooter>
											<DialogClose render={<Button size="sm" variant="outline" />}>取消</DialogClose>
											<DialogClose render={<Button size="sm" variant="primary" />}>确认入库</DialogClose>
										</DialogFooter>
									</DialogPopup>
								</Dialog>

								<AlertDialog>
									<AlertDialogTrigger render={<Button variant="destructive" />}>
										AlertDialog 确认
									</AlertDialogTrigger>
									<AlertDialogPopup>
										<AlertDialogHeader>
											<AlertDialogTitle>确定移除该示例组合？</AlertDialogTitle>
										</AlertDialogHeader>
										<AlertDialogDescription>
											删除后该条目将从当前作品的相性辞典中移除，此操作无法撤销。
										</AlertDialogDescription>
										<AlertDialogFooter>
											<AlertDialogClose render={<Button size="sm" variant="outline" />}>返回</AlertDialogClose>
											<AlertDialogClose render={<Button size="sm" variant="destructive" />}>确认删除</AlertDialogClose>
										</AlertDialogFooter>
									</AlertDialogPopup>
								</AlertDialog>

								<Sheet mobileDrawer>
									<SheetTrigger render={<Button variant="sky" />}>Sheet 抽屉</SheetTrigger>
									<SheetPopup side="right">
										<SheetHeader>
											<SheetTitle>作品快捷抽屉</SheetTitle>
										</SheetHeader>
										<SheetBody className="space-y-4">
											<SheetDescription>
												桌面端右侧滑出，开启 mobileDrawer 后在移动端自动切换为 rounded-drawer 底部手势抽屉。
											</SheetDescription>
											<div className="flex flex-wrap gap-2">
												<Badge variant="amber">◎ 搭配相性</Badge>
												<Badge variant="rose">◎ 设施相性</Badge>
											</div>
										</SheetBody>
										<SheetFooter>
											<SheetClose render={<Button size="sm" variant="primary" />}>完成</SheetClose>
										</SheetFooter>
									</SheetPopup>
								</Sheet>

								<Popover>
									<PopoverTrigger render={<Button variant="outline" />}>Popover 气泡</PopoverTrigger>
									<PopoverPopup>
										<PopoverTitle>◎ 美肌之汤触发条件</PopoverTitle>
										<PopoverDescription>
											在温泉周围 3 格内配置花道教室、鲜花店或樱花树即可激活女性客层加成。
										</PopoverDescription>
										<div className="mt-3 flex justify-end">
											<PopoverClose render={<Button size="xs" variant="secondary" />}>知道了</PopoverClose>
										</div>
									</PopoverPopup>
								</Popover>

								<Menu>
									<MenuTrigger render={<Button variant="secondary" />}>
										<PixelMenuIcon className="size-3.5" />
										<span>Menu 菜单</span>
									</MenuTrigger>
									<MenuPopup>
										<MenuGroup>
											<MenuGroupLabel>排序方式</MenuGroupLabel>
											<MenuRadioGroup onValueChange={setMenuSort} value={menuSort}>
												<MenuRadioItem value="desc">最新发售 ↓</MenuRadioItem>
												<MenuRadioItem value="asc">历史编年 ↑</MenuRadioItem>
											</MenuRadioGroup>
										</MenuGroup>
										<MenuSeparator />
										<MenuCheckboxItem checked={showMenuBadge} onCheckedChange={setShowMenuBadge}>
											显示平台徽章
										</MenuCheckboxItem>
										<MenuSeparator />
										<MenuSub>
											<MenuSubTrigger>导出格式</MenuSubTrigger>
											<MenuPopup side="right">
												<MenuItem>导出 JSON</MenuItem>
												<MenuItem>复制 Markdown</MenuItem>
											</MenuPopup>
										</MenuSub>
										<MenuSeparator />
										<MenuItem>
											<span>复制条目链接</span>
											<MenuShortcut>⌘C</MenuShortcut>
										</MenuItem>
										<MenuItem variant="destructive">
											<span>重置缓存</span>
										</MenuItem>
									</MenuPopup>
								</Menu>

								<TooltipProvider delay={120}>
									<Tooltip>
										<TooltipTrigger render={<Button variant="outline" />}>Tooltip 提示</TooltipTrigger>
										<TooltipPopup>深咖像素气泡提示 · 悬停即现</TooltipPopup>
									</Tooltip>
								</TooltipProvider>

								<Button
									onClick={() => toastManager.add({
										description: '支持 default / info / success / warning / error 五种像素风状态通知。',
										title: '像素通知已送达',
										type: 'info',
									})}
									variant="emerald"
								>
									Toast 通知
								</Button>
							</div>
						</CardContent>
					</Card>
				</section>

				{/* 05. Crisp 16x16 Pixel SVG Icons */}
				<section className="space-y-6">
					<SectionHeading eyebrow="COMPONENTS · 05 PIXEL ICONS" id="icons" title="像素图标：品牌标志、16×16 控件与编者贴纸" />

					<Card>
						<CardHeader>
							<div>
								<CardTitle>站点品牌标志 · PixelBookLogoIcon</CardTitle>
								<CardDescription className="mt-1">
									统一收归于 @kairopedia/ui，供主站与文档站页头页脚复用，支持整数像素缩放。
								</CardDescription>
							</div>
						</CardHeader>
						<CardContent className="flex flex-wrap items-center gap-4">
							{[
								{ label: '1× · 16px', sizeClass: 'size-4' },
								{ label: '1.5× · 24px', sizeClass: 'size-6' },
								{ label: '2× · 32px', sizeClass: 'size-8' },
								{ label: '3× · 48px', sizeClass: 'size-12' },
							].map(item => (
								<div className="flex flex-col items-center gap-2 pixel-box bg-kairo-canvas/60 px-4 py-3" key={item.label}>
									<PixelBookLogoIcon className={item.sizeClass} />
									<span className="font-pixel-en text-[10px] text-kairo-ink-muted">{item.label}</span>
								</div>
							))}
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<div>
								<CardTitle>游戏平台像素图标 · PlatformIcon（10 枚）</CardTitle>
								<CardDescription className="mt-1">
									手绘 16×16 整数栅格像素剪影，默认启用各平台品牌色（tone=&quot;brand&quot;），高亮按钮可切 tone=&quot;current&quot; 继承文字色。
								</CardDescription>
							</div>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="
								grid grid-cols-2 gap-2.5
								sm:grid-cols-5
							"
							>
								{PLATFORM_ICON_GALLERY.map(item => (
									<div
										className="flex flex-col items-center justify-center gap-2 pixel-box bg-kairo-canvas/60 p-3 text-kairo-ink"
										key={item.key}
									>
										<PlatformIcon className="size-5" platform={item.key} />
										<div className="text-center">
											<p className="font-pixel text-xs text-kairo-ink">{item.label}</p>
											<p className="font-pixel-en text-[10px] text-kairo-ink-muted">{item.key}</p>
										</div>
									</div>
								))}
							</div>

							<Separator dashed />

							<div className="flex flex-wrap items-center gap-2">
								{PLATFORM_ICON_GALLERY.map(item => (
									<Badge className="gap-1.5 px-2 py-0.5 font-pixel-en text-[10px]" key={item.key} variant="default">
										<PlatformIcon className="size-3 shrink-0" platform={item.key} />
										<span className={item.key === 'mobile-jp' ? 'font-pixel text-xs' : undefined}>
											{item.label}
										</span>
									</Badge>
								))}
							</div>
						</CardContent>
					</Card>

					<div className="space-y-2.5">
						<p className="font-pixel text-xs text-kairo-ink-muted">基础交互 UI 像素图标（24 枚）</p>
						<div className="
							grid grid-cols-3 gap-2.5
							sm:grid-cols-6
							md:grid-cols-8
						"
						>
							{ICON_GALLERY.map(({ Icon, name }) => (
								<div
									className="flex flex-col items-center justify-center gap-2 pixel-box bg-kairo-paper p-3 text-kairo-ink"
									key={name}
								>
									<Icon className="size-4" />
									<span className="font-pixel-en text-[10px] text-kairo-ink-muted">{name}</span>
								</div>
							))}
						</div>
					</div>

					<div className="space-y-2.5">
						<p className="font-pixel text-xs text-kairo-ink-muted">页脚纹样（12 枚，9×9，只作平铺点缀）</p>
						<div className="
							grid grid-cols-3 gap-2.5
							sm:grid-cols-6
							md:grid-cols-12
						"
						>
							{FOOTER_MOTIFS.map(({ Icon, name }) => (
								<div
									className="flex flex-col items-center justify-center gap-2 pixel-box bg-kairo-paper p-3 text-kairo-ink"
									key={name}
								>
									<Icon className="size-4" />
									<span className="font-pixel-en text-[10px] text-kairo-ink-muted">{name}</span>
								</div>
							))}
						</div>
						<div
							className="
								relative h-24 overflow-hidden pixel-box bg-kairo-surface
								before:absolute before:inset-0 before:bg-kairo-border-hairline before:mask-[url(/pixel/footer-pattern.svg)] before:mask-size-[160px_160px] before:content-['']
							"
							aria-hidden="true"
						/>
					</div>

					<div className="space-y-2.5">
						<p className="font-pixel text-xs text-kairo-ink-muted">编者吐槽贴纸 · EditorSticker（25 枚，支持 @kairopedia/ui/stickers）</p>
						<div className="
							grid grid-cols-3 gap-2.5
							sm:grid-cols-5
							md:grid-cols-7
						"
						>
							{EDITOR_STICKERS.map(({ label, name }) => (
								<div
									className="flex flex-col items-center justify-center gap-1.5 pixel-box bg-kairo-paper p-3 text-kairo-ink"
									key={name}
								>
									<EditorSticker label={label} name={name} />
									<span className="font-pixel text-xs text-kairo-ink">{label}</span>
									<span className="font-pixel-en text-[10px] text-kairo-ink-muted">{name}</span>
								</div>
							))}
						</div>
					</div>
				</section>
			</div>

			{/* Command Jump Palette */}
			<CommandDialog onOpenChange={setCommandOpen} open={commandOpen} title="Kairo-UI 文档快速跳转">
				<CommandInput placeholder="跳转设计规范或组件分组..." />
				<CommandList>
					<CommandEmpty>未找到匹配项</CommandEmpty>
					{SIDEBAR_GROUPS.map((group, idx) => (
						<div key={group.heading}>
							{idx > 0 && <CommandSeparator />}
							<CommandGroup heading={group.heading}>
								{group.items.map(item => (
									<CommandItem key={item.href} onSelect={() => jumpTo(item.href)}>
										<span>{item.label}</span>
										<CommandShortcut>{item.href}</CommandShortcut>
									</CommandItem>
								))}
							</CommandGroup>
						</div>
					))}
				</CommandList>
				<CommandFooter>
					<span className="font-pixel-en text-[10px] text-kairo-ink-muted">KAIRO-UI COMMAND</span>
					<span className="text-[11px] text-kairo-ink-muted">↑↓ 选择 · ↵ 跳转 · 移动端自动切换 rounded-drawer</span>
				</CommandFooter>
			</CommandDialog>
		</div>
	)
}

export function KairoUiDocs() {
	return (
		<ToastProvider>
			<DocsInner />
		</ToastProvider>
	)
}
