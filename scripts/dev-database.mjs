import { spawn } from 'node:child_process'
import { access, readFile } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { config as loadEnv } from 'dotenv'

const root = fileURLToPath(new URL('../', import.meta.url))
loadEnv({ path: path.join(root, '.env') })

const startupTimeoutMs = 45_000
const retryIntervalMs = 30_000
const unavailableLogIntervalMs = 60_000
let checkInProgress = false
let databaseChild
let databaseChildExited = true
let lastStartAttemptAt = 0
let lastUnavailableLogAt = 0
let wasUnavailable = false

function getDatabaseEndpoint() {
  const databaseUrl = process.env.DATABASE_URL?.trim()
    ? new URL(process.env.DATABASE_URL.trim())
    : undefined
  const host = process.env.DB_HOST?.trim() || databaseUrl?.hostname || '127.0.0.1'
  const port = Number(process.env.DB_PORT || databaseUrl?.port || 3306)
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('DB_PORT o el puerto de DATABASE_URL no es válido.')
  }
  return { host, port }
}

function isLoopbackHost(host) {
  if (host === 'localhost' || host === '::1' || host === '[::1]') return true
  if (net.isIP(host) !== 4) return false
  return host.startsWith('127.')
}

function canConnect(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    let settled = false
    const finish = (connected) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(connected)
    }
    socket.setTimeout(750, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

function xamppRoots() {
  const systemDrive = process.env.SystemDrive || 'C:'
  return [...new Set([
    process.env.XAMPP_HOME?.trim(),
    path.join(systemDrive, 'xampp'),
    'C:\\xampp'
  ].filter(Boolean))]
}

async function findXampp() {
  for (const xamppRoot of xamppRoots()) {
    const mysqld = path.join(xamppRoot, 'mysql', 'bin', 'mysqld.exe')
    const defaultsFile = path.join(xamppRoot, 'mysql', 'bin', 'my.ini')
    try {
      await Promise.all([access(mysqld), access(defaultsFile)])
      return { xamppRoot, mysqld, defaultsFile }
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
  }
  return undefined
}

function getConfiguredMysqlPort(contents) {
  let section = ''
  for (const line of contents.split(/\r?\n/)) {
    const sectionMatch = line.match(/^\s*\[([^\]]+)\]\s*$/)
    if (sectionMatch) {
      section = sectionMatch[1].toLowerCase()
      continue
    }
    if (section !== 'mysqld' || /^\s*[#;]/.test(line)) continue
    const portMatch = line.match(/^\s*port\s*=\s*(\d+)\s*$/i)
    if (portMatch) return Number(portMatch[1])
  }
  return 3306
}

async function waitForMysql(child, host, port) {
  const deadline = Date.now() + startupTimeoutMs
  let exitInfo
  let startupError
  child.once('exit', (code, signal) => {
    databaseChildExited = true
    exitInfo = { code, signal }
  })
  child.once('error', (error) => {
    databaseChildExited = true
    startupError = error
  })

  while (Date.now() < deadline) {
    if (await canConnect(host, port)) return true
    if (startupError) throw startupError
    if (exitInfo) {
      throw new Error(`mysqld finalizó antes de abrir el puerto (${exitInfo.signal ?? `código ${exitInfo.code}`} ).`)
    }
    await sleep(500)
  }
  return false
}

export async function ensureLocalDatabase() {
  if (checkInProgress) return
  checkInProgress = true
  try {
    const { host, port } = getDatabaseEndpoint()
    if (await canConnect(host, port)) {
      if (wasUnavailable) console.info(`[dev:database] Conexión restablecida en ${host}:${port}.`)
      wasUnavailable = false
      return
    }

    wasUnavailable = true
    if (Date.now() - lastUnavailableLogAt >= unavailableLogIntervalMs) {
      console.warn(`[dev:database] No hay una base de datos escuchando en ${host}:${port}.`)
      lastUnavailableLogAt = Date.now()
    }
    if (!isLoopbackHost(host)) {
      console.warn('[dev:database] No se iniciará XAMPP para una base de datos remota.')
      return
    }
    if (databaseChild && !databaseChildExited) return
    if (Date.now() - lastStartAttemptAt < retryIntervalMs) return

    const xampp = await findXampp()
    if (!xampp) {
      console.error('[dev:database] No encontré XAMPP. Definí XAMPP_HOME o iniciá MySQL manualmente.')
      lastStartAttemptAt = Date.now()
      return
    }
    const iniContents = await readFile(xampp.defaultsFile, 'utf8')
    const xamppPort = getConfiguredMysqlPort(iniContents)
    if (xamppPort !== port) {
      console.error(`[dev:database] XAMPP está configurado en el puerto ${xamppPort}, pero la app espera ${port}. Ajustá DB_PORT o el puerto de XAMPP.`)
      lastStartAttemptAt = Date.now()
      return
    }

    lastStartAttemptAt = Date.now()
    console.info(`[dev:database] Iniciando MariaDB de XAMPP desde ${xampp.xamppRoot}.`)
    databaseChild = spawn(xampp.mysqld, [`--defaults-file=${xampp.defaultsFile}`, '--standalone'], {
      cwd: xampp.xamppRoot,
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    })
    databaseChildExited = false
    databaseChild.unref()

    try {
      const ready = await waitForMysql(databaseChild, host, port)
      if (ready) {
        console.info(`[dev:database] MariaDB está lista en ${host}:${port}; seguirá activa al cerrar la app.`)
      } else {
        console.error(`[dev:database] MariaDB no abrió el puerto en ${startupTimeoutMs / 1000} segundos. Revisá ${path.join(xampp.xamppRoot, 'mysql', 'data', 'mysql_error.log')}.`)
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      console.error(`[dev:database] No se pudo iniciar MariaDB: ${detail}`)
    }
  } finally {
    checkInProgress = false
  }
}
