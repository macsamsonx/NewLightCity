import 'dotenv/config'
import mysql from 'mysql2/promise'
import { resolveDatabaseUrl } from './index'

async function initDatabase() {
  const rawUrl = resolveDatabaseUrl()
  const parsed = new URL(rawUrl)
  const dbName = parsed.pathname.replace(/^\//, '')

  if (!dbName || !/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid database name in DATABASE_URL: "${dbName}"`)
  }

  const connection = await mysql.createConnection({
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    connectTimeout: 5000,
  })

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    )
    console.log(`[OK] Database \`${dbName}\` is ready.`)
  } finally {
    await connection.end()
  }
}

initDatabase().catch((err) => {
  console.error('Database initialization failed:', err.message || err)
  process.exit(1)
})
