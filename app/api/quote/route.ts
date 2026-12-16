import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

type RangeKey = '1d' | '5d' | '6mo'

interface Quote {
  symbol: string
  price: number
  prevClose: number
  change: number
  changePct: number
  open: number
  high: number
  low: number
  volume: number
  timestamps: number[]
  opens: number[]
  highs: number[]
  lows: number[]
  closes: number[]
  volumes: number[]
}

const INTERVALS: Record<RangeKey, string> = {
  '1d': '5m',
  '5d': '15m',
  '6mo': '1d',
}

const MOCK_BASE: Record<string, number> = {
  NVDA: 122, GOOGL: 305, SNDK: 210, AAPL: 262, TSLA: 438, MSFT: 512,
  AMZN: 228, META: 655, '^IXIC': 23200, '^GSPC': 6820, '^DJI': 47600,
  '000001.SS': 3400, '399001.SZ': 10800, '399006.SZ': 2200, '^HSI': 26000,
  '600519.SS': 1450, '300750.SZ': 360, '0700.HK': 620, '9988.HK': 160,
}

function seedOf(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mockQuote(symbol: string, range: RangeKey): Quote {
  let seed = seedOf(symbol + range)
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const base = MOCK_BASE[symbol] ?? 80 + (seedOf(symbol) % 320)
  const points = range === '1d' ? 78 : range === '5d' ? 130 : 126
  const stepSec = range === '1d' ? 300 : range === '5d' ? 900 : 86400
  const now = Math.floor(Date.now() / 1000)
  const drift = (rnd() - 0.46) * 0.02
  const timestamps: number[] = []
  const opens: number[] = []
  const highs: number[] = []
  const lows: number[] = []
  const closes: number[] = []
  const volumes: number[] = []
  let price = base * (1 - drift)
  const prevClose = price
  for (let i = 0; i < points; i++) {
    const open = price
    price = Math.max(price * (1 + (rnd() - 0.485) * 0.006 + drift / points), 0.01)
    timestamps.push(now - (points - 1 - i) * stepSec)
    opens.push(open)
    closes.push(price)
    highs.push(Math.max(open, price) * (1 + rnd() * 0.0015))
    lows.push(Math.min(open, price) * (1 - rnd() * 0.0015))
    volumes.push(Math.round(200000 + rnd() * 1800000))
  }
  const change = price - prevClose
  return {
    symbol, price, prevClose, change,
    changePct: prevClose ? (change / prevClose) * 100 : 0,
    open: opens[0] ?? price,
    high: Math.max(...highs), low: Math.min(...lows),
    volume: volumes.reduce((a, b) => a + b, 0),
    timestamps, opens, highs, lows, closes, volumes,
  }
}

interface YahooChart {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number
        chartPreviousClose?: number
        previousClose?: number
        regularMarketOpen?: number
        regularMarketDayHigh?: number
        regularMarketDayLow?: number
        regularMarketVolume?: number
      }
      timestamp?: number[]
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>
          high?: Array<number | null>
          low?: Array<number | null>
          close?: Array<number | null>
          volume?: Array<number | null>
        }>
      }
    }>
  }
}

async function yahooQuote(symbol: string, range: RangeKey): Promise<Quote | null> {
  const url =
    'https://query1.finance.yahoo.com/v8/finance/chart/' +
    encodeURIComponent(symbol) +
    `?range=${range}&interval=${INTERVALS[range]}&includePrePost=false`
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; stock-journal/1.0)' },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) return null
  const data = (await res.json()) as YahooChart
  const result = data.chart?.result?.[0]
  const meta = result?.meta
  const quote = result?.indicators?.quote?.[0]
  const ts = result?.timestamp ?? []
  if (!meta || !quote || ts.length === 0) return null
  const timestamps: number[] = []
  const opens: number[] = []
  const highs: number[] = []
  const lows: number[] = []
  const closes: number[] = []
  const volumes: number[] = []
  for (let i = 0; i < ts.length; i++) {
    const close = quote.close?.[i]
    if (close == null || !Number.isFinite(close)) continue
    timestamps.push(ts[i])
    opens.push(quote.open?.[i] ?? close)
    highs.push(quote.high?.[i] ?? close)
    lows.push(quote.low?.[i] ?? close)
    closes.push(close)
    volumes.push(quote.volume?.[i] ?? 0)
  }
  if (closes.length === 0) return null
  const price = meta.regularMarketPrice ?? closes[closes.length - 1]
  const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? closes[0]
  const change = price - prevClose
  return {
    symbol, price, prevClose, change,
    changePct: prevClose ? (change / prevClose) * 100 : 0,
    open: meta.regularMarketOpen ?? opens[0],
    high: meta.regularMarketDayHigh ?? Math.max(...highs),
    low: meta.regularMarketDayLow ?? Math.min(...lows),
    volume: meta.regularMarketVolume ?? volumes.reduce((a, b) => a + b, 0),
    timestamps, opens, highs, lows, closes, volumes,
  }
}

export async function GET(req: Request): Promise<NextResponse> {
  const params = new URL(req.url).searchParams
  const symbols = (params.get('symbols') ?? 'NVDA')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z0-9.^=-]{1,12}$/.test(s))
    .slice(0, 30)
  const rangeParam = params.get('range') ?? '1d'
  const range: RangeKey = rangeParam === '5d' || rangeParam === '6mo' ? rangeParam : '1d'
  let anyReal = false
  const quotes = await Promise.all(
    symbols.map(async (symbol) => {
      try {
        const q = await yahooQuote(symbol, range)
        if (q) {
          anyReal = true
          return q
        }
      } catch {
        // fall through to mock
      }
      return mockQuote(symbol, range)
    }),
  )
  return NextResponse.json({
    quotes,
    source: anyReal ? 'yahoo' : 'mock',
    updatedAt: new Date().toISOString(),
  })
}
