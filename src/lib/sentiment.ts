export type Sentiment = 'up' | 'down' | 'neutral' | null

/**
 * Parse sentiment from AI analysis text.
 * Matches patterns like "market: up" or "market：up" (both colons)
 */
export function parseSentiment(analysis: string): Sentiment {
  if (/market[:：]\s*up/i.test(analysis))
    return 'up'
  if (/market[:：]\s*down/i.test(analysis))
    return 'down'
  if (/market[:：]\s*neutral/i.test(analysis))
    return 'neutral'
  return null
}
