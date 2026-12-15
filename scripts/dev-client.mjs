import { spawn } from 'node:child_process'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { config as loadEnv } from 'dotenv'

const root = fileURLToPath(new URL('../', import.meta.url))
loadEnv({ path: path.join(root, '.env') })

const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const port = Number(process.env.PORT || 4000)
const readinessUrl = `http://localhost:${port}/version`
const readinessTimeoutMs = 30_000

async function waitForApi() {
  const deadline = Date.now() + readinessTimeoutMs
  let lastError

  while (Date.now() < deadline) {
    const controller = new AbortController()
    const requestTimeout = setTimeout(() => controller.abort(), 1000)
    try {
      const response = await fetch(readinessUrl, { signal: controller.signal })
      if (response.ok) {
        await response.body?.cancel()
        return
      }
      lastError = new Error(`API readiness endpoint returned HTTP ${response.status}`)
      await response.body?.cancel()
    } catch (error) {
      lastError = error
    } finally {
      clearTimeout(requestTimeout)
    }
    await sleep(250)
  }

  const detail = lastError instanceof Error ? ` ${lastError.message}` : ''
  throw new Error(`API did not become ready within ${readinessTimeoutMs} ms.${detail}`)
}

async function startClient() {
  await waitForApi()
  console.info(`[dev:client] API ready at ${readinessUrl}`)

  const client = spawn(process.execPath, [vite, ...process.argv.slice(2)], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  })

  process.on('SIGINT', () => client.kill('SIGINT'))
  process.on('SIGTERM', () => client.kill('SIGTERM'))
  client.on('error', (error) => {
    console.error('No se pudo iniciar la interfaz de Comedor.', error)
    process.exitCode = 1
  })
  client.on('exit', (code, signal) => {
    process.exitCode = code ?? (signal ? 1 : 0)
  })
}

startClient().catch((error) => {
  console.error('No se pudo verificar que la API de Comedor esté disponible.', error)
  process.exitCode = 1
})
