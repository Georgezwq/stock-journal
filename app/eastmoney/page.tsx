'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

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

interface QuoteResponse {
  quotes: Quote[]
  source: 'yahoo' | 'mock'
  updatedAt: string
}

type RangeKey = '1d' | '5d' | '6mo'

const NAMES: Record<string, string> = {
  NVDA: '英伟达', GOOGL: '谷歌', SNDK: '闪迪', AAPL: '苹果', TSLA: '特斯拉',
  MSFT: '微软', AMZN: '亚马逊', META: 'Meta', AMD: 'AMD', AVGO: '博通',
  MU: '美光', WDC: '西部数据', STX: '希捷', ORCL: '甲骨文', NFLX: '奈飞',
  '^IXIC': '纳斯达克', '^GSPC': '标普500', '^DJI': '道琼斯',
  '000001.SS': '上证指数', '399001.SZ': '深证成指', '399006.SZ': '创业板指',
  '^HSI': '恒生指数',
  '600519.SS': '贵州茅台', '300750.SZ': '宁德时代', '000001.SZ': '平安银行',
  '601318.SS': '中国平安', '002594.SZ': '比亚迪', '600036.SS': '招商银行',
  '0700.HK': '腾讯控股', '9988.HK': '阿里巴巴', '3690.HK': '美团',
  '1810.HK': '小米集团', '9618.HK': '京东集团', '0005.HK': '汇丰控股',
}

const INDICES = ['000001.SS', '399001.SZ', '399006.SZ', '^HSI', '^IXIC', '^GSPC', '^DJI']
const DEFAULT_WATCH = [
  'NVDA', 'GOOGL', 'SNDK', 'AAPL', 'TSLA', 'MSFT', 'AMZN', 'META',
  '600519.SS', '300750.SZ', '0700.HK', '9988.HK',
]
const STORAGE_KEY = 'eastmoney-watchlist-v2'

const UP = '#f6465d'
const DOWN = '#2ebd85'
const FLAT = '#9aa4b2'

function colorOf(change: number): string {
  return change > 0 ? UP : change < 0 ? DOWN : FLAT
}

function fmt(n: number, digits = 2): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function fmtVol(n: number): string {
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}亿`
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万`
  return String(Math.round(n))
}

function signed(n: number, digits = 2): string {
  return `${n > 0 ? '+' : ''}${fmt(n, digits)}`
}

