let syncInterval: NodeJS.Timeout | null = null
let isRunning = false

async function runSync() {
  if (isRunning) {
    console.warn('[Scheduler] Sync already in progress, skipping...')
    return
  }

  isRunning = true
  const timestamp = new Date().toISOString()
  console.warn(`[Scheduler] Starting scheduled sync at ${timestamp}`)

  try {
    const { syncFolder } = await import('./sync-service')
    const { getAllProfiles } = await import('@/db')
    const profiles = getAllProfiles()

    let totalArticles = 0
    for (const profile of profiles) {
      const result = await syncFolder(profile.key)
      totalArticles += result.totalArticles

      if (profile.aiEnabled && result.newArticles.length > 0) {
        console.warn(`[Scheduler] Starting auto-analysis for ${result.newArticles.length} new articles (profile: ${profile.key})...`)
        const { analyzeArticle } = await import('./ai-analyzer')
        for (const article of result.newArticles) {
          const analysisResult = await analyzeArticle(article, { systemPrompt: profile.aiSystemPrompt ?? null })
          if (analysisResult) {
            console.warn(`[Scheduler] Auto-analyzed: ${article.title.substring(0, 50)}...`)
          }
        }
      }
    }
    console.warn(`[Scheduler] Sync completed: ${totalArticles} articles processed`)
  }
  catch (error) {
    console.error('[Scheduler] Sync failed:', error)
  }
  finally {
    isRunning = false
  }
}

export async function startScheduler() {
  if (syncInterval) {
    console.warn('[Scheduler] Already running')
    return
  }

  const { getMinFetchInterval } = await import('@/db')
  const intervalMinutes = getMinFetchInterval()
  const intervalMs = intervalMinutes * 60 * 1000

  console.warn(`[Scheduler] Starting with ${intervalMinutes} minute interval`)

  // Run initial sync
  runSync()

  // Set up recurring sync
  syncInterval = setInterval(runSync, intervalMs)
}

export function stopScheduler() {
  if (syncInterval) {
    clearInterval(syncInterval)
    syncInterval = null
    console.warn('[Scheduler] Stopped')
  }
}

export async function restartScheduler() {
  stopScheduler()
  await startScheduler()
}
