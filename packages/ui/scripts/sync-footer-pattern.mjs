import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

import { createJiti } from 'jiti'

const jiti = createJiti(import.meta.url, { jsx: true })
const { footerPatternSvg } = await jiti.import('../src/icons.tsx')

const outPath = path.resolve(process.cwd(), process.argv[2] || 'public/pixel/footer-pattern.svg')

mkdirSync(path.dirname(outPath), { recursive: true })
writeFileSync(outPath, footerPatternSvg())
