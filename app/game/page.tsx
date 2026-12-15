'use client'
/**
* 《三国群英传2》风格网页游戏 · 最小可玩版
* 规划：大地图(12城+道路) → 选势力 → 内政(征兵/开发/搜索) → 出征攻城
* → 横版战斗(武将带兵对冲/士兵自动攻击/武将技/淘汰换将) → 占城 → 统一胜利
* 纯前端状态 + localStorage 存档；美术全 CSS/Canvas，无外部图片。
* 后续可加：更多武将技能、阵型、兵种相克、军师技、存档槽。
*/
import { useEffect, useMemo, useRef, useState} from 'react'

type FactionId = 'wei' | 'shu' | 'wu'
type TroopType = '步兵' | '骑兵' | '弓兵' | '枪兵'
interface General { id: string; name: string; faction: FactionId | 'free'; city: string; force: number; intel: number; type: TroopType; skill: string; troops: number; hp: number}
interface City { id: string; name: string; x: number; y: number; owner: FactionId; dev: number; links: string[]}

const FACTIONS: Record<FactionId, { name: string; lord: string; color: string; desc: string}> = {
wei: { name: '魏', lord: '曹操', color: '#3b82f6', desc: '兵多将广，北方霸主'},
shu: { name: '蜀', lord: '刘备', color: '#22c55e', desc: '五虎上将，仁义之师'},
wu: { name: '吴', lord: '孙权', color: '#ef4444', desc: '江东子弟，水战无双'},
}
const INIT_CITIES: City[] = [
{ id: 'ye', name: '邺城', x: 62, y: 16, owner: 'wei', dev: 3, links: ['xu', 'luoyang']},
{ id: 'luoyang', name: '洛阳', x: 50, y: 30, owner: 'wei', dev: 3, links: ['ye', 'xu', 'changan', 'xiangyang']},
{ id: 'xu', name: '许昌', x: 64, y: 38, owner: 'wei', dev: 2, links: ['ye', 'luoyang', 'shouchun']},
{ id: 'changan', name: '长安', x: 36, y: 28, owner: 'wei', dev: 2, links: ['luoyang', 'hanzhong']},
{ id: 'chengdu', name: '成都', x: 20, y: 58, owner: 'shu', dev: 3, links: ['hanzhong', 'jiangling']},
{ id: 'hanzhong', name: '汉中', x: 32, y: 44, owner: 'shu', dev: 2, links: ['changan', 'chengdu', 'xiangyang']},
{ id: 'jiangling', name: '江陵', x: 44, y: 62, owner: 'shu', dev: 2, links: ['chengdu', 'xiangyang', 'changsha']},
{ id: 'xiangyang', name: '襄阳', x: 52, y: 50, owner: 'shu', dev: 2, links: ['luoyang', 'hanzhong', 'jiangling', 'shouchun']},
{ id: 'jianye', name: '建业', x: 84, y: 56, owner: 'wu', dev: 3, links: ['shouchun', 'wuchang']},
{ id: 'shouchun', name: '寿春', x: 72, y: 46, owner: 'wu', dev: 2, links: ['xu', 'xiangyang', 'jianye', 'wuchang']},
{ id: 'wuchang', name: '武昌', x: 66, y: 64, owner: 'wu', dev: 2, links: ['shouchun', 'jianye', 'changsha']},
{ id: 'changsha', name: '长沙', x: 54, y: 78, owner: 'wu', dev: 2, links: ['jiangling', 'wuchang']},
]
const G = (id: string, name: string, faction: General['faction'], city: string, force: number, intel: number, type: TroopType, skill: string, troops = 120): General =>
({ id, name, faction, city, force, intel, type, skill, troops, hp: 100})
const INIT_GENERALS: General[] = [
G('caocao', '曹操', 'wei', 'ye', 82, 95, '骑兵', '乱世奸雄'), G('xiahou', '夏侯惇', 'wei', 'ye', 90, 60, '枪兵', '拔矢啖睛'),
G('zhangliao', '张辽', 'wei', 'xu', 92, 78, '骑兵', '威震逍遥津'), G('xuchu', '许褚', 'wei', 'luoyang', 96, 36, '步兵', '虎痴咆哮'),
G('guojia', '郭嘉', 'wei', 'luoyang', 48, 98, '弓兵', '鬼才奇谋'), G('sima', '司马懿', 'wei', 'changan', 70, 97, '弓兵', '冢虎隐忍'),
G('liubei', '刘备', 'shu', 'chengdu', 75, 82, '步兵', '仁德载世'), G('guanyu', '关羽', 'shu', 'jiangling', 97, 75, '骑兵', '青龙偃月'),
G('zhangfei', '张飞', 'shu', 'hanzhong', 98, 42, '枪兵', '当阳怒吼'), G('zhaoyun', '赵云', 'shu', 'chengdu', 96, 76, '枪兵', '七进七出'),
G('zhugeliang', '诸葛亮', 'shu', 'xiangyang', 52, 100, '弓兵', '卧龙八阵'), G('machao', '马超', 'shu', 'hanzhong', 95, 44, '骑兵', '锦马超'),
G('sunquan', '孙权', 'wu', 'jianye', 72, 84, '步兵', '江东之主'), G('zhouyu', '周瑜', 'wu', 'jianye', 78, 96, '弓兵', '赤壁火攻'),
G('ganning', '甘宁', 'wu', 'wuchang', 93, 58, '骑兵', '百骑劫营'), G('taishi', '太史慈', 'wu', 'shouchun', 92, 66, '弓兵', '神射无双'),
G('lvmeng', '吕蒙', 'wu', 'changsha', 84, 88, '步兵', '白衣渡江'), G('luxun', '陆逊', 'wu', 'wuchang', 68, 95, '弓兵', '夷陵火烧'),
G('huanggai', '黄盖', 'free', 'changsha', 86, 72, '步兵', '苦肉计', 80), G('weiyan', '魏延', 'free', 'hanzhong', 90, 69, '枪兵', '子午奇谋', 80),
]
const SKILL_FX: Record<string, string> = {}
INIT_GENERALS.forEach(g => { SKILL_FX[g.skill] = g.type === '弓兵'? '万箭齐发': g.type === '骑兵'? '铁骑冲锋': '横扫千军'})

