import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const ASSETS = [
  {
    url: 'https://newlightcity.org/newlightlogo-removebg-preview-mv0WoQ3bVeSooXKO.avif?v=20260729b',
    dest: 'public/images/logo.avif',
  },
  {
    url: 'https://newlightcity.org/new-light-city-getting-knowledge.jpg?v=20260729b',
    dest: 'public/images/hero-bg.jpg',
  },
  {
    url: 'https://newlightcity.org/2-AMq1PqQKykugpwOr.avif?v=20260729b',
    dest: 'public/images/worship-pastor-gideon.avif',
  },
  {
    url: 'https://newlightcity.org/School-of-leaders.jpeg?v=20260729b',
    dest: 'public/images/school-of-leaders.jpeg',
  },
  {
    url: 'https://newlightcity.org/youth-ministry.jpg?v=20260729b',
    dest: 'public/images/cell-groups.jpg',
  },
  {
    url: 'https://newlightcity.org/98-dJoZqoQyO8H8zOgY.jpg?v=20260729b',
    dest: 'public/images/kids-ministry.jpg',
  },
  {
    url: 'https://newlightcity.org/Outreach.jpg?v=20260729b',
    dest: 'public/images/outreach.jpg',
  },
  {
    url: 'https://newlightcity.org/91-Yg2jx26n6NHvV0jE.avif?v=20260729b',
    dest: 'public/images/sermon-sunday.avif',
  },
  {
    url: 'https://newlightcity.org/84-AE0Pz0Q6OBULJlaO.avif?v=20260729b',
    dest: 'public/images/community-leaders.avif',
  },
  {
    url: 'https://newlightcity.org/17-A3Q2WQ63LOI5b9xP.avif?v=20260729b',
    dest: 'public/images/pastor-charmaine.avif',
  },
  {
    url: 'https://newlightcity.org/favicon.ico',
    dest: 'public/favicon.ico',
  },
  {
    url: 'https://newlightcity.org/favicon.png',
    dest: 'public/favicon.png',
  },
  {
    url: 'https://newlightcity.org/apple-touch-icon.png',
    dest: 'public/apple-touch-icon.png',
  },
]

async function main() {
  let downloaded = 0
  for (const asset of ASSETS) {
    const res = await fetch(asset.url, {
      headers: {
        'User-Agent': 'NewLightCityRebuildAssetFetcher/1.0',
      },
    })
    if (!res.ok) {
      throw new Error(`Failed to download ${asset.url}: HTTP ${res.status}`)
    }
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length === 0) {
      throw new Error(`Empty response for ${asset.url}`)
    }
    const fullPath = resolve(process.cwd(), asset.dest)
    await mkdir(dirname(fullPath), { recursive: true })
    await writeFile(fullPath, buf)
    downloaded++
    console.log(`[OK] ${asset.dest} (${buf.length.toLocaleString()} bytes)`)
  }
  console.log(`\nDownloaded ${downloaded}/${ASSETS.length} verified assets successfully.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
