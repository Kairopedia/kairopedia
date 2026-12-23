import type { ReactElement, SVGProps } from 'react'

export type PixelIconProps = SVGProps<SVGSVGElement>

function baseProps(props: PixelIconProps): SVGProps<SVGSVGElement> {
	return {
		'aria-hidden': true,
		'fill': 'currentColor',
		'shapeRendering': 'crispEdges',
		'viewBox': '0 0 16 16',
		...props,
	}
}

/* -------------------------------------------------------------------------- */
/* UI Pixel Icons (16x16 integer grid, 2px base stroke, 1-2px safe margin)    */
/* -------------------------------------------------------------------------- */

export function PixelCheckIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M12 4h2v2h-2zM10 6h2v2h-2zM8 8h2v2H8zM6 10h2v2H6zM4 8h2v2H4zM2 6h2v2H2z" />
		</svg>
	)
}

export function PixelMinusIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<rect height="2" width="10" x="3" y="7" />
		</svg>
	)
}

export function PixelPlusIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<rect height="2" width="10" x="3" y="7" />
			<rect height="10" width="2" x="7" y="3" />
		</svg>
	)
}

export function PixelCloseIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M3 3h2v2H3zM5 5h2v2H5zM7 7h2v2H7zM9 9h2v2H9zM11 11h2v2h-2zM11 3h2v2h-2zM9 5h2v2H9zM5 9h2v2H5zM3 11h2v2H3z" />
		</svg>
	)
}

export function PixelChevronDownIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M3 5h2v2H3zM5 7h2v2H5zM7 9h2v2H7zM9 7h2v2H9zM11 5h2v2h-2z" />
		</svg>
	)
}

export function PixelChevronUpIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M7 5h2v2H7zM5 7h2v2H5zM9 7h2v2H9zM3 9h2v2H3zM11 9h2v2h-2z" />
		</svg>
	)
}

export function PixelChevronRightIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M5 3h2v2H5zM7 5h2v2H7zM9 7h2v2H9zM7 9h2v2H7zM5 11h2v2H5z" />
		</svg>
	)
}

export function PixelChevronLeftIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M9 3h2v2H9zM7 5h2v2H7zM5 7h2v2H5zM7 9h2v2H7zM9 11h2v2H9z" />
		</svg>
	)
}

export function PixelChevronsUpDownIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M7 2h2v2H7zM5 4h2v2H5zM9 4h2v2H9zM5 10h2v2H5zM9 10h2v2H9zM7 12h2v2H7z" />
		</svg>
	)
}

export function PixelSearchIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M4 1h4v1h-4zM2 2h8v1h-8zM2 3h2v1h-2zM8 3h2v1h-2zM1 4h2v4h-2zM9 4h2v4h-2zM2 8h2v1h-2zM8 8h2v1h-2zM2 9h9v1h-9zM4 10h4v1h-4zM9 10h3v1h-3zM10 11h3v1h-3zM11 12h3v1h-3zM12 13h3v1h-3zM13 14h2v1h-2z" />
		</svg>
	)
}

export function PixelArrowRightIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 7h9v2H2zM8 4h2v2H8zM10 6h2v2h-2zM12 7h2v2h-2zM10 8h2v2h-2zM8 10h2v2H8z" />
		</svg>
	)
}

export function PixelArrowUpRightIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M6 3h7v2H6zM11 5h2v5h-2zM9 5h2v2H9zM7 7h2v2H7zM5 9h2v2H5zM3 11h2v2H3z" />
		</svg>
	)
}

export function PixelInfoIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M5 2h6v2H5zM3 4h2v2H3zM11 4h2v2h-2zM2 6h2v4H2zM12 6h2v4h-2zM3 10h2v2H3zM11 10h2v2h-2zM5 12h6v2H5zM7 5h2v2H7zM7 8h2v3H7z" />
		</svg>
	)
}

