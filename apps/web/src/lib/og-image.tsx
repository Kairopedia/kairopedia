import type { OgCard } from '@/lib/og'

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

import { KAIRO_BOOK_LOGO_PATHS } from '@kairopedia/ui'
import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'
import sharp from 'sharp'

import town from '@/assets/og-night.svg?raw'
import { OG_SIZE } from '@/lib/og'
import { SITE } from '@/lib/site'

const require = createRequire(import.meta.url)
const fonts = [
	{ data: readFileSync(require.resolve('@fontsource/fusion-pixel-12px-proportional-sc/files/fusion-pixel-12px-proportional-sc-latin-400-normal.woff')), name: 'Fusion Pixel' },
	{ data: readFileSync(require.resolve('@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff')), name: 'Silkscreen' },
]
const center = { alignItems: 'center', display: 'flex', justifyContent: 'center' } as const
const palettes = {
	amber: { color: '#ffe395', dusk: '#783f66', sky: '#191339' },
	emerald: { color: '#a5fbd9', dusk: '#166267', sky: '#0c1d3a' },
	rose: { color: '#ffb8cd', dusk: '#913d73', sky: '#251942' },
	site: { color: '#ffda82', dusk: '#53418c', sky: '#14143d' },
	sky: { color: '#a2e7ff', dusk: '#285795', sky: '#0e193b' },
	violet: { color: '#e0c8ff', dusk: '#643c90', sky: '#19113b' },
}

// Rasterize on the 400 × 210 pixel grid before enlarging. Only the type and icon use the full resolution.
const landscape = sharp(new Resvg(town).render().asPng())
	.resize({ ...OG_SIZE, kernel: 'nearest' })
	.png()
	.toBuffer()
	.then(png => `data:image/png;base64,${png.toString('base64')}`)

// In Fusion Pixel, digits and spaces take half a cell. Keep whole pixels at every size.
function pixelSize(text: string, max: number, width: number) {
	let cells = 0
	for (const char of text) {
		cells += /[\d ,]/.test(char) ? 0.5 : char.charCodeAt(0) < 128 ? 0.65 : 1
	}
	return Math.max(24, Math.min(max, 12 * Math.floor(width / (12 * cells))))
}

