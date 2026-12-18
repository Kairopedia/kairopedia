import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createJiti } from 'jiti'

const jiti = createJiti(import.meta.url, { jsx: true })
const { footerPatternSvg } = await jiti.import('@kairopedia/ui/icons')

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outPath = path.join(webDir, 'public/pixel/footer-pattern.svg')

mkdirSync(path.dirname(outPath), { recursive: true })
writeFileSync(outPath, footerPatternSvg())
