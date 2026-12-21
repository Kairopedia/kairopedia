import type { EditorStickerGroup, EditorStickerName } from '@kairopedia/ui'

import type { LockupText } from '@/lib/brand-kit'

import {
	Alert,
	AlertDescription,
	AlertTitle,
	Badge,
	bookLogoSvg,
	Button,
	buttonVariants,
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
	EDITOR_STICKERS,
	EditorSticker,
	editorStickerSvg,
	FOOTER_MOTIFS,
	footerPatternSvg,
	KAIRO_BOOK_LOGO_PATHS,
	PixelAlertIcon,
	PixelArrowRightIcon,
	PixelArrowUpRightIcon,
	PixelBookLogoIcon,
	PixelCheckIcon,
	PixelCopyIcon,
	PixelInfoIcon,
	PixelSparkleIcon,
	Separator,
	ThemeToggle,
	toastManager,
	ToastProvider,
} from '@kairopedia/ui'
import { useMemo, useState } from 'react'

import {
	buildAvatarSvg,
	buildBrandKitReadme,
	buildLockupSvg,
	buildWordmarkPath,
	createZipBlob,
	downloadBlob,
	downloadText,
	getLockupDimensions,
	LOCKUP_WORDMARK_X,
	LOCKUP_WORDMARK_Y,
	svgToPngBlob,
} from '@/lib/brand-kit'

const SECTION_LINKS = [
	{ href: '#logos', label: '01 标志与锁组' },
	{ href: '#mascot', label: '02 吉祥物 Xat' },
	{ href: '#colors', label: '03 品牌色彩' },
	{ href: '#typography', label: '04 字体体系' },
	{ href: '#pattern', label: '05 品牌底纹' },
	{ href: '#guidelines', label: '06 使用规范' },
] as const

const LOGO_BACKGROUNDS = [
	{ bg: '#FAF8F3', border: '#E4DAC7', id: 'canvas', label: '暖纸', text: '#2C2119' },
	{ bg: '#F4EFE4', border: '#E4DAC7', id: 'surface', label: '暖面', text: '#2C2119' },
	{ bg: '#241E19', border: '#3D332A', id: 'dark', label: '深可可', text: '#F3EADC' },
	{ bg: '#F59E0B', border: '#D97706', id: 'amber', label: '琥珀', text: '#2C2119' },
] as const

const AVATAR_PRESETS = [
	{ bg: '#FAF8F3', filename: 'kairopedia-avatar-canvas', label: '暖纸底', ring: '#E4DAC7' },
	{ bg: '#F59E0B', filename: 'kairopedia-avatar-amber', label: '琥珀底', ring: '#D97706' },
	{ bg: '#FFE4E6', filename: 'kairopedia-avatar-rose', label: '樱粉底', ring: '#FDA4AF' },
] as const

const PATTERN_PRESETS = [
	{ bg: '#F4EFE4', fg: '#D8CCBA', id: 'surface', label: '暖纸' },
	{ bg: '#FEF3C7', fg: '#E5B769', id: 'amber', label: '琥珀' },
	{ bg: '#FFE4E6', fg: '#F4A6B4', id: 'rose', label: '樱粉' },
	{ bg: '#1A1512', fg: '#3A3028', id: 'dark', label: '深可可' },
] as const

const CORE_COLORS = [
	{ className: 'bg-kairo-canvas', darkHex: '#1A1512', hex: '#FAF8F3', name: '暖纸画布', token: '--kairo-canvas' },
	{ className: 'bg-kairo-paper', darkHex: '#241E19', hex: '#FFFFFF', name: '精装纸面', token: '--kairo-paper' },
	{ className: 'bg-kairo-ink', darkHex: '#F3EADC', hex: '#2C2119', name: '可可墨色', token: '--kairo-ink' },
	{ className: 'bg-kairo-amber', darkHex: '#F59E0B', hex: '#F59E0B', name: '开罗琥珀', token: '--kairo-amber' },
	{ hex: '#FF83AD', name: '书本樱粉', swatchBg: '#FF83AD', token: 'Book Cover' },
	{ hex: '#C93E76', name: '书脊莓红', swatchBg: '#C93E76', token: 'Book Spine' },
	{ hex: '#FFF3DF', name: '奶油书页', swatchBg: '#FFF3DF', token: 'Book Page' },
	{ hex: '#652943', name: '深梅描边', swatchBg: '#652943', token: 'Book Ink' },
] as const

const SEMANTIC_COLORS = [
	{ className: 'bg-kairo-amber', deepClass: 'bg-kairo-amber-deep', hex: '#F59E0B', name: 'Amber', role: '主品牌 / 杰作', softClass: 'bg-kairo-amber-soft', token: '--kairo-amber' },
	{ className: 'bg-kairo-sky', deepClass: 'bg-kairo-sky-deep', hex: '#38BDF8', name: 'Sky', role: '情报 / 新作', softClass: 'bg-kairo-sky-soft', token: '--kairo-sky' },
	{ className: 'bg-kairo-rose', deepClass: 'bg-kairo-rose-deep', hex: '#FB7185', name: 'Rose', role: '温泉 / 收藏', softClass: 'bg-kairo-rose-soft', token: '--kairo-rose' },
	{ className: 'bg-kairo-emerald', deepClass: 'bg-kairo-emerald-deep', hex: '#34D399', name: 'Emerald', role: '实测 / 不错', softClass: 'bg-kairo-emerald-soft', token: '--kairo-emerald' },
	{ className: 'bg-kairo-violet', deepClass: 'bg-kairo-violet-deep', hex: '#A78BFA', name: 'Violet', role: '联名 / 专题', softClass: 'bg-kairo-violet-soft', token: '--kairo-violet' },
] as const