export function PixelAlertIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M7 1h2v1h-2zM6 2h4v1h-4zM5 3h2v1h-2zM9 3h2v1h-2zM4 4h2v1h-2zM10 4h2v1h-2zM3 5h2v2h-2zM7 5h2v4h-2zM11 5h2v2h-2zM2 7h2v2h-2zM12 7h2v2h-2zM1 9h2v3h-2zM13 9h2v3h-2zM7 10h2v2h-2zM1 12h14v2h-14z" />
		</svg>
	)
}

export function PixelSparkleIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M7 1h2v4H7zM7 11h2v4H7zM1 7h4v2H1zM11 7h4v2h-4zM5 5h2v2H5zM9 5h2v2H9zM5 9h2v2H5zM9 9h2v2H9zM7 7h2v2H7z" />
		</svg>
	)
}

export function PixelStarIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M7 1h2v3H7zM6 4h4v2H6zM2 6h12v2H2zM4 8h8v2H4zM5 10h6v2H5zM4 12h3v2H4zM9 12h3v2H9z" />
		</svg>
	)
}

export function PixelMenuIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<rect height="2" width="12" x="2" y="3" />
			<rect height="2" width="12" x="2" y="7" />
			<rect height="2" width="12" x="2" y="11" />
		</svg>
	)
}

export function PixelSlidersIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<rect height="2" width="12" x="2" y="4" />
			<rect height="4" width="3" x="4" y="3" />
			<rect height="2" width="12" x="2" y="10" />
			<rect height="4" width="3" x="9" y="9" />
		</svg>
	)
}

export function PixelCopyIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 2h8v2h-8zM2 4h2v6h-2zM6 6h8v2h-8zM6 8h2v4h-2zM12 8h2v4h-2zM6 12h8v2h-8z" />
		</svg>
	)
}

export function PixelImageIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 3h12v2H2zM2 5h2v6H2zM12 5h2v6h-2zM2 11h12v2H2zM5 6h2v2H5zM9 7h2v2H9zM7 9h5v2H7z" />
		</svg>
	)
}

export function PixelFullScreenIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 2h5v2H4v3H2zM9 2h5v5h-2V4H9zM2 9h2v3h3v2H2zM12 9h2v5H9v-2h3z" />
		</svg>
	)
}

export function PixelFullScreenExitIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M5 2h2v5H2V5h3zM9 2h2v3h3v2H9zM2 9h5v5H5v-3H2zM9 9h5v2h-3v3H9z" />
		</svg>
	)
}

export function PixelTrashIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M6 2h4v2H6zM2 4h12v2H2zM4 6h2v7H4zM7 6h2v7H7zM10 6h2v7h-2zM4 12h8v2H4z" />
		</svg>
	)
}

export function PixelUndoIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 5h9v2H2zM4 3h2v2H4zM4 7h2v2H4zM11 7h2v4h-2zM6 11h5v2H6z" />
		</svg>
	)
}

export function PixelRedoIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M5 5h9v2H5zM10 3h2v2h-2zM10 7h2v2h-2zM3 7h2v4H3zM5 11h5v2H5z" />
		</svg>
	)
}

export function PixelDotsHorizontalIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<rect height="2" width="2" x="3" y="7" />
			<rect height="2" width="2" x="7" y="7" />
			<rect height="2" width="2" x="11" y="7" />
		</svg>
	)
}

export function PixelSunIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M7 1h2v2H7zM7 13h2v2H7zM1 7h2v2H1zM13 7h2v2h-2zM3 3h2v2H3zM11 3h2v2h-2zM3 11h2v2H3zM11 11h2v2h-2zM6 5h4v1H6zM5 6h6v4H5zM6 10h4v1H6z" />
		</svg>
	)
}

export function PixelMoonIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M6 2h4v1H6zM4 3h4v1H4zM3 4h3v1H3zM2 5h3v2H2zM2 7h3v3H2zM3 10h4v1H3zM4 11h7v1H4zM10 10h3v1h-3zM11 9h2v1h-2zM5 12h7v1H5zM6 13h5v1H6z" />
		</svg>
	)
}

export function PixelMonitorIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 2h12v2h-12zM2 4h2v4h-2zM12 4h2v4h-2zM2 8h12v2h-12zM7 10h2v2h-2zM4 12h8v2h-8z" />
		</svg>
	)
}

