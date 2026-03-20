import fs from 'node:fs'
import process from 'node:process'
import yaml from 'js-yaml'
import { createFeed, createFeedGroup } from '../src/db'

interface FeedsConfig {
  fileSort?: number
  feeds: { name: string, url: string, sort?: number }[]
}

// Seed feed groups and feeds
const feedsBase = `${process.cwd()}/config/feeds`
const folders = ['f', 'k']

for (const folder of folders) {
  const feedsDir = `${feedsBase}/${folder}`
  if (!fs.existsSync(feedsDir))
    continue

  const files = fs.readdirSync(feedsDir).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'))

  for (const file of files) {
    const filePath = `${feedsDir}/${file}`
    const config = yaml.load(fs.readFileSync(filePath, 'utf8')) as FeedsConfig
    const groupName = file.replace(/\.(yaml|yml)$/, '')

    const group = createFeedGroup({
      name: groupName,
      profileKey: folder,
      sort: config.fileSort ?? 999,
    })

    console.log(`Created group: ${groupName} (folder=${folder}, id=${group.id})`)

    if (config.feeds) {
      for (const feed of config.feeds) {
        createFeed({
          groupId: group.id,
          name: feed.name,
          url: feed.url,
          sort: feed.sort ?? 999,
        })
        console.log(`  Created feed: ${feed.name}`)
      }
    }
  }
}

console.log('Seed complete!')
