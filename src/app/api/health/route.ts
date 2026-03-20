import { NextResponse } from 'next/server'
import { healthCheck } from '@/db'

export async function GET() {
  const status = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: 'ok',
  }

  try {
    const result = healthCheck()
    if (result?.ping !== 1) {
      status.database = 'error'
      status.status = 'degraded'
    }
  }
  catch {
    status.database = 'error'
    status.status = 'error'
  }

  const httpStatus = status.status === 'ok' ? 200 : 503
  return NextResponse.json(status, { status: httpStatus })
}