interface BattleUnit { side: 0 | 1; x: number; y: number; hp: number; gen?: boolean; name?: string; skill?: string; force: number; atkCd: number}
interface Battle {
from: string; to: string; atkFaction: FactionId; defFaction: FactionId
atkQueue: string[]; defQueue: string[]; units: BattleUnit[]; energy: number; log: string; over?: string; fx: { x: number; t: number; color: string}[]
}

export default function GamePage() {
const [player, setPlayer] = useState<FactionId | null>(null)
const [cities, setCities] = useState<City[]>(INIT_CITIES)
const [generals, setGenerals] = useState<General[]>(INIT_GENERALS)
const [gold, setGold] = useState(600)
const [turn, setTurn] = useState(1)
const [sel, setSel] = useState<string | null>(null)
const [msg, setMsg] = useState('选择势力，开始统一天下。')
const [battle, setBattle] = useState<Battle | null>(null)
const canvasRef = useRef<HTMLCanvasElement>(null)
const panelRef = useRef<HTMLDivElement>(null)
function selectCity(id: string) { setSel(id); const c = cities.find(x => x.id === id); if (c) setMsg(`已选中${c.name}（${FACTIONS[c.owner].name}）${player && c.owner === player ? '：下方可内政或出征。' : '：这是敌城，先选中相邻的自家城再出征。'}`); setTimeout(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60) }
const battleRef = useRef<Battle | null>(null)
battleRef.current = battle

const cityById = useMemo(() => Object.fromEntries(cities.map(c => [c.id, c])), [cities])
const gensIn = (cityId: string, f?: FactionId) => generals.filter(g => g.city === cityId && (!f || g.faction === f))
const myCities = player? cities.filter(c => c.owner === player): []
const won = player!== null && myCities.length === cities.length
const lost = player!== null && myCities.length === 0

useEffect(() => {
try {
const raw = localStorage.getItem('sanguo-save')
if (raw) { const s = JSON.parse(raw); setPlayer(s.player); setCities(s.cities); setGenerals(s.generals); setGold(s.gold); setTurn(s.turn); setMsg('已读取存档，继续征战。')}
} catch { /* ignore */}
}, [])
useEffect(() => {
if (player) localStorage.setItem('sanguo-save', JSON.stringify({ player, cities, generals, gold, turn}))
}, [player, cities, generals, gold, turn])

function start(f: FactionId) {
setPlayer(f); setCities(INIT_CITIES); setGenerals(INIT_GENERALS); setGold(600); setTurn(1); setSel(INIT_CITIES.find(c => c.owner === f)?.id || null); setBattle(null)
setMsg(`你选择了${FACTIONS[f].name}（${FACTIONS[f].lord}）。点自家城池内政，点相邻敌城出征。`)
}
function reset() { localStorage.removeItem('sanguo-save'); setPlayer(null); setBattle(null); setSel(null)}

function internal(kind: 'recruit' | 'develop' | 'search') {
if (!player ||!sel || battle) return
const city = cityById[sel]; if (city.owner!== player) return
if (kind === 'recruit') {
if (gold < 100) return setMsg('金钱不足，征兵需要100金。')
setGold(g => g - 100)
setGenerals(gs => gs.map(g => g.city === sel && g.faction === player? {...g, troops: g.troops + 40}: g))
setMsg(`${city.name}征兵完成，驻将兵力各+40。`)
} else if (kind === 'develop') {
if (gold < 120) return setMsg('金钱不足，开发需要120金。')
if (city.dev >= 5) return setMsg('开发度已满。')
setGold(g => g - 120)
setCities(cs => cs.map(c => c.id === sel? {...c, dev: c.dev + 1}: c))
setMsg(`${city.name}开发度提升，每回合税收增加。`)
} else {
if (gold < 80) return setMsg('金钱不足，搜索需要80金。')
setGold(g => g - 80)
const free = generals.find(g => g.faction === 'free' && g.city === sel)
if (free) {
setGenerals(gs => gs.map(g => g.id === free.id? {...g, faction: player}: g))
setMsg(`搜索发现人才：${free.name}（武${free.force}/智${free.intel}）加入我军！`)
} else {
const found = 60 + Math.floor(Math.random() * 120)
setGold(g => g + found)
setMsg(`搜索${city.name}，获得金钱${found}。`)
}
}
}

function spawnSide(queue: string[], side: 0 | 1): BattleUnit[] {
const g = generals.find(x => x.id === queue[0]); if (!g) return []
const units: BattleUnit[] = [{ side, x: side === 0? 60: 740, y: 150, hp: g.hp + g.force, gen: true, name: g.name, skill: g.skill, force: g.force, atkCd: 0}]
const n = Math.min(24, Math.max(4, Math.round(g.troops / 8)))
for (let i = 0; i < n; i++) units.push({ side, x: (side === 0? 30: 770) + (side === 0? 1: -1) * (i % 6) * 16, y: 90 + Math.floor(i / 6) * 34, hp: 30, force: 50, atkCd: Math.random() * 10})
return units
}

function attack(toId: string) {
if (!player ||!sel || battle) return
const from = cityById[sel], to = cityById[toId]
if (from.owner!== player || to.owner === player ||!from.links.includes(toId)) return
const atk = gensIn(sel, player), def = gensIn(toId, to.owner)
if (!atk.length) return setMsg(`${from.name}无将驻守，无法出征。`)
const b: Battle = {
from: sel, to: toId, atkFaction: player, defFaction: to.owner,
atkQueue: atk.map(g => g.id), defQueue: def.map(g => g.id),
units: [], energy: 30, log: `${from.name}军攻打${to.name}！`, fx: [],
}
b.units = [...spawnSide(b.atkQueue, 0),...spawnSide(b.defQueue, 1)]
if (!def.length) { finishBattle(b, true); return}
setBattle(b); setMsg(b.log)
}

function finishBattle(b: Battle, atkWon: boolean) {
const to = cityById[b.to]
if (atkWon) {
setCities(cs => cs.map(c => c.id === b.to? {...c, owner: b.atkFaction}: c))
setGenerals(gs => gs.map(g => b.atkQueue.includes(g.id) || g.city === b.from && g.faction === b.atkFaction? {...g, city: b.to, hp: 100}: g))
setGold(g => g + 150)
setMsg(`攻下${to.name}！缴获150金，武将移驻${to.name}。`)
} else {
setMsg(`${to.name}攻防战失利，退回${cityById[b.from].name}休整。`)
}
setBattle({...b, over: atkWon? `胜利！占领${to.name}`: '败北……'})
}

// 战斗主循环
useEffect(() => {
if (!battle || battle.over) return
const timer = setInterval(() => {
const b = battleRef.current; if (!b || b.over) return
const units = b.units.map(u => ({...u}))
const fx = b.fx.filter(f => f.t > 0).map(f => ({...f, t: f.t - 1}))
for (const u of units) {
if (u.hp <= 0) continue
const foes = units.filter(e => e.side!== u.side && e.hp > 0)
if (!foes.length) break
const target = foes.reduce((a, e) => Math.abs(e.x - u.x) < Math.abs(a.x - u.x)? e: a)
const dist = Math.abs(target.x - u.x)
if (dist > (u.gen? 34: 22)) u.x += (u.side === 0? 1: -1) * (u.gen? 1.6: 2.2)
else if (u.atkCd-- <= 0) {
u.atkCd = u.gen? 14: 20
target.hp -= (u.gen? 4 + u.force / 12: 3) * (0.7 + Math.random() * 0.6)
}
}
let { atkQueue, defQueue, log} = b
const alive = (side: 0 | 1) => units.some(u => u.side === side && u.hp > 0)
const genAlive = (side: 0 | 1) => units.some(u => u.side === side && u.gen && u.hp > 0)
// 淘汰换将：武将阵亡或士兵全灭则换下一将
const checkSide = (side: 0 | 1, queue: string[]) => {
if (queue.length && (!genAlive(side) ||!alive(side))) {
const fallen = generals.find(g => g.id === queue[0])
log = `${fallen?.name || ''}败退，${queue.length > 1? '下一将出战！': '无人可战！'}`
const rest = queue.slice(1)
for (let i = units.length - 1; i >= 0; i--) if (units[i].side === side) units.splice(i, 1)
if (rest.length) units.push(...spawnSide(rest, side))
return rest
}
return queue
}
atkQueue = checkSide(0, atkQueue); defQueue = checkSide(1, defQueue)
const nb: Battle = {...b, units, fx, atkQueue, defQueue, log, energy: Math.min(100, b.energy + 1.2)}
if (!atkQueue.length ||!defQueue.length) { setBattle(nb); finishBattle(nb, defQueue.length === 0 && atkQueue.length > 0); return}
setBattle(nb)
}, 100)
return () => clearInterval(timer)
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [!!battle, battle?.over])

// 战斗绘制
useEffect(() => {
const cv = canvasRef.current; if (!cv ||!battle) return
const ctx = cv.getContext('2d'); if (!ctx) return
ctx.clearRect(0, 0, 800, 300)
const grad = ctx.createLinearGradient(0, 0, 0, 300); grad.addColorStop(0, '#fde68a'); grad.addColorStop(0.7, '#f59e0b'); grad.addColorStop(1, '#92400e')
ctx.fillStyle = grad; ctx.fillRect(0, 0, 800, 300)
ctx.fillStyle = 'rgba(120,53,15,.55)'; ctx.fillRect(0, 248, 800, 52)
ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(700, 52, 30, 0, 7); ctx.fill()
for (const f of battle.fx) { ctx.fillStyle = f.color; ctx.globalAlpha = f.t / 12; ctx.beginPath(); ctx.arc(f.x, 150, 90 - f.t * 4, 0, 7); ctx.fill(); ctx.globalAlpha = 1}
for (const u of battle.units) {
if (u.hp <= 0) continue
const color = FACTIONS[u.side === 0? battle.atkFaction: battle.defFaction].color
const s = u.gen? 1.7: 1
ctx.fillStyle = color
ctx.beginPath(); ctx.arc(u.x, u.y - 14 * s, 7 * s, 0, 7); ctx.fill() // 头
ctx.fillRect(u.x - 6 * s, u.y - 8 * s, 12 * s, 20 * s) // 身
ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2 * s
ctx.beginPath(); ctx.moveTo(u.x + (u.side === 0? 8: -8) * s, u.y - 6 * s); ctx.lineTo(u.x + (u.side === 0? 20: -20) * s, u.y - 18 * s); ctx.stroke() // 武器
if (u.gen) {
ctx.fillStyle = '#111827'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'
ctx.fillText(u.name || '', u.x, u.y - 34)
ctx.fillStyle = '#dc2626'; ctx.fillRect(u.x - 26, u.y - 30, 52, 5)
ctx.fillStyle = '#22c55e'; ctx.fillRect(u.x - 26, u.y - 30, 52 * Math.max(0, u.hp) / 200, 5)
}
}
}, [battle])

function castSkill() {
const b = battleRef.current; if (!b || b.over || b.energy < 50) return
const myGen = b.units.find(u => u.side === 0 && u.gen && u.hp > 0); if (!myGen) return
const units = b.units.map(u => u.side === 1 && u.hp > 0? {...u, hp: u.hp - (u.gen? 26: 34)}: u)
setBattle({...b, units, energy: b.energy - 50, log: `${myGen.name}发动武将技！${SKILL_FX[myGen.skill || ''] || ''}席卷敌阵！`, fx: [...b.fx, { x: 580, t: 12, color: '#f97316'}]})
}

function endTurn() {
if (!player || battle) return
const income = myCities.reduce((s, c) => s + c.dev * 40, 0)
setGold(g => g + income); setTurn(t => t + 1)
// 敌方成长：兵力恢复
setGenerals(gs => gs.map(g => ({...g, troops: Math.min(220, g.troops + (g.faction === player? 6: 14)), hp: 100})))
setMsg(`第${turn + 1}回合：税收+${income}金。敌军也在扩军，抓紧进攻。`)
}

const selCity = sel? cityById[sel]: null
const attackTargets = selCity && player && selCity.owner === player? selCity.links.map(id => cityById[id]).filter(c => c.owner!== player): []

return (
<div className="min-h-full bg-amber-50 p-3 pb-28 md:p-6 md:pb-6 max-w-5xl mx-auto" style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}>
<div className="flex items-center justify-between flex-wrap gap-2">
<h1 className="text-2xl md:text-3xl font-black text-amber-900">三国群英传 · 网页版</h1>
{player && <button type="button" onClick={reset} className="px-3 py-2 rounded-lg bg-white border text-sm">重开一局</button>}
</div>
<p className="text-sm text-amber-800 mt-1">内政 → 出征 → 横版战斗放武将技 → 占城统一。最小可玩版，后续慢慢加内容。</p>

{!player? (
<div className="grid md:grid-cols-3 gap-3 mt-5">
{(Object.keys(FACTIONS) as FactionId[]).map(f => (
<button type="button" key={f} onClick={() => start(f)} className="rounded-2xl p-5 text-left text-white shadow active:scale-[.98]" style={{ background: FACTIONS[f].color}}>
<div className="text-4xl font-black">{FACTIONS[f].name}</div>
<div className="mt-1 font-bold">君主：{FACTIONS[f].lord}</div>
<div className="text-sm opacity-90">{FACTIONS[f].desc}</div>
<div className="text-sm mt-2">{INIT_GENERALS.filter(g => g.faction === f).map(g => g.name).join('、')}</div>
</button>
))}
</div>
): (
<>
<div className="flex gap-2 mt-4 flex-wrap text-sm font-bold">
<span className="px-3 py-2 rounded-lg text-white" style={{ background: FACTIONS[player].color}}>{FACTIONS[player].name} · {FACTIONS[player].lord}</span>
<span className="px-3 py-2 rounded-lg bg-white border">回合 {turn}</span>
<span className="px-3 py-2 rounded-lg bg-white border">金钱 {gold}</span>
<span className="px-3 py-2 rounded-lg bg-white border">城池 {myCities.length}/{cities.length}</span>
<button type="button" onClick={endTurn} disabled={!!battle &&!battle.over} className="px-4 py-2 rounded-lg bg-amber-700 text-white disabled:opacity-40">结束回合</button>
</div>
<div className="mt-2 px-3 py-2 rounded-lg bg-white border text-sm">{won? '天下统一！你就是新的霸主。': lost? '城池尽失……重开一局再战。': msg}</div>

{battle? (
<div className="mt-3">
<canvas ref={canvasRef} width={800} height={300} className="w-full rounded-2xl border shadow pointer-events-none" />
<div className="flex items-center gap-2 mt-2">
<div className="flex-1 h-4 bg-gray-200 rounded-full overflow-hidden"><div className="h-full bg-orange-500 transition-all" style={{ width: `${battle.energy}%`}} /></div>
<span className="text-xs font-bold">技力 {Math.floor(battle.energy)}</span>
</div>
<p className="text-sm mt-1 font-bold">{battle.log}</p>
{battle.over? (
<button type="button" onClick={() => setBattle(null)} className="mt-2 w-full py-4 rounded-xl bg-amber-700 text-white text-lg font-black">{battle.over} · 返回大地图</button>
): (
<button type="button" onClick={castSkill} disabled={battle.energy < 50} className="mt-2 w-full min-h-[64px] py-4 rounded-xl bg-red-600 text-white text-lg font-black disabled:opacity-40 touch-manipulation active:scale-[.98]">
发动武将技（需50技力）
</button>
)}
</div>
): (
<>
<div className="relative mt-3 rounded-2xl border shadow overflow-hidden" style={{ height: 540, background: 'linear-gradient(160deg,#fef3c7,#fde68a 45%,#a7f3d0)'}}>
<svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
{cities.flatMap(c => c.links.filter(l => c.id < l).map(l => (
<line key={c.id + l} x1={c.x} y1={c.y} x2={cityById[l].x} y2={cityById[l].y} stroke="#92400e" strokeWidth="0.7" strokeDasharray="2 1.4" opacity="0.6" />
)))}
</svg>
{cities.map(c => (
<button type="button" key={c.id} onClick={() => selectCity(c.id)} aria-label={`选中${c.name}`}
className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl px-2 text-white font-black shadow border-2 touch-manipulation active:scale-95 ${sel === c.id? 'border-black scale-110 z-20': 'border-white/70 z-10'}`}
style={{ left: `${c.x}%`, top: `${c.y}%`, background: FACTIONS[c.owner].color, fontSize: 14, minWidth: 68, minHeight: 54, paddingTop: 8, paddingBottom: 8}}>
{c.name}
<span className="block text-[10px] font-normal">{FACTIONS[c.owner].name} · 开发{c.dev}</span>
</button>
))}
</div>

<div className="mt-3 bg-white rounded-2xl border p-3">
<div className="font-black text-sm mb-2">点城池（地图点不准就点这里）</div>
<div className="grid grid-cols-3 gap-2">
{cities.map(c => (
<button type="button" key={'list-' + c.id} onClick={() => selectCity(c.id)} className={`min-h-[52px] rounded-xl text-white font-black touch-manipulation active:scale-[.97] border-2 ${sel === c.id ? 'border-black' : 'border-transparent'}`} style={{ background: FACTIONS[c.owner].color }}>{c.name}<span className="block text-[10px] font-normal">{FACTIONS[c.owner].name}{player && c.owner === player ? ' · 自家' : ''}</span></button>
))}
</div>
</div>
{selCity && (
<div ref={panelRef} className="mt-3 bg-white rounded-2xl border-2 border-amber-600 p-3 scroll-mt-4">
<div className="font-black text-lg">{selCity.name} <span className="text-sm" style={{ color: FACTIONS[selCity.owner].color}}>（{FACTIONS[selCity.owner].name}）</span></div>
<div className="text-sm mt-1 space-y-1">
{gensIn(selCity.id).length === 0 && <div className="text-gray-500">无武将驻守</div>}
{gensIn(selCity.id).map(g => (
<div key={g.id} className="flex justify-between border-b py-1">
<span><b>{g.name}</b> {g.faction === 'free'? '（在野）': ''} · {g.type} · </span>
<span>武{g.force} 智{g.intel} 兵{g.troops}</span>
</div>
))}
</div>
{selCity.owner === player && (
<>
<div className="grid grid-cols-3 gap-2 mt-3">
<button type="button" onClick={() => internal('recruit')} className="min-h-[56px] py-3 rounded-xl touch-manipulation active:scale-[.97] bg-blue-600 text-white font-bold">征兵 100金</button>
<button type="button" onClick={() => internal('develop')} className="min-h-[56px] py-3 rounded-xl touch-manipulation active:scale-[.97] bg-green-600 text-white font-bold">开发 120金</button>
<button type="button" onClick={() => internal('search')} className="min-h-[56px] py-3 rounded-xl touch-manipulation active:scale-[.97] bg-purple-600 text-white font-bold">搜索 80金</button>
</div>
{attackTargets.length > 0 && (
<div className="mt-2 space-y-2">
{attackTargets.map(t => (
<button type="button" key={t.id} onClick={() => attack(t.id)} className="w-full min-h-[60px] py-3.5 rounded-xl touch-manipulation active:scale-[.98] bg-red-600 text-white font-black text-base">
出征攻打{t.name}（{FACTIONS[t.owner].name}，守将{gensIn(t.id, t.owner).map(g => g.name).join('、') || '无'}）
</button>
))}
</div>
)}
</>
)}
</div>
)}
</>
)}
</>
)}
</div>
)
}