/* -------------------------------------------------------------------------- */
/* Platform Pixel Icons (16x16 integer grid, shapeRendering="crispEdges")     */
/* -------------------------------------------------------------------------- */

export function PixelIosIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M9 1h2v1h-2zM8 2h2v1h-2zM7 3h1v1h-1zM4 4h3v1h-3zM8 4h3v1h-3zM3 5h9v1h-9zM2 6h11v1h-11zM2 7h9v1h-9zM2 8h8v1h-8zM2 9h8v1h-8zM2 10h9v1h-9zM2 11h11v1h-11zM3 12h9v1h-9zM4 13h3v1h-3zM8 13h3v1h-3zM5 14h2v1h-2zM8 14h2v1h-2z" />
		</svg>
	)
}

export function PixelAndroidIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M3 3h1v1h-1zM12 3h1v1h-1zM4 4h1v1h-1zM11 4h1v1h-1zM5 5h6v1h-6zM3 6h10v1h-10zM2 7h12v1h-12zM1 8h14v1h-14zM1 9h3v1h-3zM6 9h4v1h-4zM12 9h3v1h-3zM1 10h3v1h-3zM6 10h4v1h-4zM12 10h3v1h-3zM1 11h14v1h-14zM1 12h14v1h-14z" />
		</svg>
	)
}

export function PixelSwitchIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 2h5v1h-5zM9 2h5v1h-5zM1 3h6v1h-6zM9 3h6v1h-6zM1 4h6v1h-6zM9 4h1v1h-1zM14 4h1v1h-1zM1 5h2v1h-2zM5 5h2v1h-2zM9 5h1v1h-1zM14 5h1v1h-1zM1 6h2v1h-2zM5 6h2v1h-2zM9 6h1v1h-1zM14 6h1v1h-1zM1 7h6v1h-6zM9 7h1v1h-1zM14 7h1v1h-1zM1 8h6v1h-6zM9 8h1v1h-1zM11 8h2v1h-2zM14 8h1v1h-1zM1 9h6v1h-6zM9 9h1v1h-1zM11 9h2v1h-2zM14 9h1v1h-1zM1 10h6v1h-6zM9 10h1v1h-1zM14 10h1v1h-1zM1 11h6v1h-6zM9 11h1v1h-1zM14 11h1v1h-1zM1 12h6v1h-6zM9 12h6v1h-6zM2 13h5v1h-5zM9 13h5v1h-5z" />
		</svg>
	)
}

export function PixelSwitch2Icon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M2 1h4v1h-4zM8 1h4v1h-4zM1 2h5v2h-5zM8 2h5v1h-5zM8 3h1v5h-1zM12 3h1v3h-1zM1 4h1v2h-1zM4 4h2v2h-2zM1 6h5v4h-5zM11 7h3v1h-3zM10 8h5v1h-5zM10 9h2v1h-2zM13 9h2v2h-2zM2 10h4v1h-4zM12 11h2v1h-2zM11 12h2v1h-2zM10 13h5v2h-5z" />
		</svg>
	)
}

export function PixelSteamIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M8 2h5v1h-5zM7 3h7v1h-7zM7 4h2v1h-2zM12 4h2v1h-2zM7 5h2v1h-2zM10 5h1v1h-1zM12 5h2v1h-2zM7 6h2v1h-2zM12 6h2v1h-2zM6 7h8v1h-8zM1 8h2v1h-2zM5 8h6v1h-6zM2 9h8v1h-8zM3 10h3v1h-3zM7 10h2v1h-2zM10 10h2v1h-2zM5 11h2v1h-2zM10 11h2v1h-2zM5 12h2v1h-2zM8 12h1v1h-1zM10 12h2v1h-2zM6 13h5v1h-5z" />
		</svg>
	)
}