const STICKER_FILTERS: { count: number, id: 'all' | EditorStickerGroup, label: string }[] = [
	{ count: EDITOR_STICKERS.length, id: 'all', label: '全部' },
	{ count: EDITOR_STICKERS.filter(s => s.group === 'base').length, id: 'base', label: '基础' },
	{ count: EDITOR_STICKERS.filter(s => s.group === 'mood').length, id: 'mood', label: '情绪' },
	{ count: EDITOR_STICKERS.filter(s => s.group === 'prop').length, id: 'prop', label: '道具' },
]

function LockupPreviewSvg({
	className,
	text,
	textColor,
}: {
	className?: string
	text: LockupText
	textColor: string
}) {
	const { d, width: wordmarkWidth } = buildWordmarkPath(text, LOCKUP_WORDMARK_X, LOCKUP_WORDMARK_Y)
	const totalWidth = LOCKUP_WORDMARK_X + wordmarkWidth
	return (
		<svg
			aria-hidden="true"
			className={className}
			shapeRendering="crispEdges"
			viewBox={`0 0 ${totalWidth} 16`}
		>
			<g>
				{KAIRO_BOOK_LOGO_PATHS.map(layer => (
					<path d={layer.d} fill={layer.fill} key={layer.fill} />
				))}
			</g>
			<path d={d} fill={textColor} />
		</svg>
	)
}

function AvatarPreviewSvg({
	background,
	className,
	padding = 4,
}: {
	background: string
	className?: string
	padding?: number
}) {
	const size = 16 + padding * 2
	const rx = Math.round(size * 0.2)
	return (
		<svg
			aria-hidden="true"
			className={className}
			shapeRendering="crispEdges"
			viewBox={`0 0 ${size} ${size}`}
		>
			<rect fill={background} height={size} rx={rx} width={size} />
			<g transform={`translate(${padding} ${padding})`}>
				{KAIRO_BOOK_LOGO_PATHS.map(layer => (
					<path d={layer.d} fill={layer.fill} key={layer.fill} />
				))}
			</g>
		</svg>
	)
}

function SectionHeading({
	description,
	eyebrow,
	id,
	title,
}: {
	description?: string
	eyebrow: string
	id: string
	title: string
}) {
	return (
		<div className="scroll-mt-20 space-y-1 border-b border-kairo-border-hairline pb-3" id={id}>
			<p className="font-pixel-en text-[11px] text-kairo-amber-deep">{eyebrow}</p>
			<h2 className="font-pixel text-xl text-kairo-ink">{title}</h2>
			{description && (
				<p className="text-xs/relaxed text-kairo-ink-muted">{description}</p>
			)}
		</div>
	)
}

async function copyTextWithToast(value: string, title: string, description: string) {
	try {
		await navigator.clipboard.writeText(value)
		toastManager.add({ description, title, type: 'success' })
	}
	catch {
		toastManager.add({ description: '当前浏览器环境限制剪贴板写入，请尝试直接下载文件。', title: '复制失败', type: 'error' })
	}
}