export async function renderOgImage({ accent, iconUrl, kind, subtitle, title }: OgCard) {
	const { color, dusk, sky } = palettes[accent ?? 'site']
	// Keep a game's ~subtitle~ together within the centered square crop.
	const lines = title.split(/(?=[~～].+[~～]$)/u)
	const titleSize = Math.min(...lines.map(line => pixelSize(line, lines.length > 1 ? 60 : 96, 600)))
	const combo = kind === 'combos'
	const caption = combo ? subtitle?.replace(' · ', '·') : subtitle
	// The shop sign has a 32 × 32 opening at (184, 103) in the illustration's 3× grid.
	const sign = { height: 96, left: 552, top: 309, width: 96 }
	const icon = iconUrl && await sharp(`public${iconUrl}`).resize(sign.width, sign.height, { fit: 'contain' }).png().toBuffer()
	const svg = await satori(
		<div style={{
			...OG_SIZE,
			...center,
			backgroundImage: `linear-gradient(${sky}, ${dusk} 48%, #f09293 70%)`,
			fontFamily: 'Fusion Pixel',
			lineHeight: 1,
		}}
		>
			<img alt="" src={await landscape} style={OG_SIZE} />
			<div style={{ ...center, flexDirection: 'column', height: 292, position: 'absolute', top: 0, width: 630 }}>
				<div style={{ ...center, color: '#ffda82', fontFamily: 'Silkscreen', fontSize: 40, height: 48, letterSpacing: 2, marginBottom: subtitle ? 12 : 20 }}>
					<svg height="30" style={{ position: 'absolute' }} viewBox="0 0 164 10" width="492">
						{['', 'translate(164 0) scale(-1 1)'].map(transform => (
							<g key={transform} transform={transform}>
								<path d="M0 4h2v2H0zM4 4h14v2H4zM20 4h2V2h2V0h2v2h2v2h2v2h-2v2h-2v2h-2V8h-2V6h-2z" fill="#f8b45a" />
								<path d="M5 4h13v1H5zM23 4h1V3h2v1h1v2h-1v1h-2V6h-1z" fill="#fff1ac" />
							</g>
						))}
					</svg>
					{SITE.name.toUpperCase()}
				</div>
				<div style={{
					...center,
					color: '#fff9df',
					filter: 'drop-shadow(0px 3px 0px #b46148) drop-shadow(0px 4px 0px #15102f)',
					fontSize: titleSize,
					letterSpacing: 3,
					lineHeight: 1.15,
					minHeight: 88,
					paddingLeft: 9,
					textAlign: 'center',
					whiteSpace: 'pre',
				}}
				>
					<span>{kind === 'site' ? title.slice(0, -2) : lines.join('\n')}</span>
					{kind === 'site' && <span style={{ color: '#ffd058' }}>{title.slice(-2)}</span>}
				</div>
				{caption
					? (
							<div style={{ ...center, filter: 'drop-shadow(0px 3px 0px #231743)', height: 64, marginTop: 12 }}>
								{combo && (
									<svg height="30" viewBox="0 0 7 10" width="21">
										<path d="M0 4h2V3h1V2h2V0h2v10H5V8H3V7H2V6H0z" fill={color} />
										<path d="M4 4h2v2H4z" fill={dusk} />
									</svg>
								)}
								<div style={{
									backgroundColor: combo ? color : 'transparent',
									borderRadius: 6,
									color: combo ? '#261940' : color,
									display: 'block',
									fontSize: pixelSize(caption, Math.min(36, titleSize - 12), 504),
									lineHeight: 1.25,
									maxWidth: 504,
									padding: '3px 9px 6px',
									textAlign: 'center',
									textWrap: 'balance',
									wordBreak: 'keep-all',
								}}
								>
									{caption}
								</div>
								{combo && (
									<svg height="30" viewBox="0 0 7 10" width="21">
										<path d="M0 0h2v2h2v1h1v1h2v2H5v1H4v1H2v2H0z" fill={color} />
										<path d="M1 4h2v2H1z" fill={dusk} />
									</svg>
								)}
							</div>
						)
					: (
							<svg height="39" style={{ marginTop: 15 }} viewBox="0 0 89 13" width="267">
								<path d="M0 6h2v1H0zM4 6h24v1H4zM29 6h2V5h1V4h1v1h1v1h2v1h-2v1h-1v1h-1V8h-1V7h-2zM53 6h2V5h1V4h1v1h1v1h2v1h-2v1h-1v1h-1V8h-1V7h-2zM61 6h24v1H61zM87 6h2v1h-2z" fill="#eb9e65" />
								<path d="M44 0h1v3h1v1h1v1h1v1h3v1h-3v1h-1v1h-1v1h-1v3h-1v-3h-1V9h-1V8h-1V7h-3V6h3V5h1V4h1V3h1z" fill="#ffce58" />
								<path d="M44 3h1v2h1v1h2v1h-2v1h-1v2h-1V8h-1V7h-2V6h2V5h1z" fill="#fff7ba" />
							</svg>
						)}
			</div>
			<div style={{ ...center, ...sign, position: 'absolute' }}>
				{icon
					? <img alt="" height={sign.height} src={`data:image/png;base64,${icon.toString('base64')}`} style={{ borderRadius: 12 }} width={sign.width} />
					: (
							<svg height="80" viewBox="0 0 16 16" width="80">
								{KAIRO_BOOK_LOGO_PATHS.map(layer => <path d={layer.d} fill={layer.fill} key={layer.fill} />)}
							</svg>
						)}
			</div>
		</div>,
		{ ...OG_SIZE, fonts },
	)
	return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
}