export default function EastMoneyPage() {
  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_WATCH)
  const [quotes, setQuotes] = useState<Record<string, Quote>>({})
  const [source, setSource] = useState<'yahoo' | 'mock' | ''>('')
  const [updatedAt, setUpdatedAt] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string>('NVDA')
  const [range, setRange] = useState<RangeKey>('1d')
  const [detail, setDetail] = useState<Quote | null>(null)
  const [newSymbol, setNewSymbol] = useState('')
  const [editing, setEditing] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem('eastmoney-watchlist-v1')
      if (saved) {
        const list = JSON.parse(saved) as string[]
        if (Array.isArray(list) && list.length > 0) {
          const merged = [...list, ...DEFAULT_WATCH.filter((x) => !list.includes(x))]
          setWatchlist(merged)
          setSelected(list[0])
        }
      }
    } catch {
      // keep defaults
    }
  }, [])

  const saveWatchlist = useCallback((list: string[]) => {
    setWatchlist(list)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
    } catch {
      // ignore
    }
  }, [])

  const loadList = useCallback(async () => {
    try {
      const symbols = [...INDICES, ...watchlist].join(',')
      const res = await fetch(`/api/quote?symbols=${encodeURIComponent(symbols)}&range=1d`)
      const data = (await res.json()) as QuoteResponse
      const map: Record<string, Quote> = {}
      for (const q of data.quotes) map[q.symbol] = q
      setQuotes(map)
      setSource(data.source)
      setUpdatedAt(data.updatedAt)
    } catch {
      setSource('mock')
    } finally {
      setLoading(false)
    }
  }, [watchlist])

  useEffect(() => {
    void loadList()
    const timer = window.setInterval(() => void loadList(), 60000)
    return () => window.clearInterval(timer)
  }, [loadList])

  useEffect(() => {
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const res = await fetch(
          `/api/quote?symbols=${encodeURIComponent(selected)}&range=${range}`,
        )
        const data = (await res.json()) as QuoteResponse
        if (!cancelled && data.quotes[0]) setDetail(data.quotes[0])
      } catch {
        if (!cancelled) setDetail(quotes[selected] ?? null)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, range])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !detail || detail.closes.length === 0) return
    const parent = canvas.parentElement
    const width = parent ? parent.clientWidth : 360
    const height = 260
    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)
    ctx.fillStyle = '#10141d'
    ctx.fillRect(0, 0, width, height)

    const padL = 6
    const padR = 52
    const padT = 14
    const chartH = 196
    const volH = 34
    const chartW = width - padL - padR
    const { opens, highs, lows, closes, volumes, prevClose } = detail
    let max = Math.max(...highs, prevClose)
    let min = Math.min(...lows, prevClose)
    if (max === min) {
      max += 1
      min -= 1
    }
    const span = max - min
    max += span * 0.06
    min -= span * 0.06
    const y = (v: number): number => padT + ((max - v) / (max - min)) * chartH
    const x = (i: number): number =>
      padL + (closes.length === 1 ? chartW / 2 : (i / (closes.length - 1)) * chartW)

    ctx.strokeStyle = 'rgba(255,255,255,0.08)'
    ctx.lineWidth = 1
    ctx.font = '10px sans-serif'
    for (let i = 0; i <= 4; i++) {
      const v = min + ((max - min) * i) / 4
      const yy = y(v)
      ctx.beginPath()
      ctx.moveTo(padL, yy)
      ctx.lineTo(padL + chartW, yy)
      ctx.stroke()
      ctx.fillStyle = '#8b94a7'
      ctx.fillText(fmt(v), padL + chartW + 6, yy + 3)
    }

    // prev close dashed line
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(padL, y(prevClose))
    ctx.lineTo(padL + chartW, y(prevClose))
    ctx.stroke()
    ctx.setLineDash([])

    const up = detail.change >= 0
    if (range === '6mo') {
      const bw = Math.max(1, (chartW / closes.length) * 0.65)
      for (let i = 0; i < closes.length; i++) {
        const c = closes[i] >= opens[i] ? UP : DOWN
        ctx.strokeStyle = c
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.moveTo(x(i), y(highs[i]))
        ctx.lineTo(x(i), y(lows[i]))
        ctx.stroke()
        const top = y(Math.max(opens[i], closes[i]))
        const bottom = y(Math.min(opens[i], closes[i]))
        ctx.fillRect(x(i) - bw / 2, top, bw, Math.max(1, bottom - top))
      }
    } else {
      ctx.beginPath()
      closes.forEach((c, i) => {
        if (i === 0) ctx.moveTo(x(i), y(c))
        else ctx.lineTo(x(i), y(c))
      })
      ctx.strokeStyle = up ? UP : DOWN
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.lineTo(x(closes.length - 1), padT + chartH)
      ctx.lineTo(x(0), padT + chartH)
      ctx.closePath()
      ctx.fillStyle = up ? 'rgba(246,70,93,0.14)' : 'rgba(46,189,133,0.14)'
      ctx.fill()
    }

    const maxVol = Math.max(...volumes, 1)
    const volTop = padT + chartH + 10
    const bw = Math.max(1, (chartW / closes.length) * 0.7)
    for (let i = 0; i < closes.length; i++) {
      ctx.fillStyle =
        closes[i] >= (i > 0 ? closes[i - 1] : prevClose)
          ? 'rgba(246,70,93,0.65)'
          : 'rgba(46,189,133,0.65)'
      const h = (volumes[i] / maxVol) * volH
      ctx.fillRect(x(i) - bw / 2, volTop + volH - h, bw, h)
    }
  }, [detail, range])

  useEffect(() => {
    draw()
    window.addEventListener('resize', draw)
    return () => window.removeEventListener('resize', draw)
  }, [draw])

  const addSymbol = (): void => {
    let s = newSymbol.trim().toUpperCase()
    // A股6位纯数字自动补后缀：6/9开头沪市，其余深市
    if (/^\d{6}$/.test(s)) s = s + (/^[69]/.test(s) ? '.SS' : '.SZ')
    // 港股1-5位纯数字补齐4位加.HK
    else if (/^\d{1,5}$/.test(s)) s = s.padStart(4, '0') + '.HK'
    if (!/^[A-Z0-9.^=-]{1,12}$/.test(s)) return
    if (!watchlist.includes(s)) saveWatchlist([...watchlist, s])
    setNewSymbol('')
    setSelected(s)
  }

  const removeSymbol = (s: string): void => {
    const list = watchlist.filter((x) => x !== s)
    saveWatchlist(list)
    if (selected === s && list[0]) setSelected(list[0])
  }

  const selQuote = detail && detail.symbol === selected ? detail : quotes[selected]

  return (
    <div className="min-h-full bg-[#0b0e14] text-gray-100 pb-24 md:pb-8">
      {/* 顶栏 */}
      <header className="sticky top-0 z-20 bg-[#c8161d] px-4 py-3 flex items-center gap-3">
        <span className="text-xl font-bold tracking-wide">东方财富</span>
        <span className="text-xs bg-white/20 rounded px-1.5 py-0.5">A股·港股·美股</span>
        <span className="flex-1" />
        <span className="text-[11px] text-white/85">
          {source === 'mock' ? '模拟数据' : source === 'yahoo' ? 'Yahoo延迟行情' : ''}
          {updatedAt
            ? ` ${new Date(updatedAt).toLocaleTimeString('zh-CN', { hour12: false })}`
            : ''}
        </span>
        <button
          type="button"
          onClick={() => void loadList()}
          className="min-h-[40px] px-3 rounded-lg bg-white/15 active:bg-white/30 text-sm font-medium"
        >
          刷新
        </button>
      </header>

      {/* 大盘指数 */}
      <section className="grid grid-cols-4 gap-2 px-3 pt-3">
        {INDICES.map((sym) => {
          const q = quotes[sym]
          const c = q ? colorOf(q.change) : FLAT
          return (
            <button
              key={sym}
              type="button"
              onClick={() => setSelected(sym)}
              className="rounded-xl bg-[#151a26] px-2 py-3 text-left active:bg-[#1d2436] min-h-[76px]"
            >
              <div className="text-xs text-gray-400">{NAMES[sym] ?? sym}</div>
              <div className="text-lg font-bold leading-tight" style={{ color: c }}>
                {q ? fmt(q.price) : '--'}
              </div>
              <div className="text-xs" style={{ color: c }}>
                {q ? `${signed(q.change)}  ${signed(q.changePct)}%` : loading ? '加载中…' : '--'}
              </div>
            </button>
          )
        })}
      </section>

      {/* 个股详情 */}
      <section className="mx-3 mt-3 rounded-xl bg-[#10141d] border border-white/5 overflow-hidden">
        <div className="px-4 pt-3 flex items-end gap-3 flex-wrap">
          <div>
            <div className="text-base font-bold">
              {NAMES[selected] ?? selected}
              <span className="ml-2 text-xs text-gray-500 font-normal">{selected}</span>
            </div>
            <div
              className="text-3xl font-bold leading-tight"
              style={{ color: selQuote ? colorOf(selQuote.change) : FLAT }}
            >
              {selQuote ? fmt(selQuote.price) : '--'}
            </div>
          </div>
          <div
            className="pb-1 text-sm font-medium"
            style={{ color: selQuote ? colorOf(selQuote.change) : FLAT }}
          >
            {selQuote ? `${signed(selQuote.change)}  ${signed(selQuote.changePct)}%` : ''}
          </div>
          <span className="flex-1" />
          <div className="flex rounded-lg overflow-hidden border border-white/10 mb-1">
            {(
              [
                ['1d', '分时'],
                ['5d', '5日'],
                ['6mo', '日K'],
              ] as Array<[RangeKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`min-h-[40px] px-4 text-sm ${
                  range === key ? 'bg-[#c8161d] text-white font-bold' : 'bg-[#151a26] text-gray-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="px-2">
          <canvas ref={canvasRef} className="block w-full" />
        </div>
        {selQuote && (
          <div className="grid grid-cols-4 gap-2 px-4 pb-3 text-center">
            {(
              [
                ['今开', fmt(selQuote.open)],
                ['最高', fmt(selQuote.high)],
                ['最低', fmt(selQuote.low)],
                ['昨收', fmt(selQuote.prevClose)],
                ['成交量', fmtVol(selQuote.volume)],
                ['涨跌额', signed(selQuote.change)],
                ['涨跌幅', `${signed(selQuote.changePct)}%`],
                ['振幅', selQuote.prevClose ? `${fmt(((selQuote.high - selQuote.low) / selQuote.prevClose) * 100)}%` : '--'],
              ] as Array<[string, string]>
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg bg-[#151a26] py-2">
                <div className="text-[11px] text-gray-500">{label}</div>
                <div className="text-sm font-medium">{value}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 自选股 */}
      <section className="mx-3 mt-3 rounded-xl bg-[#10141d] border border-white/5 overflow-hidden">
        <div className="flex items-center px-4 py-3 border-b border-white/5">
          <span className="font-bold">自选股</span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="min-h-[40px] px-3 rounded-lg bg-[#151a26] text-sm text-gray-300 active:bg-[#1d2436]"
          >
            {editing ? '完成' : '编辑'}
          </button>
        </div>
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 px-4 py-2 text-[11px] text-gray-500">
          <span>名称/代码</span>
          <span className="w-24 text-right">最新价</span>
          <span className="w-24 text-right">涨跌幅</span>
        </div>
        {watchlist.map((sym) => {
          const q = quotes[sym]
          const c = q ? colorOf(q.change) : FLAT
          return (
            <div
              key={sym}
              className={`grid grid-cols-[1fr_auto_auto] gap-x-3 items-center px-4 border-t border-white/5 ${
                selected === sym ? 'bg-white/[0.04]' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => setSelected(sym)}
                className="text-left py-3 min-h-[56px]"
              >
                <span className="font-medium">{NAMES[sym] ?? sym}</span>
                <span className="block text-[11px] text-gray-500">{sym}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelected(sym)}
                className="w-24 text-right font-bold text-base py-3"
                style={{ color: c }}
              >
                {q ? fmt(q.price) : '--'}
                <span className="block text-[11px] font-normal">{q ? signed(q.change) : ''}</span>
              </button>
              <div className="w-24 flex items-center justify-end gap-1">
                <span
                  className="rounded px-2 py-1 text-sm font-bold text-white min-w-[72px] text-center"
                  style={{ backgroundColor: q ? c : '#2a3142' }}
                >
                  {q ? `${signed(q.changePct)}%` : '--'}
                </span>
                {editing && (
                  <button
                    type="button"
                    aria-label={`删除${sym}`}
                    onClick={() => removeSymbol(sym)}
                    className="min-h-[44px] min-w-[36px] rounded-lg bg-[#3a1620] text-[#f6465d] text-lg"
                  >
                    −
                  </button>
                )}
              </div>
            </div>
          )
        })}
        <div className="flex gap-2 px-4 py-3 border-t border-white/5">
          <input
            value={newSymbol}
            onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addSymbol()
            }}
            placeholder="代码：AMD / 600519 / 0700"
            className="flex-1 min-h-[48px] rounded-lg bg-[#151a26] px-3 text-base outline-none border border-white/10 focus:border-[#c8161d]"
          />
          <button
            type="button"
            onClick={addSymbol}
            className="min-h-[48px] px-5 rounded-lg bg-[#c8161d] text-white font-bold active:bg-[#a81218]"
          >
            加自选
          </button>
        </div>
      </section>

      <p className="px-4 pt-3 text-[11px] text-gray-600">
        数据来源 Yahoo Finance 延迟行情，接口不可用时自动显示模拟数据并标注。仅供复盘参考，不构成投资建议。
      </p>
    </div>
  )
}
