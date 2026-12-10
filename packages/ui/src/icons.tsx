import type { SVGProps } from 'react'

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
			<path d="M5 2h4v2H5zM3 4h2v2H3zM9 4h2v2H9zM2 6h2v3H2zM10 6h2v3h-2zM3 9h2v2H3zM5 10h4v2H5zM9 9h2v2H9zM11 11h2v2h-2zM12 12h2v2h-2z" />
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
			<path d="M7 2h2v2H7zM6 4h2v2H6zM8 4h2v2H8zM5 6h2v2H5zM9 6h2v2H9zM4 8h2v2H4zM10 8h2v2h-2zM3 10h2v2H3zM11 10h2v2h-2zM2 12h12v2H2zM7 6h2v3H7zM7 10h2v1H7z" />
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
			<path d="M2 2h8v2H2zM2 4h2v6H2zM4 10h2v2H4zM6 5h8v2H6zM6 7h2v7H6zM12 7h2v7h-2zM6 12h8v2H6z" />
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

export function PixelDotsHorizontalIcon(props: PixelIconProps) {
	return (
		<svg {...baseProps(props)}>
			<rect height="2" width="2" x="3" y="7" />
			<rect height="2" width="2" x="7" y="7" />
			<rect height="2" width="2" x="11" y="7" />
		</svg>
	)
}
