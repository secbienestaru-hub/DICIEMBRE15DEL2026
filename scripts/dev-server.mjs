import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureLocalDatabase } from './dev-database.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const tsx = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs')

await ensureLocalDatabase()
const databaseMonitor = setInterval(() => void ensureLocalDatabase(), 10_000)
const server = spawn(process.execPath, [tsx, 'watch', 'server/index.ts'], {
  cwd: root,
  env: process.env,
  stdio: 'inherit'
})

let stopping = false
function stop(signal) {
  if (stopping) return
  stopping = true
  clearInterval(databaseMonitor)
  server.kill(signal)
}

process.on('SIGINT', () => stop('SIGINT'))
process.on('SIGTERM', () => stop('SIGTERM'))
server.on('error', (error) => {
  console.error('No se pudo iniciar la API de Comedor.', error)
  process.exitCode = 1
})
server.on('exit', (code, signal) => {
  clearInterval(databaseMonitor)
  process.exitCode = code ?? (signal ? 1 : 0)
})