function BrandKitInner() {
	const [logoBgId, setLogoBgId] = useState<(typeof LOGO_BACKGROUNDS)[number]['id']>('canvas')
	const [patternBgId, setPatternBgId] = useState<(typeof PATTERN_PRESETS)[number]['id']>('surface')
	const [kairoUiLockupDark, setKairoUiLockupDark] = useState(false)
	const [stickerGroup, setStickerGroup] = useState<'all' | EditorStickerGroup>('all')
	const [downloadingZip, setDownloadingZip] = useState(false)

	const logoBg = LOGO_BACKGROUNDS.find(item => item.id === logoBgId) ?? LOGO_BACKGROUNDS[0]
	const patternBg = PATTERN_PRESETS.find(item => item.id === patternBgId) ?? PATTERN_PRESETS[0]

	const filteredStickers = useMemo(() => {
		if (stickerGroup === 'all') {
			return EDITOR_STICKERS
		}
		return EDITOR_STICKERS.filter(item => item.group === stickerGroup)
	}, [stickerGroup])

	const bookSvg = useMemo(() => bookLogoSvg(), [])
	const patternSvg = useMemo(() => footerPatternSvg(), [])

	const lockupConfigs = useMemo(() => ({
		kairopediaDark: {
			filename: 'kairopedia-lockup-light-text',
			svg: buildLockupSvg({ text: 'KAIROPEDIA', textColor: '#F3EADC' }),
			...getLockupDimensions('KAIROPEDIA'),
		},
		kairopediaLight: {
			filename: 'kairopedia-lockup-dark-text',
			svg: buildLockupSvg({ text: 'KAIROPEDIA', textColor: '#2C2119' }),
			...getLockupDimensions('KAIROPEDIA'),
		},
		kairoUiDark: {
			filename: 'kairo-ui-lockup-light-text',
			svg: buildLockupSvg({ text: 'KAIRO-UI', textColor: '#F3EADC' }),
			...getLockupDimensions('KAIRO-UI'),
		},
		kairoUiLight: {
			filename: 'kairo-ui-lockup-dark-text',
			svg: buildLockupSvg({ text: 'KAIRO-UI', textColor: '#2C2119' }),
			...getLockupDimensions('KAIRO-UI'),
		},
	}), [])

	async function handleDownloadPng(svg: string, width: number, height: number, filename: string, label: string) {
		try {
			const blob = await svgToPngBlob(svg, width, height)
			downloadBlob(blob, filename)
			toastManager.add({ description: `已导出 ${filename}（${width}×${height}）`, title: `${label} 已下载`, type: 'success' })
		}
		catch {
			toastManager.add({ description: 'PNG 导出失败，请尝试下载 SVG 源文件。', title: '导出失败', type: 'error' })
		}
	}

	function handleDownloadStickerSvg(name: EditorStickerName, label: string) {
		const svg = editorStickerSvg(name)
		downloadText(svg, `kairopedia-sticker-${name}.svg`)
		toastManager.add({ description: `已保存 kairopedia-sticker-${name}.svg`, title: `${label} SVG 已下载`, type: 'success' })
	}

	async function handleCopyStickerSvg(name: EditorStickerName, label: string) {
		await copyTextWithToast(editorStickerSvg(name), `已复制 ${label} SVG`, `${name}（20×20 矢量像素）`)
	}

	async function handleDownloadBrandKit() {
		if (downloadingZip) {
			return
		}
		setDownloadingZip(true)
		try {
			const entries: { data: string | Uint8Array, name: string }[] = [
				{ data: buildBrandKitReadme(), name: 'README.txt' },
				{ data: bookSvg, name: 'logo/kairopedia-book-logo.svg' },
				{ data: lockupConfigs.kairopediaLight.svg, name: `lockups/${lockupConfigs.kairopediaLight.filename}.svg` },
				{ data: lockupConfigs.kairopediaDark.svg, name: `lockups/${lockupConfigs.kairopediaDark.filename}.svg` },
				{ data: lockupConfigs.kairoUiLight.svg, name: `lockups/${lockupConfigs.kairoUiLight.filename}.svg` },
				{ data: lockupConfigs.kairoUiDark.svg, name: `lockups/${lockupConfigs.kairoUiDark.filename}.svg` },
				{ data: patternSvg, name: 'pattern/kairopedia-footer-pattern.svg' },
			]

			for (const preset of AVATAR_PRESETS) {
				const avatarSvg = buildAvatarSvg({ background: preset.bg, padding: 4, rounded: true })
				entries.push({ data: avatarSvg, name: `avatars/${preset.filename}.svg` })
				const avatarPng = await svgToPngBlob(avatarSvg, 576, 576)
				entries.push({ data: new Uint8Array(await avatarPng.arrayBuffer()), name: `avatars/${preset.filename}-576.png` })
			}

			const logoPng = await svgToPngBlob(bookSvg, 512, 512)
			entries.push({ data: new Uint8Array(await logoPng.arrayBuffer()), name: 'logo/kairopedia-book-logo-512.png' })

			for (const lockup of [
				lockupConfigs.kairopediaLight,
				lockupConfigs.kairopediaDark,
				lockupConfigs.kairoUiLight,
				lockupConfigs.kairoUiDark,
			]) {
				const png = await svgToPngBlob(lockup.svg, lockup.width * 16, lockup.height * 16)
				entries.push({
					data: new Uint8Array(await png.arrayBuffer()),
					name: `lockups/${lockup.filename}-${lockup.width * 16}x${lockup.height * 16}.png`,
				})
			}

			for (const sticker of EDITOR_STICKERS) {
				entries.push({
					data: editorStickerSvg(sticker.name),
					name: `mascot/kairopedia-sticker-${sticker.name}.svg`,
				})
			}

			const xatPng = await svgToPngBlob(editorStickerSvg('xat'), 400, 400)
			entries.push({ data: new Uint8Array(await xatPng.arrayBuffer()), name: 'mascot/kairopedia-sticker-xat-400.png' })

			const zip = createZipBlob(entries)
			downloadBlob(zip, 'kairopedia-brand-kit.zip')
			toastManager.add({
				description: `共打包 ${entries.length} 个原创矢量与高清像素文件。`,
				title: 'Brand Kit 已开始下载',
				type: 'success',
			})
		}
		catch {
			toastManager.add({ description: '打包下载失败，请逐项复制或下载 SVG。', title: '打包失败', type: 'error' })
		}
		finally {
			setDownloadingZip(false)
		}
	}

	const activeKairoUiLockup = kairoUiLockupDark ? lockupConfigs.kairoUiDark : lockupConfigs.kairoUiLight

	return (
		<div className="space-y-12 pb-8">
			{/* Hero */}
			<Card className="overflow-hidden">
				<CardContent className="
					grid gap-6 pixel-dot-grid p-6
					sm:p-8
					lg:grid-cols-[minmax(0,1fr)_260px] lg:items-center
				"
				>
					<div className="space-y-4">
						<div className="flex flex-wrap items-center gap-2">
							<Badge variant="amber">BRAND KIT</Badge>
							<Badge variant="default">SVG + PNG</Badge>
							<Badge variant="outline">MIT 原创资产</Badge>
						</div>
						<div className="space-y-2">
							<p className="font-pixel-en text-[11px] text-kairo-amber-deep">KAIROPEDIA · BRAND ASSETS</p>
							<h1 className="
								font-pixel text-2xl/tight text-kairo-ink
								sm:text-3xl/tight
							"
							>
								Kairopedia 品牌资源
							</h1>
							<p className="max-w-xl text-sm/relaxed text-kairo-ink-muted">
								汇集像素书本标志、无字体依赖横排锁组、站长吉祥物 Xat 全套贴纸、核心色板、字体规范与无缝底纹。所有文件均由
								{' '}
								<code className="font-mono text-xs">@kairopedia/ui</code>
								{' '}
								单一数据源实时生成，可直接复制 SVG 或导出整数倍高清 PNG。
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-2.5 pt-1">
							<Button
								disabled={downloadingZip}
								onClick={() => void handleDownloadBrandKit()}
								variant="primary"
							>
								<PixelSparkleIcon className="size-3.5" />
								<span>{downloadingZip ? '正在打包…' : '下载完整 Brand Kit (.zip)'}</span>
							</Button>
							<a
								className={buttonVariants({ variant: 'outline' })}
								href="https://ui.kairopedia.com/design"
								rel="noreferrer"
								target="_blank"
							>
								<span>DESIGN.md</span>
								<PixelArrowUpRightIcon className="size-3.5" />
							</a>
							<a
								className={buttonVariants({ variant: 'ghost' })}
								href="/about"
							>
								<span>关于与许可</span>
								<PixelArrowRightIcon className="size-3.5" />
							</a>
						</div>
					</div>

					<div className="flex items-center justify-center gap-5 pixel-window bg-kairo-paper/95 p-6">
						<div className="flex flex-col items-center gap-2">
							<PixelBookLogoIcon className="size-16 shrink-0" />
							<span className="font-pixel-en text-[10px] text-kairo-ink-muted">LOGO · 16×16</span>
						</div>
						<div aria-hidden="true" className="h-14 w-px bg-kairo-border-hairline" />
						<div className="flex flex-col items-center gap-2">
							<EditorSticker className="size-16 shrink-0" label="Xat 吉祥物" name="xat" />
							<span className="font-pixel-en text-[10px] text-kairo-ink-muted">XAT · 20×20</span>
						</div>
					</div>
				</CardContent>
			</Card>

			{/* Quick Section Jump Bar */}
			<nav
				aria-label="品牌资源目录"
				className="no-scrollbar flex gap-2 overflow-x-auto pb-1"
			>
				{SECTION_LINKS.map(item => (
					<a
						className="
							shrink-0 pixel-btn-subtle bg-kairo-paper px-3 py-1.5 font-pixel text-xs text-kairo-ink-muted no-underline
							hover:text-kairo-ink
						"
						href={item.href}
						key={item.href}
					>
						{item.label}
					</a>
				))}
			</nav>

			{/* 01 Logo & Lockups */}
			<section className="space-y-5">
				<SectionHeading
					description="标志与字标均以整数像素路径输出，粘贴到 Figma、Keynote 或 Markdown 中无需额外安装字体。"
					eyebrow="01 · LOGO & LOCKUPS"
					id="logos"
					title="标志、横排锁组与社交头像"
				/>

				{/* Primary Book Logo */}
				<Card className="overflow-hidden">
					<div className="
						grid
						md:grid-cols-[minmax(0,1fr)_320px]
					"
					>
						<div
							className="
								flex min-h-56 flex-col items-center justify-center gap-3 border-b border-kairo-border-hairline p-8 transition-colors
								md:border-r md:border-b-0
							"
							style={{ backgroundColor: logoBg.bg }}
						>
							<PixelBookLogoIcon className="size-28 shrink-0" />
							<span
								className="font-pixel-en text-[11px] opacity-75"
								style={{ color: logoBg.text }}
							>
								16×16 · CRISP EDGES
							</span>
						</div>
						<CardContent className="
							flex flex-col justify-between gap-5 p-5
							sm:p-6
						"
						>
							<div className="space-y-3">
								<div>
									<CardTitle className="font-pixel text-base">主标志 · 像素书本</CardTitle>
									<CardDescription className="mt-1">
										Kairopedia 与 Kairo-UI 共享的 16×16 粉色打开书本标识。请保持整数倍缩放，避免模糊插值。
									</CardDescription>
								</div>
								<div className="flex flex-wrap gap-1.5">
									{LOGO_BACKGROUNDS.map(preset => (
										<button
											className={`
												inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border px-2 py-1 font-pixel text-xs
												transition-colors
												${logoBgId === preset.id
											? 'border-kairo-amber-deep bg-kairo-amber-soft text-kairo-amber-ink'
											: `
												border-kairo-border-hairline bg-kairo-canvas text-kairo-ink-muted
												hover:text-kairo-ink
											`}
											`}
											key={preset.id}
											onClick={() => setLogoBgId(preset.id)}
											type="button"
										>
											<span
												aria-hidden="true"
												className="size-3 rounded-[2px] border border-kairo-ink/20"
												style={{ backgroundColor: preset.bg }}
											/>
											<span>{preset.label}</span>
										</button>
									))}
								</div>
							</div>
							<div className="flex flex-wrap gap-2">
								<Button
									onClick={() => void copyTextWithToast(bookSvg, '已复制主标志 SVG', 'PixelBookLogoIcon（16×16 矢量像素）')}
									size="sm"
									variant="primary"
								>
									<PixelCopyIcon className="size-3.5" />
									<span>复制 SVG</span>
								</Button>
								<Button
									onClick={() => {
										downloadText(bookSvg, 'kairopedia-book-logo.svg')
										toastManager.add({ description: '已保存 kairopedia-book-logo.svg', title: '主标志 SVG 已下载', type: 'success' })
									}}
									size="sm"
									variant="outline"
								>
									<span>下载 SVG</span>
								</Button>
								<Button
									onClick={() => void handleDownloadPng(bookSvg, 512, 512, 'kairopedia-book-logo-512.png', '主标志 PNG')}
									size="sm"
									variant="outline"
								>
									<span>PNG 512px</span>
								</Button>
							</div>
						</CardContent>
					</div>
				</Card>

				{/* Lockups */}
				<div className="
					grid gap-4
					md:grid-cols-2
				"
				>
					<Card className="overflow-hidden">
						<div className="flex h-36 items-center justify-center border-b border-kairo-border-hairline bg-[#FAF8F3] px-6">
							<LockupPreviewSvg className="h-10 w-auto max-w-full" text="KAIROPEDIA" textColor="#2C2119" />
						</div>
						<CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
							<div>
								<p className="font-pixel text-xs text-kairo-ink">横排锁组 · 浅底深字</p>
								<p className="font-pixel-en text-[10px] text-kairo-ink-muted">
									{lockupConfigs.kairopediaLight.width}
									×
									{lockupConfigs.kairopediaLight.height}
									{' '}
									· #2C2119
								</p>
							</div>
							<div className="flex flex-wrap gap-1.5">
								<Button
									onClick={() => void copyTextWithToast(lockupConfigs.kairopediaLight.svg, '已复制锁组 SVG', 'KAIROPEDIA 浅底深字')}
									size="xs"
									variant="secondary"
								>
									<PixelCopyIcon className="size-3" />
									<span>复制 SVG</span>
								</Button>
								<Button
									onClick={() => downloadText(lockupConfigs.kairopediaLight.svg, `${lockupConfigs.kairopediaLight.filename}.svg`)}
									size="xs"
									variant="outline"
								>
									<span>SVG</span>
								</Button>
								<Button
									onClick={() => void handleDownloadPng(
										lockupConfigs.kairopediaLight.svg,
										lockupConfigs.kairopediaLight.width * 16,
										lockupConfigs.kairopediaLight.height * 16,
										`${lockupConfigs.kairopediaLight.filename}.png`,
										'横排锁组 PNG',
									)}
									size="xs"
									variant="outline"
								>
									<span>PNG</span>
								</Button>
							</div>
						</CardContent>
					</Card>

					<Card className="overflow-hidden">
						<div className="flex h-36 items-center justify-center border-b border-kairo-border-hairline bg-[#1A1512] px-6">
							<LockupPreviewSvg className="h-10 w-auto max-w-full" text="KAIROPEDIA" textColor="#F3EADC" />
						</div>
						<CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
							<div>
								<p className="font-pixel text-xs text-kairo-ink">横排锁组 · 暗底浅字</p>
								<p className="font-pixel-en text-[10px] text-kairo-ink-muted">
									{lockupConfigs.kairopediaDark.width}
									×
									{lockupConfigs.kairopediaDark.height}
									{' '}
									· #F3EADC
								</p>
							</div>
							<div className="flex flex-wrap gap-1.5">
								<Button
									onClick={() => void copyTextWithToast(lockupConfigs.kairopediaDark.svg, '已复制锁组 SVG', 'KAIROPEDIA 暗底浅字')}
									size="xs"
									variant="secondary"
								>
									<PixelCopyIcon className="size-3" />
									<span>复制 SVG</span>
								</Button>
								<Button
									onClick={() => downloadText(lockupConfigs.kairopediaDark.svg, `${lockupConfigs.kairopediaDark.filename}.svg`)}
									size="xs"
									variant="outline"
								>
									<span>SVG</span>
								</Button>
								<Button
									onClick={() => void handleDownloadPng(
										lockupConfigs.kairopediaDark.svg,
										lockupConfigs.kairopediaDark.width * 16,
										lockupConfigs.kairopediaDark.height * 16,
										`${lockupConfigs.kairopediaDark.filename}.png`,
										'横排锁组 PNG',
									)}
									size="xs"
									variant="outline"
								>
									<span>PNG</span>
								</Button>
							</div>
						</CardContent>
					</Card>
				</div>

				{/* Kairo-UI Lockup + Avatar Containers */}
				<div className="
					grid gap-4
					lg:grid-cols-2
				"
				>
					<Card className="overflow-hidden">
						<div
							className="flex h-32 items-center justify-center border-b border-kairo-border-hairline px-6 transition-colors"
							style={{ backgroundColor: kairoUiLockupDark ? '#1A1512' : '#FAF8F3' }}
						>
							<LockupPreviewSvg
								className="h-10 w-auto max-w-full"
								text="KAIRO-UI"
								textColor={kairoUiLockupDark ? '#F3EADC' : '#2C2119'}
							/>
						</div>
						<CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
							<div className="space-y-0.5">
								<p className="font-pixel text-xs text-kairo-ink">子品牌 · KAIRO-UI</p>
								<p className="font-pixel-en text-[10px] text-kairo-ink-muted">
									{activeKairoUiLockup.width}
									×
									{activeKairoUiLockup.height}
									{' '}
									·
									{' '}
									{kairoUiLockupDark ? 'DARK BG' : 'LIGHT BG'}
								</p>
							</div>
							<div className="flex flex-wrap items-center gap-1.5">
								<Button
									onClick={() => setKairoUiLockupDark(prev => !prev)}
									size="xs"
									variant="ghost"
								>
									{kairoUiLockupDark ? '切浅底' : '切暗底'}
								</Button>
								<Button
									onClick={() => void copyTextWithToast(activeKairoUiLockup.svg, '已复制 KAIRO-UI SVG', kairoUiLockupDark ? '暗底浅字' : '浅底深字')}
									size="xs"
									variant="secondary"
								>
									<PixelCopyIcon className="size-3" />
									<span>复制 SVG</span>
								</Button>
								<Button
									onClick={() => void handleDownloadPng(
										activeKairoUiLockup.svg,
										activeKairoUiLockup.width * 16,
										activeKairoUiLockup.height * 16,
										`${activeKairoUiLockup.filename}.png`,
										'KAIRO-UI 锁组 PNG',
									)}
									size="xs"
									variant="outline"
								>
									<span>PNG</span>
								</Button>
							</div>
						</CardContent>
					</Card>

					<Card className="flex flex-col justify-between p-4">
						<div className="space-y-1">
							<p className="font-pixel text-xs text-kairo-ink">社交头像容器（24×24 · 圆角方形）</p>
							<p className="text-xs text-kairo-ink-muted">适用于 GitHub、社交平台与友情链接图标，PNG 为 576×576（24× 整数倍）。</p>
						</div>
						<div className="mt-3 grid grid-cols-3 gap-3">
							{AVATAR_PRESETS.map((preset) => {
								const svg = buildAvatarSvg({ background: preset.bg, padding: 4, rounded: true })
								return (
									<div className="flex flex-col items-center gap-2 pixel-box bg-kairo-canvas p-2.5" key={preset.filename}>
										<AvatarPreviewSvg background={preset.bg} className="size-12 shrink-0" />
										<span className="font-pixel text-xs text-kairo-ink-muted">{preset.label}</span>
										<div className="flex gap-1">
											<Button
												onClick={() => downloadText(svg, `${preset.filename}.svg`)}
												size="xs"
												variant="outline"
											>
												SVG
											</Button>
											<Button
												onClick={() => void handleDownloadPng(svg, 576, 576, `${preset.filename}-576.png`, `${preset.label}头像`)}
												size="xs"
												variant="outline"
											>
												PNG
											</Button>
										</div>
									</div>
								)
							})}
						</div>
					</Card>
				</div>
			</section>

			{/* 02 Mascot Xat & Editor Stickers */}
			<section className="space-y-5">
				<SectionHeading
					description="站长 Xat 是 Kairopedia 的原创像素吉祥物。全部 25 枚贴纸统一绘制于 20×20 整数网格，默认 2×（40×40），导出 PNG 为 20×（400×400）。"
					eyebrow="02 · MASCOT & STICKERS"
					id="mascot"
					title="吉祥物 Xat 与编者表情包（25 枚）"
				/>

				{/* Mascot Spotlight */}
				<Card className="overflow-hidden">
					<CardContent className="
						flex flex-col items-center gap-5 p-6
						sm:flex-row sm:justify-between
					"
					>
						<div className="
							flex flex-col items-center gap-4
							sm:flex-row
						"
						>
							<div className="flex size-24 shrink-0 items-center justify-center pixel-box bg-kairo-amber-soft/50">
								<EditorSticker className="size-20" label="Xat 吉祥物" name="xat" />
							</div>
							<div className="
								space-y-1.5 text-center
								sm:text-left
							"
							>
								<div className="
									flex flex-wrap items-center justify-center gap-2
									sm:justify-start
								"
								>
									<CardTitle className="font-pixel text-lg">Xat（站长吉祥物）</CardTitle>
									<Badge variant="amber">MASCOT</Badge>
								</div>
								<CardDescription className="max-w-md">
									粉色长发的像素小人形象，常用于编者吐槽、推荐导语与社区互动场景；全系列含 12 枚情绪表情与 12 枚趣味道具。
								</CardDescription>
							</div>
						</div>
						<div className="flex shrink-0 flex-wrap justify-center gap-2">
							<Button
								onClick={() => void handleCopyStickerSvg('xat', 'Xat')}
								size="sm"
								variant="primary"
							>
								<PixelCopyIcon className="size-3.5" />
								<span>复制 SVG</span>
							</Button>
							<Button
								onClick={() => handleDownloadStickerSvg('xat', 'Xat')}
								size="sm"
								variant="outline"
							>
								<span>下载 SVG</span>
							</Button>
							<Button
								onClick={() => void handleDownloadPng(editorStickerSvg('xat'), 400, 400, 'kairopedia-sticker-xat-400.png', 'Xat 贴纸')}
								size="sm"
								variant="outline"
							>
								<span>PNG 400px</span>
							</Button>
						</div>
					</CardContent>
				</Card>

				{/* Filter Tabs */}
				<div className="flex flex-wrap items-center gap-2">
					{STICKER_FILTERS.map(tab => (
						<Button
							key={tab.id}
							onClick={() => setStickerGroup(tab.id)}
							size="xs"
							variant={stickerGroup === tab.id ? 'primary' : 'outline'}
						>
							<span>{tab.label}</span>
							<span className="font-pixel-en text-[10px] opacity-75">{tab.count}</span>
						</Button>
					))}
				</div>

				{/* Sticker Grid */}
				<div className="
					grid grid-cols-2 gap-3
					sm:grid-cols-3
					md:grid-cols-5
					lg:grid-cols-7
				"
				>
					{filteredStickers.map(({ label, name }) => (
						<div
							className="flex flex-col items-center gap-2 pixel-window bg-kairo-paper p-3"
							key={name}
						>
							<div className="flex size-12 items-center justify-center rounded-[5px] bg-kairo-canvas">
								<EditorSticker label={label} name={name} />
							</div>
							<div className="text-center leading-tight">
								<p className="font-pixel text-xs text-kairo-ink">{label}</p>
								<p className="font-pixel-en text-[10px] text-kairo-ink-muted">{name}</p>
							</div>
							<div className="flex w-full gap-1 pt-0.5">
								<button
									className="
										flex-1 cursor-pointer rounded-[4px] border border-kairo-border-hairline bg-kairo-surface py-1 font-pixel-en text-[10px] text-kairo-ink
										transition-colors
										hover:border-kairo-border-accent hover:bg-kairo-amber-soft/60
									"
									onClick={() => void handleCopyStickerSvg(name, label)}
									title={`复制 ${label} SVG`}
									type="button"
								>
									SVG
								</button>
								<button
									className="
										flex-1 cursor-pointer rounded-[4px] border border-kairo-border-hairline bg-kairo-paper py-1 font-pixel-en text-[10px] text-kairo-ink-muted
										transition-colors
										hover:border-kairo-border-accent hover:text-kairo-ink
									"
									onClick={() => void handleDownloadPng(editorStickerSvg(name), 400, 400, `kairopedia-sticker-${name}-400.png`, label)}
									title={`下载 ${label} PNG (400×400)`}
									type="button"
								>
									PNG
								</button>
							</div>
						</div>
					))}
				</div>
			</section>

			{/* 03 Brand Colors */}
			<section className="space-y-5">
				<div className="flex flex-wrap items-end justify-between gap-3 border-b border-kairo-border-hairline pb-3">
					<div className="scroll-mt-20 space-y-1" id="colors">
						<p className="font-pixel-en text-[11px] text-kairo-amber-deep">03 · BRAND COLORS</p>
						<h2 className="font-pixel text-xl text-kairo-ink">核心品牌色与五色语义色板</h2>
						<p className="text-xs text-kairo-ink-muted">点击色卡复制 HEX 色值；切换浅色 / 暗色模式可查看对应表面色。</p>
					</div>
					<ThemeToggle mode="segmented" />
				</div>

				<div className="
					grid grid-cols-2 gap-3
					sm:grid-cols-4
				"
				>
					{CORE_COLORS.map(swatch => (
						<button
							className="pixel-window-hover cursor-pointer bg-kairo-paper p-2.5 text-left"
							key={swatch.token}
							onClick={() => void copyTextWithToast(swatch.hex, '已复制色值', `${swatch.name}（${swatch.hex}）`)}
							type="button"
						>
							<div
								className={`
									h-14 w-full pixel-box
									${'className' in swatch ? swatch.className : ''}
								`}
								style={'swatchBg' in swatch ? { backgroundColor: swatch.swatchBg } : undefined}
							/>
							<div className="mt-2.5 space-y-0.5">
								<p className="font-pixel text-xs text-kairo-ink">{swatch.name}</p>
								<div className="flex items-center justify-between gap-1">
									<span className="font-pixel-en text-[10px] text-kairo-ink-muted">
										{'darkHex' in swatch
											? (
													<>
														<span className="dark:hidden">{swatch.hex}</span>
														<span className="
															hidden
															dark:inline
														"
														>
															{swatch.darkHex}
														</span>
													</>
												)
											: swatch.hex}
									</span>
									<span className="truncate font-mono text-[10px] text-kairo-ink-muted">{swatch.token}</span>
								</div>
							</div>
						</button>
					))}
				</div>

				<div className="
					grid grid-cols-2 gap-3
					sm:grid-cols-5
				"
				>
					{SEMANTIC_COLORS.map(swatch => (
						<button
							className="pixel-window-hover cursor-pointer bg-kairo-paper p-2.5 text-left"
							key={swatch.token}
							onClick={() => void copyTextWithToast(swatch.hex, '已复制语义色', `${swatch.name}（${swatch.hex}）`)}
							type="button"
						>
							<div className="grid h-11 grid-cols-3 overflow-hidden pixel-box">
								<div className={swatch.softClass} />
								<div className={swatch.className} />
								<div className={swatch.deepClass} />
							</div>
							<div className="mt-2 space-y-0.5">
								<p className="font-pixel text-xs text-kairo-ink">{swatch.name}</p>
								<p className="text-[11px] text-kairo-ink-muted">{swatch.role}</p>
								<p className="font-pixel-en text-[10px] text-kairo-ink-muted">{swatch.hex}</p>
							</div>
						</button>
					))}
				</div>
			</section>

			{/* 04 Typography */}
			<section className="space-y-5">
				<SectionHeading
					description="像素字仅用于品牌字标、眉标与按钮点缀，并严格锁定单字重 400（禁止假粗体）；正文坚持现代无衬线字体。"
					eyebrow="04 · TYPOGRAPHY"
					id="typography"
					title="字体体系"
				/>

				<Card>
					<CardContent className="
						space-y-5 p-5
						sm:p-6
					"
					>
						<div className="flex flex-wrap items-baseline justify-between gap-3">
							<span className="
								font-pixel-en text-2xl text-kairo-ink
								sm:text-3xl
							"
							>
								KAIROPEDIA · 2026
							</span>
							<div className="flex flex-wrap items-center gap-2">
								<Badge variant="default">Silkscreen</Badge>
								<span className="font-mono text-xs text-kairo-ink-muted">400 only · 英文/数字字标</span>
							</div>
						</div>
						<Separator dashed />
						<div className="flex flex-wrap items-baseline justify-between gap-3">
							<span className="
								font-pixel text-xl text-kairo-ink
								sm:text-2xl
							"
							>
								开罗游戏百科 · 轻盈精装像素风
							</span>
							<div className="flex flex-wrap items-center gap-2">
								<Badge variant="default">Fusion Pixel 12px</Badge>
								<span className="font-mono text-xs text-kairo-ink-muted">400 only · 最小 12px</span>
							</div>
						</div>
						<Separator dashed />
						<div className="flex flex-wrap items-baseline justify-between gap-3">
							<span className="text-base font-medium text-kairo-ink">结构化攻略、作品图鉴与组合反查表使用无衬线正文，久看不累。</span>
							<div className="flex flex-wrap items-center gap-2">
								<Badge variant="default">Hanken Grotesk</Badge>
								<span className="font-mono text-xs text-kairo-ink-muted">400 / 500 / 600 · 正文</span>
							</div>
						</div>
					</CardContent>
				</Card>
			</section>

			{/* 05 Pattern & Motifs */}
			<section className="space-y-5">
				<SectionHeading
					description="由 12 枚 9×9 单色像素剪影排布而成的 160×160 无缝平铺底纹，可通过 CSS mask 自由着色。"
					eyebrow="05 · BRAND PATTERN"
					id="pattern"
					title="无缝品牌底纹与 12 枚纹样"
				/>

				<Card className="overflow-hidden">
					<div
						className="relative h-40 w-full border-b border-kairo-border-hairline transition-colors"
						style={{ backgroundColor: patternBg.bg }}
					>
						<div
							style={{
								backgroundColor: patternBg.fg,
								maskImage: 'url(/pixel/footer-pattern.svg)',
								maskSize: '160px 160px',
								WebkitMaskImage: 'url(/pixel/footer-pattern.svg)',
								WebkitMaskSize: '160px 160px',
							}}
							aria-hidden="true"
							className="absolute inset-0"
						/>
					</div>
					<CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
						<div className="flex flex-wrap gap-1.5">
							{PATTERN_PRESETS.map(preset => (
								<button
									className={`
										inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border px-2 py-1 font-pixel text-xs
										transition-colors
										${patternBgId === preset.id
									? 'border-kairo-amber-deep bg-kairo-amber-soft text-kairo-amber-ink'
									: `
										border-kairo-border-hairline bg-kairo-canvas text-kairo-ink-muted
										hover:text-kairo-ink
									`}
									`}
									key={preset.id}
									onClick={() => setPatternBgId(preset.id)}
									type="button"
								>
									<span
										aria-hidden="true"
										className="size-3 rounded-[2px] border border-kairo-ink/20"
										style={{ backgroundColor: preset.bg }}
									/>
									<span>{preset.label}</span>
								</button>
							))}
						</div>
						<div className="flex gap-2">
							<Button
								onClick={() => void copyTextWithToast(patternSvg, '已复制底纹 SVG', '160×160 无缝平铺底纹')}
								size="sm"
								variant="secondary"
							>
								<PixelCopyIcon className="size-3.5" />
								<span>复制 SVG</span>
							</Button>
							<Button
								onClick={() => {
									downloadText(patternSvg, 'kairopedia-footer-pattern.svg')
									toastManager.add({ description: '已保存 kairopedia-footer-pattern.svg', title: '底纹 SVG 已下载', type: 'success' })
								}}
								size="sm"
								variant="outline"
							>
								<span>下载 SVG</span>
							</Button>
						</div>
					</CardContent>
				</Card>

				<div className="
					grid grid-cols-4 gap-2.5
					sm:grid-cols-6
					md:grid-cols-12
				"
				>
					{FOOTER_MOTIFS.map(({ Icon, name }) => (
						<div
							className="flex flex-col items-center justify-center gap-1.5 pixel-box bg-kairo-paper p-2.5 text-kairo-ink"
							key={name}
						>
							<Icon className="size-4" />
							<span className="font-pixel-en text-[10px] text-kairo-ink-muted">{name}</span>
						</div>
					))}
				</div>
			</section>

			{/* 06 Usage Guidelines & Copyright Boundary */}
			<section className="space-y-5">
				<SectionHeading
					description="维护像素视觉的锐利一致，并明确区分本站原创资产与官方游戏素材的版权边界。"
					eyebrow="06 · GUIDELINES"
					id="guidelines"
					title="使用规范与版权边界"
				/>

				<div className="
					grid gap-4
					md:grid-cols-2
				"
				>
					<Card className="overflow-hidden border-kairo-emerald-deep/25">
						<CardHeader className="pb-2">
							<div className="inline-flex items-center gap-2 text-kairo-emerald-deep">
								<PixelCheckIcon className="size-4" />
								<CardTitle className="font-pixel text-sm text-kairo-emerald-deep">DO · 推荐做法</CardTitle>
							</div>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="flex h-24 items-center justify-center pixel-box bg-kairo-canvas">
								<div className="rounded-[4px] border border-dashed border-kairo-emerald-deep/40 px-4 py-2.5">
									<LockupPreviewSvg className="h-8 w-auto" text="KAIROPEDIA" textColor="#2C2119" />
								</div>
							</div>
							<ul className="space-y-1.5 text-xs/relaxed text-kairo-ink-muted">
								<li>
									• 按整数倍缩放并开启最近邻渲染（
									<code>image-rendering: pixelated</code>
									）。
								</li>
								<li>• 在标志与锁组四周保留至少书本宽度 1/4 的净空留白。</li>
								<li>
									• 浅底使用深可可字（
									<code>#2C2119</code>
									），暗底使用奶油字（
									<code>#F3EADC</code>
									）。
								</li>
								<li>
									• 像素字保持
									<code>font-weight: 400</code>
									，中文不小于
									<code>12px</code>
									。
								</li>
							</ul>
						</CardContent>
					</Card>

					<Card className="overflow-hidden border-kairo-danger-deep/25">
						<CardHeader className="pb-2">
							<div className="inline-flex items-center gap-2 text-kairo-danger-deep">
								<PixelAlertIcon className="size-4" />
								<CardTitle className="font-pixel text-sm text-kairo-danger-deep">DON&apos;T · 避免做法</CardTitle>
							</div>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="flex h-24 items-center justify-around gap-4 pixel-box bg-kairo-canvas px-4">
								<div className="flex flex-col items-center gap-1.5">
									<PixelBookLogoIcon className="h-8 w-16 opacity-90" preserveAspectRatio="none" />
									<span className="font-pixel text-xs text-kairo-danger-deep">拉伸变形</span>
								</div>
								<div aria-hidden="true" className="h-10 w-px bg-kairo-border-hairline" />
								<div className="flex flex-col items-center gap-1.5">
									<PixelBookLogoIcon className="size-8 blur-[1.5px]" />
									<span className="font-pixel text-xs text-kairo-danger-deep">模糊插值</span>
								</div>
								<div aria-hidden="true" className="h-10 w-px bg-kairo-border-hairline" />
								<div className="flex flex-col items-center gap-1.5">
									<PixelBookLogoIcon className="size-8 hue-rotate-180" />
									<span className="font-pixel text-xs text-kairo-danger-deep">随意改色</span>
								</div>
							</div>
							<ul className="space-y-1.5 text-xs/relaxed text-kairo-ink-muted">
								<li>• 禁止非等比拉伸、倾斜或裁切书本标志边缘。</li>
								<li>• 禁止使用双线性模糊滤镜、厚重外发光或投影。</li>
								<li>• 禁止更改主标志原有的樱粉与奶油配色层次。</li>
								<li>• 禁止给像素字体施加浏览器假粗体（faux bold）。</li>
							</ul>
						</CardContent>
					</Card>
				</div>

				<Alert variant="info">
					<PixelInfoIcon />
					<AlertTitle>版权边界说明</AlertTitle>
					<AlertDescription className="space-y-1.5">
						<p>
							本页提供的 Brand Kit 仅包含 Kairopedia 原创视觉资产（书本标志、锁组、Xat 吉祥物贴纸、底纹与色板），
							<strong>不包含</strong>
							任何游戏图标、官方截图、游戏内图鉴或角色精灵——上述游戏素材版权归 © Kairosoft 及相应权利方所有，与本站无隶属或授权关系。
						</p>
						<p>
							完整分目录开源许可证见
							{' '}
							<a className="font-medium underline underline-offset-2" href="/about">关于与许可</a>
							，组件与设计规范见
							{' '}
							<a className="font-medium underline underline-offset-2" href="https://ui.kairopedia.com/design" rel="noreferrer" target="_blank">Kairo-UI DESIGN.md</a>
							。
						</p>
					</AlertDescription>
				</Alert>
			</section>
		</div>
	)
}

export function BrandKit() {
	return (
		<ToastProvider>
			<BrandKitInner />
		</ToastProvider>
	)
}
