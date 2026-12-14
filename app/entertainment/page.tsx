'use client'

import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Gamepad2, RotateCcw, Sparkles, Swords, Trophy } from 'lucide-react'

type GameState = 'ready' | 'playing' | 'won' | 'lost'
type Phase = 'gate' | 'charge' | 'fight' | 'clear'
type Gate = { id: number; side: 'left' | 'right'; op: '+' | '-' | '×' | '÷'; value: number; good: boolean; y: number; used: boolean }
type EnemyGroup = { count: number; x: number; y: number }
type Particle = { x: number; y: number; vx: number; vy: number; life: number; size: number; color: string }

const W = 420
const H = 720
const PLAYER_Y = 610
const SPRITE_W = 384
const SPRITE_H = 512

export default function EntertainmentPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frameRef = useRef<number>()
  const pressed = useRef(false)
  const playerX = useRef(W / 2)
  const playerY = useRef(PLAYER_Y)
  const squadRef = useRef(3)
  const enemy = useRef<EnemyGroup>({ count: 1, x: W / 2, y: -230 })
  const gates = useRef<Gate[]>([])
  const particles = useRef<Particle[]>([])
  const phase = useRef<Phase>('gate')
  const wave = useRef(1)
  const lastTime = useRef(0)
  const lastCombat = useRef(0)
  const clearAt = useRef(0)
  const scroll = useRef(0)
  const stateRef = useRef<GameState>('ready')
  const spriteRef = useRef<HTMLImageElement>()
  const [gameState, setGameState] = useState<GameState>('ready')
  const [squad, setSquad] = useState(3)
  const [enemyCount, setEnemyCount] = useState(1)
  const [level, setLevel] = useState(1)

  const finish = useCallback((state: GameState) => {
    stateRef.current = state
    setGameState(state)
  }, [])

  const makeWave = useCallback((levelNumber: number) => {
    const goodLeft = Math.random() > .5
    const current = Math.max(1, squadRef.current)
    const count = levelNumber === 1
      ? 12
      : levelNumber === 10
        ? 500
        : Math.min(240, Math.max(8, Math.round(current * (.16 + levelNumber * .025)) + levelNumber * 3 + Math.floor(Math.random() * 5)))
    const jackpot = levelNumber === 1 || Math.random() < .2
    const multiplier = jackpot ? 10 : 2 + Math.floor(Math.random() * Math.min(4, levelNumber + 1))
    const addition = Math.max(10, Math.ceil(current * (.65 + Math.random() * .65)) + levelNumber * 3)
    const good: [Gate['op'], number] = levelNumber === 10
      ? (Math.random() > .5 ? ['×', 2] : ['+', 180])
      : levelNumber === 1 || Math.random() > .45 ? ['×', multiplier] : ['+', addition]
    const temptingButWeak: [Gate['op'], number] = ['+', Math.max(3, Math.floor(addition * (.35 + Math.random() * .25)))]
    const harmful: [Gate['op'], number] = Math.random() > .5 ? ['÷', 2] : ['-', Math.min(current - 1, 2 + levelNumber * 2)]
    const bad: [Gate['op'], number] = Math.random() > .42 ? temptingButWeak : harmful
    const id = Date.now() + levelNumber
    gates.current = [
      { id, side: 'left', op: (goodLeft ? good : bad)[0], value: (goodLeft ? good : bad)[1], good: goodLeft, y: -75, used: false },
      { id, side: 'right', op: (goodLeft ? bad : good)[0], value: (goodLeft ? bad : good)[1], good: !goodLeft, y: -75, used: false },
    ]
    enemy.current = { count, x: W / 2, y: -245 }
    setEnemyCount(count)
    phase.current = 'gate'
  }, [])

  const resetGame = useCallback(() => {
    playerX.current = W / 2
    playerY.current = PLAYER_Y
    squadRef.current = 3
    particles.current = []
    wave.current = 1
    setSquad(3)
    setLevel(1)
    lastTime.current = performance.now()
    lastCombat.current = 0
    scroll.current = 0
    stateRef.current = 'playing'
    setGameState('playing')
    makeWave(1)
  }, [makeWave])

  useEffect(() => {
    const image = new Image()
    image.src = '/game/warriors-v1.png'
    spriteRef.current = image
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const ctx: CanvasRenderingContext2D = context

    function burst(x: number, y: number, color: string, amount = 16) {
      for (let i = 0; i < amount; i++) particles.current.push({
        x, y, vx: (Math.random() - .5) * 170, vy: (Math.random() - .6) * 150,
        life: .35 + Math.random() * .45, size: 2 + Math.random() * 5, color,
      })
    }

    function applyGate(gate: Gate) {
      if (gate.used) return
      if (gate.op === '+') squadRef.current += gate.value
      if (gate.op === '-') squadRef.current -= gate.value
      if (gate.op === '×') squadRef.current *= gate.value
      if (gate.op === '÷') squadRef.current = Math.floor(squadRef.current / gate.value)
      squadRef.current = Math.max(0, Math.min(999, squadRef.current))
      setSquad(squadRef.current)
      gates.current.forEach((item) => { item.used = true })
      burst(playerX.current, playerY.current - 30, gate.good ? '#22d3ee' : '#fb7185', 14)
      phase.current = squadRef.current ? 'charge' : 'fight'
      if (!squadRef.current) finish('lost')
    }

    function drawWorld(now: number, moving: boolean) {
      if (moving) scroll.current += .9
      const water = ctx.createLinearGradient(0, 0, W, H)
      water.addColorStop(0, '#0369a1'); water.addColorStop(.55, '#0891b2'); water.addColorStop(1, '#155e75')
      ctx.fillStyle = water; ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = 'rgba(207,250,254,.25)'; ctx.lineWidth = 2
      for (let y = 12; y < H; y += 24) {
        ctx.beginPath()
        for (let x = 0; x <= W; x += 10) {
          const yy = y + Math.sin(x * .055 + now * .002 + y * .08) * 3
          x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy)
        }
        ctx.stroke()
      }
      const tl = 108, tr = W - 108, bl = 20, br = W - 20
      const bridge = ctx.createLinearGradient(0, 0, 0, H)
      bridge.addColorStop(0, '#94a3b8'); bridge.addColorStop(1, '#475569')
      ctx.fillStyle = bridge; ctx.beginPath(); ctx.moveTo(tl, 0); ctx.lineTo(tr, 0); ctx.lineTo(br, H); ctx.lineTo(bl, H); ctx.closePath(); ctx.fill()
      const tileOffset = (scroll.current * 2.2) % 55
      ctx.strokeStyle = 'rgba(226,232,240,.35)'; ctx.lineWidth = 1
      for (let y = tileOffset - 55; y < H; y += 55) {
        const t = y / H, left = tl + (bl - tl) * t, right = tr + (br - tr) * t
        ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke()
      }
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 9
      ctx.beginPath(); ctx.moveTo(tl - 7, 0); ctx.lineTo(bl - 7, H); ctx.moveTo(tr + 7, 0); ctx.lineTo(br + 7, H); ctx.stroke()
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3
      for (let y = tileOffset - 42; y < H; y += 46) {
        const t = y / H, left = tl + (bl - tl) * t, right = tr + (br - tr) * t
        ctx.beginPath(); ctx.moveTo(left - 13, y); ctx.lineTo(left + 3, y); ctx.moveTo(right - 3, y); ctx.lineTo(right + 13, y); ctx.stroke()
      }
    }

    function drawGate(gate: Gate) {
      if (gate.used) return
      const x = gate.side === 'left' ? 61 : W / 2 + 7
      const width = W / 2 - 68
      const positive = gate.op === '+' || gate.op === '×'
      const color = positive ? '#22d3ee' : '#fb7185'
      ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 17; ctx.strokeStyle = color; ctx.lineWidth = 7
      ctx.strokeRect(x, gate.y, width, 62)
      ctx.fillStyle = positive ? 'rgba(8,145,178,.28)' : 'rgba(225,29,72,.28)'; ctx.fillRect(x, gate.y, width, 62)
      ctx.shadowBlur = 0; ctx.fillStyle = '#fff'; ctx.font = 'bold 29px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${gate.op}${gate.value}`, x + width / 2, gate.y + 41); ctx.textAlign = 'left'; ctx.restore()
    }

    function drawWarrior(x: number, y: number, team: 'blue' | 'red', attacking: boolean, index: number, now: number, scale = 1) {
      const image = spriteRef.current
      const step = Math.floor(now / 82 + index) % 2
      const frame = attacking ? 2 + step : step
      const row = team === 'blue' ? 0 : 1
      const bob = Math.sin(now * .015 + index * 1.7) * (attacking ? 1 : 3)
      const lunge = attacking ? Math.max(0, Math.sin(now * .04 + index * 1.9)) * 5 * (team === 'blue' ? -1 : 1) : 0
      ctx.fillStyle = 'rgba(15,23,42,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 16 * scale, 13 * scale, 6 * scale, 0, 0, Math.PI * 2); ctx.fill()
      if (image?.complete) {
        const dw = 46 * scale, dh = 61 * scale
        ctx.drawImage(image, frame * SPRITE_W, row * SPRITE_H, SPRITE_W, SPRITE_H, x - dw / 2, y - dh / 2 + bob + lunge, dw, dh)
      }
    }

    function drawGroup(team: 'blue' | 'red', count: number, centerX: number, centerY: number, attacking: boolean, now: number) {
      const visible = Math.min(count, 140)
      const cols = Math.min(14, Math.max(1, Math.ceil(Math.sqrt(visible * 1.7))))
      const rows = Math.ceil(visible / cols)
      const scale = visible > 90 ? .4 : visible > 55 ? .48 : visible > 28 ? .58 : .72
      const gapX = visible > 90 ? 14 : visible > 55 ? 16 : visible > 28 ? 18 : 22
      const gapY = visible > 90 ? 12 : visible > 55 ? 14 : visible > 28 ? 17 : 22
      for (let row = rows - 1; row >= 0; row--) {
        const rowCount = Math.min(cols, visible - row * cols)
        for (let col = 0; col < rowCount; col++) {
          const index = row * cols + col
          drawWarrior(centerX + (col - (rowCount - 1) / 2) * gapX, centerY + row * gapY, team, attacking, index, now, scale)
        }
      }
      const topY = centerY - 38
      ctx.fillStyle = team === 'blue' ? '#2563eb' : '#dc2626'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.roundRect(centerX - 31, topY - 21, 62, 31, 15); ctx.fill(); ctx.stroke()
      ctx.fillStyle = '#fff'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(count), centerX, topY + 1); ctx.textAlign = 'left'
    }

    function render(now: number) {
      const dt = Math.min((now - lastTime.current) / 1000, .034)
      lastTime.current = now
      const playing = stateRef.current === 'playing'

      if (playing) {
        if (phase.current === 'gate') {
          gates.current.forEach((gate) => { gate.y += 158 * dt })
          enemy.current.y += 158 * dt
          const chosen = gates.current.find((gate) => !gate.used && gate.y + 62 >= playerY.current - 18 && (gate.side === 'left' ? playerX.current < W / 2 : playerX.current >= W / 2))
          if (chosen) applyGate(chosen)
        } else if (phase.current === 'charge') {
          enemy.current.y += 285 * dt
          playerY.current -= 145 * dt
          enemy.current.x += (playerX.current - enemy.current.x) * 4.2 * dt
          if (enemy.current.y + 40 >= playerY.current - 35) { phase.current = 'fight'; lastCombat.current = now }
        } else if (phase.current === 'fight' && now - lastCombat.current > 72) {
          const losses = Math.min(Math.max(1, Math.ceil(enemy.current.count * .3)), squadRef.current, enemy.current.count)
          squadRef.current -= losses
          enemy.current.count -= losses
          setSquad(squadRef.current); setEnemyCount(enemy.current.count)
          burst(
            (playerX.current + enemy.current.x) / 2 + (Math.random() - .5) * 95,
            (playerY.current + enemy.current.y) / 2 + (Math.random() - .5) * 38,
            Math.random() > .5 ? '#fbbf24' : '#fb7185',
            4
          )
          lastCombat.current = now
          if (squadRef.current <= 0) finish('lost')
          else if (enemy.current.count <= 0) { phase.current = 'clear'; clearAt.current = now; burst(enemy.current.x, enemy.current.y, '#fbbf24', 16) }
        } else if (phase.current === 'clear') {
          playerY.current += (PLAYER_Y - playerY.current) * 12 * dt
          if (now - clearAt.current > 130) {
            if (wave.current >= 10) finish('won')
            else { wave.current += 1; setLevel(wave.current); playerY.current = PLAYER_Y; makeWave(wave.current) }
          }
        }
      }

      particles.current.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 110 * dt; p.life -= dt })
      particles.current = particles.current.filter((p) => p.life > 0)
      const moving = playing && (phase.current === 'gate' || phase.current === 'charge')
      ctx.save()
      drawWorld(now, moving)
      gates.current.forEach(drawGate)
      if (enemy.current.count > 0) {
        if (wave.current === 10) {
          drawWarrior(enemy.current.x, enemy.current.y - 54, 'red', phase.current === 'charge' || phase.current === 'fight', 999, now, 1.55)
          ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(enemy.current.x - 48, enemy.current.y - 115, 96, 27, 13); ctx.fill(); ctx.stroke()
          ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('最终 BOSS', enemy.current.x, enemy.current.y - 96); ctx.textAlign = 'left'
        }
        drawGroup('red', enemy.current.count, enemy.current.x, enemy.current.y, phase.current === 'charge' || phase.current === 'fight', now)
      }
      if (squadRef.current > 0) drawGroup('blue', squadRef.current, playerX.current, playerY.current, phase.current === 'charge' || phase.current === 'fight', now)
      particles.current.forEach((p) => { ctx.globalAlpha = Math.min(1, p.life * 3); ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 9; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill() })
      ctx.restore(); ctx.globalAlpha = 1; ctx.shadowBlur = 0

      ctx.fillStyle = 'rgba(2,6,23,.78)'; ctx.fillRect(12, 12, W - 24, 58)
      ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.fillText(`我方 ${squadRef.current}`, 27, 46); ctx.fillText(`第 ${wave.current}/10 关`, 158, 46)
      ctx.textAlign = 'right'; ctx.fillStyle = '#fca5a5'; ctx.fillText(`敌方 ${enemy.current.count}`, W - 27, 46); ctx.textAlign = 'left'
      frameRef.current = requestAnimationFrame(render)
    }

    frameRef.current = requestAnimationFrame(render)
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current) }
  }, [finish, makeWave])

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!pressed.current || stateRef.current !== 'playing' || phase.current === 'fight') return
    const rect = event.currentTarget.getBoundingClientRect()
    playerX.current = Math.max(68, Math.min(W - 68, (event.clientX - rect.left) / rect.width * W))
  }

  return <div className="min-h-full bg-slate-950 px-3 py-4 text-white md:px-6">
    <div className="mx-auto max-w-5xl">
      <header className="mb-4"><div className="flex items-center gap-2"><Gamepad2 className="h-7 w-7 text-cyan-400" /><h1 className="text-2xl font-bold">休闲娱乐</h1></div><p className="mt-1 text-sm text-slate-400">选门扩军，短兵相接，数量决定胜负。</p></header>
      <div className="grid gap-5 lg:grid-cols-[minmax(320px,450px)_1fr]">
        <section className="relative mx-auto w-full max-w-[450px] overflow-hidden rounded-3xl border border-cyan-500/20 bg-slate-900 p-2 shadow-2xl shadow-cyan-950/60">
          <canvas ref={canvasRef} width={W} height={H} onPointerDown={(e) => { pressed.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e) }} onPointerMove={move} onPointerUp={() => { pressed.current = false }} onPointerCancel={() => { pressed.current = false }} className="block aspect-[7/12] w-full touch-none rounded-2xl" />
          {gameState !== 'playing' && <div className="absolute inset-2 flex items-center justify-center rounded-2xl bg-slate-950/75 p-6 text-center backdrop-blur-sm"><div>
            {gameState === 'won' ? <Trophy className="mx-auto h-16 w-16 text-yellow-400" /> : gameState === 'lost' ? <RotateCcw className="mx-auto h-16 w-16 text-rose-400" /> : <Swords className="mx-auto h-16 w-16 text-cyan-400" />}
            <h2 className="mt-4 text-3xl font-black">{gameState === 'ready' ? '军团对决' : gameState === 'won' ? '全关通关！' : '人数耗尽'}</h2>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-slate-300">{gameState === 'ready' ? '初始 3 名小兵。选择运算门扩充人数，与桥上的敌军正面对决。双方每次各损失一人。' : `到达第 ${level} 关，我方剩余 ${squad} 人。`}</p>
            <button onClick={resetGame} className="mt-6 rounded-xl bg-cyan-400 px-8 py-3 font-bold text-slate-950 shadow-lg shadow-cyan-500/30 hover:bg-cyan-300">{gameState === 'ready' ? '开始对决' : '重新挑战'}</button>
          </div></div>}
        </section>
        <aside className="space-y-4"><div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 text-lg font-bold"><Sparkles className="h-5 w-5 text-yellow-400" />军团对决</div><p className="mt-2 text-sm leading-6 text-slate-400">前九关尽量选出收益更高的门积攒军团。第十关有 500 兵力的最终 Boss，人数不足会直接败北。</p><div className="mt-4 grid grid-cols-3 gap-2"><Stat label="我方" value={squad} color="text-blue-400" /><Stat label={level === 10 ? 'BOSS' : '敌方'} value={enemyCount} color="text-red-400" /><Stat label="关卡" value={`${level}/10`} color="text-cyan-400" /></div></div><div className="rounded-2xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">军团人数越多，桥面阵型越密集</div></aside>
      </div>
    </div>
  </div>
}

function Stat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return <div className="rounded-xl bg-slate-800 p-3 text-center"><div className={`text-xl font-black ${color}`}>{value}</div><div className="text-xs text-slate-500">{label}</div></div>
}
