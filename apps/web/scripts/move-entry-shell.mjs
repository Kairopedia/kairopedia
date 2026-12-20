// Entry pages are rendered on demand by the edge Worker in worker/index.ts, not deployed as static files.
// Move their shell, parts and data from the static site into the Worker's build.
import { renameSync, rmSync } from 'node:fs'

rmSync('worker/generated', { force: true, recursive: true })
renameSync('dist/games/entry-shell', 'worker/generated')