export function PixelPsIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M6 1h2v1h-2zM6 2h4v1h-4zM6 3h5v1h-5zM6 4h2v1h-2zM10 4h2v1h-2zM6 5h2v1h-2zM10 5h2v1h-2zM6 6h2v1h-2zM10 6h2v1h-2zM6 7h2v1h-2zM10 7h2v1h-2zM6 8h2v1h-2zM9 8h2v1h-2zM6 9h2v1h-2zM2 10h3v1h-3zM6 10h2v1h-2zM10 10h4v1h-4zM1 11h2v1h-2zM6 11h2v1h-2zM12 11h3v1h-3zM1 12h4v1h-4zM6 12h2v1h-2zM10 12h4v1h-4zM6 13h2v1h-2zM6 14h2v1h-2z" />
		</svg>
	)
}

export function PixelXboxIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M5 1h6v1h-6zM4 2h8v1h-8zM5 3h6v1h-6zM1 4h1v1h-1zM6 4h4v1h-4zM14 4h1v1h-1zM1 5h2v1h-2zM13 5h2v1h-2zM1 6h3v1h-3zM12 6h3v1h-3zM1 7h3v1h-3zM7 7h2v1h-2zM12 7h3v1h-3zM1 8h3v1h-3zM6 8h4v1h-4zM12 8h3v1h-3zM1 9h3v1h-3zM5 9h6v1h-6zM12 9h3v1h-3zM1 10h2v1h-2zM5 10h6v1h-6zM13 10h2v1h-2zM1 11h2v1h-2zM4 11h8v1h-8zM13 11h2v1h-2zM2 12h1v1h-1zM4 12h8v1h-8zM13 12h1v1h-1zM4 13h8v1h-8zM5 14h6v1h-6z" />
		</svg>
	)
}

export function PixelPcIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M1 2h14v2h-14zM1 4h2v4h-2zM13 4h2v4h-2zM5 5h2v2h-2zM1 8h14v2h-14zM6 10h4v2h-4zM3 12h10v2h-10z" />
		</svg>
	)
}

export function PixelMobileJpIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M10 1h2v2h-2zM3 3h10v2h-10zM3 5h2v3h-2zM11 5h2v3h-2zM3 8h10v2h-10zM3 10h2v1h-2zM7 10h2v1h-2zM11 10h2v1h-2zM3 11h10v1h-10zM3 12h2v1h-2zM7 12h2v1h-2zM11 12h2v1h-2zM3 13h10v1h-10zM4 14h8v1h-8z" />
		</svg>
	)
}

export function PixelWebIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<path d="M4 1h8v1h-8zM2 2h12v1h-12zM2 3h2v1h-2zM6 3h4v1h-4zM12 3h2v1h-2zM1 4h2v3h-2zM5 4h2v3h-2zM9 4h2v3h-2zM13 4h2v3h-2zM1 7h14v2h-14zM1 9h2v3h-2zM5 9h2v3h-2zM9 9h2v3h-2zM13 9h2v3h-2zM2 12h2v1h-2zM6 12h4v1h-4zM12 12h2v1h-2zM2 13h12v1h-12zM4 14h8v1h-8z" />
		</svg>
	)
}

export type PlatformIconKey
	= | 'android'
		| 'ios'
		| 'mobile-jp'
		| 'pc'
		| 'ps4'
		| 'steam'
		| 'switch2'
		| 'switch'
		| 'web'
		| 'xbox'

export interface PlatformIconProps extends PixelIconProps {
	platform: PlatformIconKey
	tone?: 'brand' | 'current'
}

export const PLATFORM_BRAND_COLORS: Record<PlatformIconKey, string> = {
	'android': '#34A853',
	'ios': '#3A3532',
	'mobile-jp': '#C26D1F',
	'pc': '#4B5D73',
	'ps4': '#0055C4',
	'steam': '#1F3A52',
	'switch': '#E60012',
	'switch2': '#E60012',
	'web': '#0284C7',
	'xbox': '#107C10',
}

