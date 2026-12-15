import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const children = [
  spawn(process.execPath, [path.join(root, 'scripts', 'dev-server.mjs')], {
    cwd: root,
    env: {
      ...process.env,
      APP_URL: 'http://localhost:5173/comedor',
      GOOGLE_CALLBACK_URL: 'http://localhost:5173/comedor/auth/google/callback',
    },
    stdio: 'inherit',
  }),
  spawn(process.execPath, [vite, '--host', '127.0.0.1', '--port', '5187', '--strictPort', '--base', '/comedor/'], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  }),
]
const [api, client] = children

let stopping = false

function stop(signal) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill(signal)
}

process.on('SIGINT', () => stop('SIGINT'))
process.on('SIGTERM', () => stop('SIGTERM'))

api.on('error', (error) => {
  console.error('No se pudo iniciar la API de Comedor.', error)
  process.exitCode = 1
})
api.on('exit', (code, signal) => {
  if (!stopping) {
    console.error(`La API de Comedor finalizó (${signal ?? `código ${code ?? 0}`}); su interfaz sigue disponible.`)
    if (code !== 0) process.exitCode = code ?? 1
  }
})
client.on('error', (error) => {
  console.error('No se pudo iniciar la interfaz de Comedor.', error)
  process.exitCode = 1
  stop('SIGTERM')
})
client.on('exit', (code, signal) => {
  if (!stopping) {
    process.exitCode = code ?? (signal ? 1 : 0)
    stop('SIGTERM')
  }
})