const PLATFORM_BRAND_COLOR_VARS: Record<PlatformIconKey, string> = {
	'android': 'var(--kairo-platform-android, #34A853)',
	'ios': 'var(--kairo-platform-ios, #3A3532)',
	'mobile-jp': 'var(--kairo-platform-mobile-jp, #C26D1F)',
	'pc': 'var(--kairo-platform-pc, #4B5D73)',
	'ps4': 'var(--kairo-platform-ps4, #0055C4)',
	'steam': 'var(--kairo-platform-steam, #1F3A52)',
	'switch': 'var(--kairo-platform-switch, #E60012)',
	'switch2': 'var(--kairo-platform-switch2, #E60012)',
	'web': 'var(--kairo-platform-web, #0284C7)',
	'xbox': 'var(--kairo-platform-xbox, #107C10)',
}

const PLATFORM_ICON_MAP = {
	'android': PixelAndroidIcon,
	'ios': PixelIosIcon,
	'mobile-jp': PixelMobileJpIcon,
	'pc': PixelPcIcon,
	'ps4': PixelPsIcon,
	'steam': PixelSteamIcon,
	'switch': PixelSwitchIcon,
	'switch2': PixelSwitch2Icon,
	'web': PixelWebIcon,
	'xbox': PixelXboxIcon,
} as const

export function PlatformIcon({ platform, style, tone = 'brand', ...props }: PlatformIconProps) {
	const Icon = PLATFORM_ICON_MAP[platform]
	const resolvedStyle = tone === 'brand'
		? { color: PLATFORM_BRAND_COLOR_VARS[platform], ...style }
		: style
	return <Icon style={resolvedStyle} {...props} />
}

/* -------------------------------------------------------------------------- */
/* Footer motifs (9x9 integer grid). Decorative silhouettes, not UI controls. */
/* One grid is the source for both the icon and the tiled footer pattern.     */
/* -------------------------------------------------------------------------- */

const FOOTER_CELL = 9
const FOOTER_VIEW_BOX = `0 0 ${FOOTER_CELL} ${FOOTER_CELL}`

/** Filled cells of a 9×9 motif, one string per row, `#` filled and `.` empty. */
const FOOTER_GRIDS = {
	Book: [
		'##.....##',
		'###...###',
		'####.####',
		'#..#.#..#',
		'####.####',
		'#..#.#..#',
		'####.####',
		'#########',
		'....#....',
	],
	Coin: [
		'..#####..',
		'.#######.',
		'###...###',
		'##.######',
		'##.##..##',
		'##.###.##',
		'###...###',
		'.#######.',
		'..#####..',
	],
	Crown: [
		'.........',
		'#...#...#',
		'##..#..##',
		'###.#.###',
		'#########',
		'#########',
		'##.#.#.##',
		'#########',
		'#########',
	],
	Gem: [
		'.........',
		'..#####..',
		'.#######.',
		'##.######',
		'#########',
		'.#######.',
		'..#####..',
		'...###...',
		'....#....',
	],
	Glass: [
		'.#####...',
		'#######..',
		'##.####..',
		'#.#####..',
		'#######..',
		'#######..',
		'.#######.',
		'......###',
		'.......##',
	],
	Heart: [
		'.##...##.',
		'####.####',
		'##.######',
		'#########',
		'#########',
		'.#######.',
		'..#####..',
		'...###...',
		'....#....',
	],
	House: [
		'....#....',
		'...###...',
		'..#####..',
		'.#######.',
		'#########',
		'.#######.',
		'.#.##..#.',
		'.####..#.',
		'.####..#.',
	],
	Note: [
		'...######',
		'...######',
		'...#....#',
		'...#....#',
		'...#....#',
		'.###..###',
		'####.####',
		'####.####',
		'.##...##.',
	],
	Pad: [
		'.........',
		'.#######.',
		'##.######',
		'#...##.##',
		'##.##.#.#',
		'######.##',
		'#########',
		'###...###',
		'##.....##',
	],
	Star: [
		'....#....',
		'...###...',
		'...###...',
		'#########',
		'.#######.',
		'..#####..',
		'..#####..',
		'.###.###.',
		'.##...##.',
	],
	Tree: [
		'....#....',
		'...###...',
		'..#####..',
		'.#######.',
		'...###...',
		'..#####..',
		'.#######.',
		'#########',
		'....#....',
	],
	Trophy: [
		'#########',
		'#.#####.#',
		'#.#####.#',
		'.#######.',
		'..#####..',
		'...###...',
		'....#....',
		'...###...',
		'..#####..',
	],
} as const satisfies Record<string, readonly string[]>

export type FooterMotifName = keyof typeof FOOTER_GRIDS

function footerPath(name: FooterMotifName) {
	const parts: string[] = []
	FOOTER_GRIDS[name].forEach((row, y) => {
		let x = 0
		while (x < FOOTER_CELL) {
			if (row[x] === '#') {
				const start = x
				while (row[x] === '#')
					x += 1
				parts.push(`M${start} ${y}h${x - start}v1H${start}z`)
			}
			else {
				x += 1
			}
		}
	})
	return parts.join('')
}

function footerProps(props: PixelIconProps): SVGProps<SVGSVGElement> {
	return {
		'aria-hidden': true,
		'fill': 'currentColor',
		'shapeRendering': 'crispEdges',
		'viewBox': FOOTER_VIEW_BOX,
		...props,
	}
}

function footerMotifIcon(name: FooterMotifName) {
	return function FooterMotif(props: PixelIconProps) {
		return (
			<svg {...footerProps(props)}>
				<path d={footerPath(name)} />
			</svg>
		)
	}
}

export const PixelFooterBookIcon = footerMotifIcon('Book')
export const PixelFooterStarIcon = footerMotifIcon('Star')
export const PixelFooterHeartIcon = footerMotifIcon('Heart')
export const PixelFooterCoinIcon = footerMotifIcon('Coin')
export const PixelFooterHouseIcon = footerMotifIcon('House')
export const PixelFooterTreeIcon = footerMotifIcon('Tree')
export const PixelFooterPadIcon = footerMotifIcon('Pad')
export const PixelFooterCrownIcon = footerMotifIcon('Crown')
export const PixelFooterTrophyIcon = footerMotifIcon('Trophy')
export const PixelFooterGlassIcon = footerMotifIcon('Glass')
export const PixelFooterGemIcon = footerMotifIcon('Gem')
export const PixelFooterNoteIcon = footerMotifIcon('Note')

export const FOOTER_MOTIFS = [
	{ Icon: PixelFooterBookIcon, name: 'Book' },
	{ Icon: PixelFooterStarIcon, name: 'Star' },
	{ Icon: PixelFooterHeartIcon, name: 'Heart' },
	{ Icon: PixelFooterCoinIcon, name: 'Coin' },
	{ Icon: PixelFooterHouseIcon, name: 'House' },
	{ Icon: PixelFooterTreeIcon, name: 'Tree' },
	{ Icon: PixelFooterPadIcon, name: 'Pad' },
	{ Icon: PixelFooterCrownIcon, name: 'Crown' },
	{ Icon: PixelFooterTrophyIcon, name: 'Trophy' },
	{ Icon: PixelFooterGlassIcon, name: 'Glass' },
	{ Icon: PixelFooterGemIcon, name: 'Gem' },
	{ Icon: PixelFooterNoteIcon, name: 'Note' },
] as const satisfies readonly { Icon: (props: PixelIconProps) => ReactElement, name: FooterMotifName }[]

const FOOTER_PATTERN_SIZE = 160

/**
 * Sixteen placements on a 160×160 tile: the twelve motifs, with book, star,
 * heart and coin repeated. Odd columns drop half a step so the tile repeats
 * without a seam, and the repeats sit as far apart as the tile allows.
 * `x` and `y` are the motif's top-left corner and may fall outside the tile;
 * the pattern wraps those pixels back in.
 */
export const FOOTER_PATTERN_PLACEMENTS = [
	{ name: 'Trophy', x: 16, y: 16 },
	{ name: 'Coin', x: 56, y: 36 },
	{ name: 'Star', x: 96, y: 16 },
	{ name: 'Heart', x: 136, y: 36 },
	{ name: 'Note', x: 16, y: 56 },
	{ name: 'Book', x: 56, y: 76 },
	{ name: 'House', x: 96, y: 56 },
	{ name: 'Pad', x: 136, y: 76 },
	{ name: 'Tree', x: 16, y: 96 },
	{ name: 'Glass', x: 56, y: 116 },
	{ name: 'Crown', x: 96, y: 96 },
	{ name: 'Coin', x: 136, y: 116 },
	{ name: 'Star', x: 16, y: 136 },
	{ name: 'Heart', x: 56, y: -4 },
	{ name: 'Gem', x: 96, y: 136 },
	{ name: 'Book', x: 136, y: -4 },
] as const satisfies readonly { name: FooterMotifName, x: number, y: number }[]

/** One-color SVG tile used as a CSS mask. The host tints it with the mask background. */
export function footerPatternSvg() {
	const filled = new Set<string>()
	for (const { name, x, y } of FOOTER_PATTERN_PLACEMENTS) {
		FOOTER_GRIDS[name].forEach((row, rowIndex) => {
			for (let column = 0; column < FOOTER_CELL; column += 1) {
				if (row[column] !== '#')
					continue
				const px = (x + column + FOOTER_PATTERN_SIZE) % FOOTER_PATTERN_SIZE
				const py = (y + rowIndex + FOOTER_PATTERN_SIZE) % FOOTER_PATTERN_SIZE
				filled.add(`${px},${py}`)
			}
		})
	}

	const parts: string[] = []
	for (let py = 0; py < FOOTER_PATTERN_SIZE; py += 1) {
		let px = 0
		while (px < FOOTER_PATTERN_SIZE) {
			if (filled.has(`${px},${py}`)) {
				const start = px
				while (filled.has(`${px},${py}`))
					px += 1
				parts.push(`M${start} ${py}h${px - start}v1h-${px - start}z`)
			}
			else {
				px += 1
			}
		}
	}

	return [
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FOOTER_PATTERN_SIZE} ${FOOTER_PATTERN_SIZE}" shape-rendering="crispEdges">`,
		'\t<path',
		`\t\td="${parts.join('')}"`,
		'\t/>',
		'</svg>',
		'',
	].join('\n')
}

/* -------------------------------------------------------------------------- */
/* Brand Logo (16x16 pink open book, crispEdges)                              */
/* -------------------------------------------------------------------------- */

export const KAIRO_BOOK_LOGO_PATHS = [
	{ d: 'M0 4h2V2h1V1h3v1h1v1h2V2h1V1h3v1h1v2h2v10h-6v1H6v-1H0z', fill: '#652943' },
	{ d: 'M1 5h14v8h-5v1H6v-1H1z', fill: '#FF83AD' },
	{ d: 'M2 5h12v7h-4v1H6v-1H2z', fill: '#C93E76' },
	{ d: 'M3 2h3v1h1v1h2V3h1V2h3v8h-3v1H9v1H7v-1H6v-1H3z', fill: '#FFF3DF' },
	{ d: 'M3 9h3v1H3zm7 0h3v1h-3zM6 3h1v8H6zm3 0h1v8H9z', fill: '#FFB9CB' },
	{ d: 'M7 4h1v8H7zM4 5h2v1H4zm0 2h2v1H4zm6 0h2v1h-2z', fill: '#E77D9D' },
	{ d: 'M10 2h2v4h-1V5h-1z', fill: '#F43F7F' },
] as const

/** Standalone 16×16 SVG markup for the Kairopedia open-book brand mark. */
export function bookLogoSvg(): string {
	return [
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">',
		...KAIRO_BOOK_LOGO_PATHS.map(layer => `\t<path d="${layer.d}" fill="${layer.fill}" />`),
		'</svg>',
		'',
	].join('\n')
}

export function PixelBookLogoIcon(props: PixelIconProps) {
	return (
		<svg
			aria-hidden="true"
			shapeRendering="crispEdges"
			viewBox="0 0 16 16"
			{...props}
		>
			{KAIRO_BOOK_LOGO_PATHS.map(layer => (
				<path d={layer.d} fill={layer.fill} key={layer.fill} />
			))}
		</svg>
	)
}
