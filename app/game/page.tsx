'use client'
/**
* 《三国群英传2》风格网页游戏 · 最小可玩版
* 规划：大地图(12城+道路) → 选势力 → 内政(征兵/开发/搜索) → 出征攻城
* → 横版战斗(武将带兵对冲/士兵自动攻击/武将技/淘汰换将) → 占城 → 统一胜利
* 纯前端状态 + localStorage 存档；美术全 CSS/Canvas，无外部图片。
* 战斗v4(对标原版群英传2)：每方120兵像素小人密密麻麻方阵铺满下半部、武将骑马大图披风大旗、原版技能名(半月斩/炎龙/五雷轰顶/落月弓/八面火)全屏特效+震屏+大字横幅、顶部VS栏、多层视差战场、敌将AI放技。
* 后续可加：阵型、军师技、中国地图、存档槽。
*/
import { useEffect, useMemo, useRef, useState} from 'react'
import { CAVALRY_SPRITES } from './sprites'
// 骑将图集clips（atlas.json）：帧512x448锚点(256,426)，图集内半尺寸256x224
const CAV_CLIPS: Record<string,{frames:number[];fps:number;loop?:boolean;hold?:boolean}> = { idle:{frames:[0,0,0,1,1,0,2,0],fps:4,loop:true}, run:{frames:[3,4,5],fps:8,loop:true}, attack:{frames:[0,6,7,8,0],fps:8}, heavy:{frames:[0,9,9,10,11,0],fps:7}, skill:{frames:[12,12,13,13,12],fps:6}, victory:{frames:[13,14,14,14],fps:4,hold:true}, hurt:{frames:[15,15,0],fps:8}, down:{frames:[15,16,16,17],fps:6,hold:true} }
const cavCache: Partial<Record<FactionId,HTMLImageElement>> = {}
function cavSprite(f:FactionId){ if(typeof window==='undefined') return null; let img=cavCache[f]; if(!img){ img=new Image(); img.src=CAVALRY_SPRITES[f]; cavCache[f]=img } return img.complete&&img.naturalWidth?img:null }

type FactionId = 'wei' | 'shu' | 'wu'
type OwnerId = FactionId | 'qun' | 'han' | 'zhang' | 'dong' | 'yuan' | 'liu' | 'ma' | 'gong'
type TroopType = '步兵' | '骑兵' | '弓兵' | '枪兵'
interface General { id: string; name: string; faction: OwnerId | 'free'; city: string; force: number; intel: number; type: TroopType; skill: string; troops: number; hp: number}
interface City { id: string; name: string; x: number; y: number; owner: OwnerId; dev: number; links: string[]}

const FACTIONS: Record<OwnerId, { name: string; lord: string; color: string; desc: string}> = {
wei: { name: '魏', lord: '曹操', color: '#3b82f6', desc: '兵多将广，北方霸主'},
shu: { name: '蜀', lord: '刘备', color: '#22c55e', desc: '五虎上将，仁义之师'},
wu: { name: '吴', lord: '孙权', color: '#ef4444', desc: '江东子弟，水战无双'},
qun: { name: '群雄', lord: '诸侯', color: '#78716c', desc: '各地诸侯，割据一方'},
han: { name: '汉', lord: '何进', color: '#854d0e', desc: '汉室朝廷，四百年基业'},
zhang: { name: '黄巾', lord: '张角', color: '#d97706', desc: '苍天已死，黄天当立'},
dong: { name: '董', lord: '董卓', color: '#7c3aed', desc: '西凉铁骑，祸乱朝纲'},
yuan: { name: '袁', lord: '袁绍', color: '#ea580c', desc: '四世三公，河北霸主'},
liu: { name: '刘表', lord: '刘表', color: '#0d9488', desc: '荆州八郡，坐观成败'},
ma: { name: '马', lord: '马腾', color: '#92400e', desc: '西凉马家，羌胡归心'},
gong: { name: '公孙', lord: '公孙瓒', color: '#64748b', desc: '白马义从，威震塞外'},
}
// 50城大地图：按真实地理位置摆放（x/y为地图百分比），魏15蜀12吴16群雄7
type CityDef = [string, string, number, number, OwnerId, number]
const CITY_DEFS: CityDef[] = [
// 魏（北方中原）
['xiangping','襄平',85,11,'qun',2],['beiping','北平',73,14,'wei',2],['jinyang','晋阳',56,21,'wei',2],
['ye','邺城',64,24,'wei',3],['pingyuan','平原',71,23,'wei',2],['linzi','临淄',77,27,'wei',2],
['puyang','濮阳',68,29,'wei',2],['anding','安定',40,29,'wei',2],['luoyang','洛阳',57,33,'wei',3],
['changan','长安',46,34,'wei',3],['chenliu','陈留',66,34,'wei',2],['tianshui','天水',36,36,'wei',2],
['xu','许昌',63,38,'wei',3],['xiapi','下邳',74,37,'wei',2],['pengcheng','彭城',70,39,'wei',2],
['wan','宛城',57,42,'wei',2],
// 群雄（凉州/交州割据）
['dunhuang','敦煌',11,23,'qun',1],['jiuquan','酒泉',19,21,'qun',1],['wuwei','武威',28,24,'qun',2],
['jiaozhi','交趾',47,89,'qun',1],['cangwu','苍梧',56,85,'qun',1],['nanhai','南海',63,87,'qun',2],
// 蜀（益州荆州）
['hanzhong','汉中',43,45,'shu',2],['shangyong','上庸',50,47,'shu',1],['xiangyang','襄阳',57,49,'shu',2],
['zitong','梓潼',36,52,'shu',2],['chengdu','成都',32,59,'shu',3],['jiangzhou','江州',42,60,'shu',2],
['yongan','永安',48,58,'shu',1],['jiangling','江陵',55,58,'shu',3],['wuling','武陵',53,66,'shu',1],
['zangke','牂牁',37,72,'shu',1],['yunnan','云南',24,72,'shu',1],['jianning','建宁',29,78,'shu',1],
// 吴（江东荆南）
['shouchun','寿春',68,43,'wu',2],['hefei','合肥',71,46,'wu',2],['lujiang','庐江',72,50,'wu',2],
['jiangxia','江夏',62,54,'wu',2],['jianye','建业',80,50,'wu',3],['guangling','广陵',77,44,'wu',2],
['wujun','吴郡',84,55,'wu',3],['kuaiji','会稽',84,62,'wu',2],['chaisang','柴桑',68,58,'wu',2],
['wuchang','武昌',64,61,'wu',2],['yuzhang','豫章',70,66,'wu',2],['changsha','长沙',58,68,'wu',2],
['lingling','零陵',52,76,'wu',1],['guiyang','桂阳',60,77,'wu',1],['luling','庐陵',68,75,'wu',1],
['jianan','建安',78,71,'wu',1],
]
const CITY_EDGES: [string,string][] = [
['xiangping','beiping'],['beiping','jinyang'],['beiping','pingyuan'],['jinyang','ye'],['jinyang','luoyang'],
['ye','pingyuan'],['ye','puyang'],['ye','luoyang'],['pingyuan','linzi'],['pingyuan','puyang'],
['linzi','puyang'],['linzi','xiapi'],['puyang','chenliu'],['chenliu','xu'],['chenliu','pengcheng'],
['xu','luoyang'],['xu','wan'],['xu','shouchun'],['pengcheng','xiapi'],['pengcheng','shouchun'],
['xiapi','guangling'],['luoyang','changan'],['luoyang','wan'],['wan','xiangyang'],['wan','shangyong'],
['changan','anding'],['changan','hanzhong'],['anding','wuwei'],['anding','tianshui'],['tianshui','hanzhong'],
['tianshui','zitong'],['wuwei','jiuquan'],['jiuquan','dunhuang'],['hanzhong','zitong'],['hanzhong','shangyong'],
['zitong','chengdu'],['chengdu','jiangzhou'],['chengdu','zangke'],['chengdu','yunnan'],['jiangzhou','yongan'],
['jiangzhou','zangke'],['yongan','jiangling'],['shangyong','xiangyang'],['xiangyang','jiangling'],
['xiangyang','jiangxia'],['jiangling','wuling'],['jiangling','changsha'],['wuling','changsha'],['wuling','lingling'],
['zangke','jianning'],['yunnan','jianning'],['jianning','jiaozhi'],['lingling','guiyang'],['lingling','cangwu'],
['changsha','guiyang'],['changsha','luling'],['guiyang','cangwu'],['guiyang','nanhai'],['cangwu','nanhai'],
['cangwu','jiaozhi'],['shouchun','hefei'],['hefei','lujiang'],['hefei','guangling'],['guangling','jianye'],
['lujiang','jiangxia'],['lujiang','jianye'],['jiangxia','wuchang'],['jiangxia','chaisang'],['wuchang','chaisang'],
['wuchang','changsha'],['chaisang','yuzhang'],['yuzhang','luling'],['yuzhang','jianan'],['jianye','wujun'],
['wujun','kuaiji'],['kuaiji','jianan'],['jianan','nanhai'],['luling','jianan'],['luling','guiyang'],
]
const INIT_CITIES: City[] = CITY_DEFS.map(([id,name,x,y,owner,dev]) => ({ id, name, x, y, owner, dev,
links: CITY_EDGES.flatMap(([a,b]) => a===id?[b]:b===id?[a]:[]) }))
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
G('caoren','曹仁','wei','wan',88,72,'步兵','固若金汤'), G('zhanghe','张郃','wei','jinyang',89,70,'枪兵','巧变无双'),
G('xuhuang','徐晃','wei','changan',90,66,'骑兵','长驱直入'), G('dengai','邓艾','wei','anding',87,84,'枪兵','偷渡阴平'),
G('pangde','庞德','wei','tianshui',91,52,'骑兵','抬棺决战'), G('caozhang','曹彰','wei','beiping',92,40,'骑兵','黄须儿'),
G('zangba','臧霸','wei','xiapi',84,58,'步兵','泰山寇'), G('zhonghui','钟会','wei','luoyang',78,90,'弓兵','谋反之心'),
G('fazheng','法正','shu','chengdu',62,94,'弓兵','奇谋妙算'), G('pangtong','庞统','shu','jiangling',60,97,'弓兵','凤雏连环'),
G('huangzhong','黄忠','shu','jiangling',93,55,'弓兵','老当益壮'), G('jiangwei','姜维','shu','chengdu',90,88,'枪兵','麒麟儿'),
G('wangping','王平','shu','hanzhong',85,62,'步兵','无当飞军'), G('liaohua','廖化','shu','yongan',80,58,'枪兵','蜀中无大将'),
G('menghuo','孟获','shu','jianning',88,38,'步兵','南蛮王'), G('guanping','关平','shu','xiangyang',86,60,'枪兵','父子同心'),
G('sunshangxiang','孙尚香','wu','wujun',84,66,'弓兵','弓腰姬'), G('chengpu','程普','wu','chaisang',85,70,'枪兵','三朝元老'),
G('handang','韩当','wu','lujiang',86,54,'骑兵','江东虎臣'), G('zhoutai','周泰','wu','jianye',90,48,'步兵','幼平护主'),
G('lusu','鲁肃','wu','chaisang',58,93,'弓兵','榻上策'), G('xusheng','徐盛','wu','jiangxia',86,64,'步兵','疑城退敌'),
G('lingtong','凌统','wu','yuzhang',88,56,'骑兵','国士之风'), G('dingfeng','丁奉','wu','luling',87,62,'步兵','雪中奋短兵'),
G('gongsundu','公孙度','qun','xiangping',78,74,'骑兵','辽东王'), G('mateng','马腾','qun','wuwei',86,58,'骑兵','西凉铁骑'),
G('hansui','韩遂','qun','jiuquan',82,72,'骑兵','九曲黄河'), G('dongzhuo','董卓','qun','dunhuang',88,64,'骑兵','魔王降临'),
G('shixie','士燮','qun','jiaozhi',60,82,'步兵','交州之主'), G('lvbu','吕布','free','pengcheng',100,30,'骑兵','无双飞将',100),
G('diaochan','貂蝉','free','luoyang',55,90,'弓兵','闭月羞花',60), G('huatuo','华佗','free','xu',40,92,'步兵','青囊书',60),
]


// ===== 主菜单骨架：五大剧本（城池归属随剧本变，未列出的城归群雄割据）=====
interface ForceDef { id: OwnerId; lord: string; desc: string; cities: string[] }
interface Scenario { id: string; name: string; year: number; desc: string; forces: ForceDef[]; genOverrides?: Record<string, { faction: OwnerId | 'free'; city: string }> }
const SCENARIOS: Scenario[] = [
{ id: 'huangjin', name: '黄巾之乱', year: 185, desc: '张角揭竿而起，天下大乱，汉室摇摇欲坠。', forces: [
{ id: 'zhang', lord: '张角', desc: '黄巾军席卷中原，信徒百万', cities: ['ye', 'puyang', 'pingyuan', 'linzi', 'xu', 'wan'] },
{ id: 'han', lord: '何进', desc: '大将军坐镇洛阳，调兵平叛', cities: ['luoyang', 'changan', 'chenliu', 'jinyang', 'tianshui'] },
{ id: 'wei', lord: '曹操', desc: '骑都尉讨黄巾，初露锋芒', cities: ['pengcheng', 'xiapi'] },
{ id: 'shu', lord: '刘备', desc: '涿郡织席贩履，桃园结义起兵', cities: ['beiping'] },
{ id: 'wu', lord: '孙坚', desc: '江东猛虎，长沙太守', cities: ['changsha', 'lingling'] },
{ id: 'dong', lord: '董卓', desc: '西凉军阀，拥兵自重', cities: ['wuwei', 'jiuquan', 'anding', 'dunhuang'] },
] },
{ id: 'dongzhuo', name: '讨伐董卓', year: 190, desc: '董卓废立天子，十八路诸侯会盟讨董。', forces: [
{ id: 'dong', lord: '董卓', desc: '挟天子据洛阳，吕布为爪牙', cities: ['luoyang', 'changan', 'anding', 'tianshui', 'wan', 'hanzhong'] },
{ id: 'yuan', lord: '袁绍', desc: '盟主袁绍，河北兵强马壮', cities: ['ye', 'puyang', 'pingyuan', 'linzi', 'jinyang'] },
{ id: 'wei', lord: '曹操', desc: '陈留起兵，矫诏讨贼', cities: ['chenliu', 'xu', 'pengcheng'] },
{ id: 'shu', lord: '刘备', desc: '平原相刘备，兵微将寡', cities: ['xiapi'] },
{ id: 'wu', lord: '孙坚', desc: '长沙太守，讨董先锋', cities: ['changsha', 'lingling', 'guiyang'] },
{ id: 'liu', lord: '刘表', desc: '荆州刺史，单骑入荆州', cities: ['xiangyang', 'jiangling', 'jiangxia', 'wuling'] },
{ id: 'ma', lord: '马腾', desc: '西凉马腾，遥相呼应', cities: ['wuwei', 'jiuquan', 'dunhuang'] },
{ id: 'gong', lord: '公孙瓒', desc: '白马将军，镇守幽州', cities: ['beiping', 'xiangping'] },
], genOverrides: { lvbu: { faction: 'dong', city: 'luoyang' }, diaochan: { faction: 'dong', city: 'luoyang' }, huanggai: { faction: 'wu', city: 'changsha' } } },
{ id: 'qunxiong', name: '群雄割据', year: 201, desc: '官渡之后，曹操袁绍对峙北方，群雄各据一方。', forces: [
{ id: 'yuan', lord: '袁绍', desc: '河北四州，兵多粮足', cities: ['ye', 'pingyuan', 'linzi', 'jinyang', 'beiping', 'xiangping'] },
{ id: 'wei', lord: '曹操', desc: '挟天子令诸侯，中原在握', cities: ['xu', 'chenliu', 'luoyang', 'changan', 'wan', 'puyang', 'pengcheng', 'xiapi', 'shouchun', 'hefei', 'guangling', 'anding', 'tianshui'] },
{ id: 'shu', lord: '刘备', desc: '寄人篱下，蛰伏荆州待时', cities: ['shangyong'] },
{ id: 'wu', lord: '孙权', desc: '江东六郡，少年继位', cities: ['jianye', 'wujun', 'kuaiji', 'chaisang', 'yuzhang', 'lujiang', 'jianan', 'luling'] },
{ id: 'liu', lord: '刘表', desc: '荆州八郡，带甲十万', cities: ['xiangyang', 'jiangling', 'jiangxia', 'wuling', 'changsha', 'lingling', 'guiyang'] },
{ id: 'ma', lord: '马腾', desc: '西凉铁骑，虎视关中', cities: ['wuwei', 'jiuquan', 'dunhuang'] },
], genOverrides: { huanggai: { faction: 'wu', city: 'jianye' } } },
{ id: 'chibi', name: '赤壁之战', year: 209, desc: '曹操挥师南下，孙刘联盟，赤壁决战一触即发。', forces: [
{ id: 'wei', lord: '曹操', desc: '北方一统，百万大军南下', cities: ['xiangping', 'beiping', 'jinyang', 'ye', 'pingyuan', 'linzi', 'puyang', 'chenliu', 'xu', 'pengcheng', 'xiapi', 'luoyang', 'changan', 'anding', 'tianshui', 'wan', 'shouchun', 'hefei', 'guangling', 'xiangyang', 'jiangling'] },
{ id: 'shu', lord: '刘备', desc: '荆南四郡，卧龙出山', cities: ['jiangxia', 'changsha', 'wuling', 'lingling', 'guiyang', 'shangyong'] },
{ id: 'wu', lord: '孙权', desc: '江东基业，周瑜挂帅', cities: ['jianye', 'wujun', 'kuaiji', 'chaisang', 'wuchang', 'yuzhang', 'lujiang', 'jianan', 'luling'] },
{ id: 'ma', lord: '马腾', desc: '关中西凉，坐观虎斗', cities: ['wuwei', 'jiuquan', 'dunhuang'] },
], genOverrides: { huanggai: { faction: 'wu', city: 'chaisang' } } },
{ id: 'sanguo', name: '三国鼎立', year: 220, desc: '魏蜀吴三分天下，谁能一统江山？', forces: [
{ id: 'wei', lord: '曹操', desc: '兵多将广，北方霸主', cities: INIT_CITIES.filter(c => c.owner === 'wei').map(c => c.id) },
{ id: 'shu', lord: '刘备', desc: '五虎上将，仁义之师', cities: INIT_CITIES.filter(c => c.owner === 'shu').map(c => c.id) },
{ id: 'wu', lord: '孙权', desc: '江东子弟，水战无双', cities: INIT_CITIES.filter(c => c.owner === 'wu').map(c => c.id) },
] },
]
type Screen = 'menu' | 'scenario' | 'lord' | 'settings' | 'gallery' | 'game'
interface Settings { sound: boolean; difficulty: 'easy' | 'normal' | 'hard'; speed: 'slow' | 'normal' | 'fast' }

type SoldierType = '步兵' | '弓兵' | '骑兵'
type SkillElement = 'fire' | 'thunder' | 'sword'
interface BattleUnit {
side: 0 | 1; x: number; y: number; hp: number; maxHp: number
gen?: boolean; name?: string; skill?: string; force: number; intel: number; atkCd: number
stype: SoldierType; phase: number; atkAnim: number; deadT: number; charged?: boolean; anim?: string; animT?: number; moving?: boolean
}
interface Particle { x: number; y: number; vx: number; vy: number; t: number; maxT: number; color: string; size: number }
interface Arrow { x: number; y: number; vx: number; vy: number; side: 0 | 1; dmg: number }
interface Battle {
from: string; to: string; atkFaction: OwnerId; defFaction: OwnerId
atkQueue: string[]; defQueue: string[]; units: BattleUnit[]; energy: number; enemyEnergy: number
log: string; over?: string; night: boolean
particles: Particle[]; arrows: Arrow[]; banner: { text: string; t: number; color: string } | null
shake: number; flash: number; fx: Fx[]
}
interface Fx { kind: 'dragon' | 'bolt' | 'slash' | 'pillar' | 'rain'; x: number; y: number; dir: number; t: number; maxT: number; color: string }
// 兵种相克：骑克弓、弓克步、步克骑
const COUNTER: Record<SoldierType, SoldierType> = { '骑兵': '弓兵', '弓兵': '步兵', '步兵': '骑兵' }
function counterMul(atk: SoldierType, def: SoldierType) { return COUNTER[atk] === def ? 1.6 : COUNTER[def] === atk ? 0.65 : 1 }
function skillElement(g: { intel: number; force: number }): SkillElement { return g.intel >= 90 ? 'fire' : g.force >= 94 ? 'thunder' : 'sword' }
const ELEMENT_NAME: Record<SkillElement, string> = { fire: '烈火', thunder: '雷霆', sword: '剑气' }
// 原版《三国群英传2》武将技名：按元素×档位
const SKILL_NAMES: Record<SkillElement, [string, string, string]> = {
fire: ['八面火', '炎龙', '火牛阵'], thunder: ['落雷', '五雷轰顶', '天雷滚滚'], sword: ['半月斩', '旋风斩', '神剑闪华'],
}
function skillName(gen: BattleUnit, tier: 1 | 2 | 3): string {
if (gen.stype === '弓兵' && tier >= 2) return tier === 2 ? '落月弓' : '万箭齐发'
return SKILL_NAMES[skillElement(gen)][tier - 1]
}
const ELEMENT_COLORS: Record<SkillElement, string[]> = {
fire: ['#f97316', '#ef4444', '#facc15'], thunder: ['#facc15', '#fde047', '#ffffff'], sword: ['#22d3ee', '#a5f3fc', '#ffffff'],
}

export default function GamePage() {
const [player, setPlayer] = useState<OwnerId | null>(null)
const [screen, setScreen] = useState<Screen>('menu')
const [scenario, setScenario] = useState<Scenario>(SCENARIOS[4])
const [lordName, setLordName] = useState('')
const [settings, setSettings] = useState<Settings>({ sound: true, difficulty: 'normal', speed: 'normal' })
const [saveInfo, setSaveInfo] = useState<{ lord: string; scenario: string; turn: number; cities: number } | null>(null)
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
const gensIn = (cityId: string, f?: OwnerId) => generals.filter(g => g.city === cityId && (!f || g.faction === f))
const myCities = player? cities.filter(c => c.owner === player): []
const won = player!== null && myCities.length === cities.length
const lost = player!== null && myCities.length === 0

function refreshSaveInfo() {
try {
const raw = localStorage.getItem('sanguo-save-v2')
if (raw) { const sv = JSON.parse(raw); setSaveInfo({ lord: sv.lordName || FACTIONS[sv.player as OwnerId]?.lord || '君主', scenario: SCENARIOS.find(x => x.id === sv.scenarioId)?.name || '三国鼎立', turn: sv.turn || 1, cities: (sv.cities || []).filter((c: City) => c.owner === sv.player).length }); return }
} catch { /* ignore */ }
setSaveInfo(null)
}
useEffect(() => {
refreshSaveInfo()
try { const raw = localStorage.getItem('sanguo-settings'); if (raw) setSettings({ sound: true, difficulty: 'normal', speed: 'normal', ...JSON.parse(raw) }) } catch { /* ignore */ }
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [])
useEffect(() => { try { localStorage.setItem('sanguo-settings', JSON.stringify(settings)) } catch { /* ignore */ } }, [settings])
useEffect(() => {
if (player) localStorage.setItem('sanguo-save-v2', JSON.stringify({ player, cities, generals, gold, turn, scenarioId: scenario.id, lordName }))
}, [player, cities, generals, gold, turn, scenario, lordName])
function loadSave() {
try {
const raw = localStorage.getItem('sanguo-save-v2'); if (!raw) return
const sv = JSON.parse(raw)
setPlayer(sv.player); setCities(sv.cities); setGenerals(sv.generals); setGold(sv.gold); setTurn(sv.turn)
setScenario(SCENARIOS.find(x => x.id === sv.scenarioId) || SCENARIOS[4]); setLordName(sv.lordName || FACTIONS[sv.player as OwnerId]?.lord || '')
setSel((sv.cities as City[]).find(c => c.owner === sv.player)?.id || null); setBattle(null); setScreen('game')
setMsg('已读取存档，继续征战。'); beep(660)
} catch { /* ignore */ }
}
let audioCtx: AudioContext | null = null
function beep(freq = 440) {
if (!settings.sound || typeof window === 'undefined') return
try {
audioCtx = audioCtx || new AudioContext()
const o = audioCtx.createOscillator(), g = audioCtx.createGain()
o.frequency.value = freq; o.type = 'triangle'; g.gain.setValueAtTime(0.08, audioCtx.currentTime)
g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18)
o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2)
} catch { /* ignore */ }
}
function startScenario(sc: Scenario, force: ForceDef) {
const ownerOf = (cityId: string): OwnerId => sc.forces.find(f => f.cities.includes(cityId))?.id || 'qun'
setScenario(sc); setPlayer(force.id); setLordName(force.lord)
setCities(INIT_CITIES.map(c => ({ ...c, owner: ownerOf(c.id) })))
setGenerals(INIT_GENERALS.map(g => {
const ov = sc.genOverrides?.[g.id]
if (ov) return { ...g, faction: ov.faction, city: ov.city }
return g.faction === 'free' ? g : { ...g, faction: ownerOf(g.city) }
}))
setGold(settings.difficulty === 'easy' ? 900 : settings.difficulty === 'hard' ? 400 : 600)
setTurn(1); setSel(force.cities[0] || null); setBattle(null); setScreen('game')
setMsg(`【${sc.name}·${sc.year}年】你扮演${force.lord}（${FACTIONS[force.id].name}），据有${force.cities.length}城。点自家城池内政，点相邻敌城出征，统一天下！`)
beep(880)
}
function reset() { localStorage.removeItem('sanguo-save-v2'); setPlayer(null); setBattle(null); setSel(null); setSaveInfo(null); setScreen('menu') }
function goMenu() { refreshSaveInfo(); setScreen('menu') }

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
const dir = side === 0 ? 1 : -1
const genHp = g.hp + g.force * 2.6
const units: BattleUnit[] = [{
side, x: side === 0 ? 250 : 550, y: 302, hp: genHp, maxHp: genHp, gen: true, name: g.name, skill: g.skill,
force: g.force, intel: g.intel, atkCd: 0, stype: g.type === '枪兵' ? '步兵' : g.type, phase: Math.random() * 6, atkAnim: 0, deadT: 0,
}]
// 原版式大军：每方120个像素小兵，12列x10排方阵密密麻麻铺满战场下半部；弓兵在后排，骑兵在前排
const main: SoldierType = g.type === '枪兵' ? '步兵' : g.type
const others = (['步兵', '弓兵', '骑兵'] as SoldierType[]).filter(t => t !== main)
const n = 120
for (let i = 0; i < n; i++) {
const col = Math.floor(i / 10), row = i % 10
// 前3列多骑兵/主兵种，后3列多弓兵，中间步兵为主，混编成阵
const stype: SoldierType = col <= 2 ? (i % 3 === 0 ? main : '弓兵') : col >= 9 ? (i % 3 === 0 ? others[0] : main === '弓兵' ? '骑兵' : main) : (i % 4 === 0 ? main : i % 4 === 2 ? others[1] : '步兵')
const hp = stype === '骑兵' ? 62 : stype === '弓兵' ? 34 : 50
const jitterX = ((i * 37) % 7) - 3, jitterY = ((i * 53) % 7) - 3
units.push({
side,
x: (side === 0 ? 18 + col * 16.5 : 782 - col * 16.5) + jitterX,
y: 196 + row * 21.5 + (col % 2) * 5 + jitterY,
hp, maxHp: hp, force: 50, intel: 50,
atkCd: Math.random() * 14, stype, phase: Math.random() * 6, atkAnim: 0, deadT: 0,
})
}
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
units: [], energy: 40, enemyEnergy: 20, log: `${from.name}军攻打${to.name}！`, night: Math.random() < 0.35, particles: [], arrows: [], banner: null, shake: 0, flash: 0, fx: [],
}
b.units = [...spawnSide(b.atkQueue, 0),...spawnSide(b.defQueue, 1)]
if (!def.length) { finishBattle(b, true); return}
setBattle(b); setMsg(b.log); beep(220)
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
const prevHp = b.units.map(u => u.hp)
let units: BattleUnit[] = b.units.map(u => ({ ...u, moving: false, animT: Math.max(0,(u.animT||0)-1) }))
let particles = b.particles.filter(pt => pt.t > 0).map(pt => ({ ...pt, x: pt.x + pt.vx, y: pt.y + pt.vy, vy: pt.vy + (pt.color === '#f97316' || pt.color === '#ef4444' ? -0.12 : 0.08), t: pt.t - 1 }))
let arrows = b.arrows.map(a => ({ ...a, x: a.x + a.vx, y: a.y + a.vy, vy: a.vy + 0.55 }))
const banner = b.banner && b.banner.t > 0 ? { ...b.banner, t: b.banner.t - 1 } : null
const fx = (b.fx || []).filter(f => f.t > 0).map(f => ({ ...f, t: f.t - 1, x: f.kind === 'dragon' ? f.x + f.dir * 13 : f.x }))
// 箭矢命中
for (const a of arrows) {
const hit = units.find(u => u.side !== a.side && u.hp > 0 && Math.abs(u.x - a.x) < 13 && Math.abs(u.y - 12 - a.y) < 24)
if (hit) { hit.hp -= a.dmg * counterMul('弓兵', hit.stype); a.y = 9999 }
}
arrows = arrows.filter(a => a.y < 400 && a.x > -20 && a.x < 820)
for (const u of units) {
if (u.hp <= 0) { u.deadT++; continue }
if (u.atkAnim > 0) u.atkAnim--
const foes = units.filter(e => e.side !== u.side && e.hp > 0)
if (!foes.length) break
const target = foes.reduce((acc, e) => Math.abs(e.x - u.x) + Math.abs(e.y - u.y) * 0.4 < Math.abs(acc.x - u.x) + Math.abs(acc.y - u.y) * 0.4 ? e : acc)
const dist = Math.abs(target.x - u.x)
const dir = u.side === 0 ? 1 : -1
const range = u.gen ? 52 : u.stype === '弓兵' ? 185 : 24
const speed = u.gen ? 1.9 : u.stype === '骑兵' ? 4.6 : u.stype === '弓兵' ? 2.0 : 2.45
if (dist > range) {
u.moving = true
u.x += dir * speed
u.y += Math.sign(target.y - u.y) * Math.min(1.1, Math.abs(target.y - u.y) * 0.05)
u.phase += speed * 0.16
} else if (u.atkCd-- <= 0) {
u.atkAnim = 6
if (u.gen) { u.anim = Math.random()<0.35?'heavy':'attack'; u.animT = 7 }
if (!u.gen && u.stype === '弓兵') {
u.atkCd = 26
const flight = Math.max(10, dist / 11)
arrows.push({ x: u.x + dir * 10, y: u.y - 18, vx: dir * 11, vy: -flight * 0.55, side: u.side, dmg: 5.5 * (0.8 + Math.random() * 0.5) })
} else {
u.atkCd = u.gen ? 13 : u.stype === '骑兵' ? 17 : 20
let dmg = (u.gen ? 5 + u.force / 9 : u.stype === '骑兵' ? 5.2 : 3.4) * (0.7 + Math.random() * 0.6)
if (!u.gen) dmg *= counterMul(u.stype, target.stype)
if (!u.gen && u.stype === '骑兵' && !u.charged) { dmg *= 1.9; u.charged = true; particles.push(...burst(target.x, target.y - 14, ['#facc15', '#ffffff'], 8, 2.4)) }
target.hp -= dmg
particles.push(...burst(target.x, target.y - 14, ['#ffffff', '#fca5a5'], 3, 1.6))
}
}
}
units.forEach((u,i)=>{ if(u.gen && u.hp>0 && u.hp<prevHp[i] && !(u.animT&&u.animT>2)) { u.anim='hurt'; u.animT=4 } })
units = units.filter(u => !(u.hp <= 0 && u.deadT > 12))
let { atkQueue, defQueue, log } = b
let energy = Math.min(100, b.energy + 1.5)
let enemyEnergy = Math.min(100, b.enemyEnergy + (settings.difficulty === 'hard' ? 1.5 : settings.difficulty === 'easy' ? 0.8 : 1.15))
const alive = (side: 0 | 1) => units.some(u => u.side === side && u.hp > 0)
const genAlive = (side: 0 | 1) => units.some(u => u.side === side && u.gen && u.hp > 0)
// 敌将AI放技：技力够了就放，攒满放大招
const enemyGen = units.find(u => u.side === 1 && u.gen && u.hp > 0)
let nbBanner = banner
let shakeAdd = 0, flashAdd = 0
if (enemyGen && enemyEnergy >= 62) {
const tier = enemyEnergy >= 98 ? 3 : 2
const res = applySkill(units, 1, enemyGen, tier)
units = res.units; particles.push(...res.particles); nbBanner = res.banner; fx.push(...res.fx)
shakeAdd = Math.max(shakeAdd, res.shake); flashAdd = Math.max(flashAdd, res.flash)
log = `${enemyGen.name}发动「${skillName(enemyGen, tier)}」！`
enemyEnergy = 0
}
// 淘汰换将：武将阵亡或士兵全灭则换下一将
const checkSide = (side: 0 | 1, queue: string[]) => {
const gu = units.find(u=>u.side===side&&u.gen)
if (gu && gu.hp<=0 && gu.deadT<9 && alive(side)) return queue // 播完down倒地动画再换将
if (queue.length && (!genAlive(side) || !alive(side))) {
const fallen = generals.find(g => g.id === queue[0])
log = `${fallen?.name || ''}败退，${queue.length > 1 ? '下一将出战！' : '无人可战！'}`
const rest = queue.slice(1)
units = units.filter(u => u.side !== side)
if (rest.length) units.push(...spawnSide(rest, side))
return rest
}
return queue
}
atkQueue = checkSide(0, atkQueue); defQueue = checkSide(1, defQueue)
const nb: Battle = { ...b, units, particles, arrows, banner: nbBanner, atkQueue, defQueue, log, energy, enemyEnergy, fx, shake: Math.max(shakeAdd, (b.shake || 0) - 1.4), flash: Math.max(flashAdd, (b.flash || 0) - 0.09) }
if (!atkQueue.length || !defQueue.length) { setBattle(nb); finishBattle(nb, defQueue.length === 0 && atkQueue.length > 0); return }
setBattle(nb)
}, settings.speed === 'fast' ? 55 : settings.speed === 'slow' ? 150 : 100)
return () => clearInterval(timer)
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [!!battle, battle?.over, settings.speed, settings.difficulty])

function burst(x: number, y: number, colors: string[], n: number, power: number): Particle[] {
return Array.from({ length: n }, () => {
const a = Math.random() * Math.PI * 2, sp = (0.6 + Math.random()) * power
return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, t: 9 + Math.random() * 8, maxT: 17, color: colors[Math.floor(Math.random() * colors.length)], size: 2 + Math.random() * 3.5 }
})
}

// 武将技结算：原版技能名 + 全屏特效(炎龙横扫/五雷轰顶/半月斩弧光/落月弓箭雨/八面火柱)+震屏闪光
function applySkill(unitsIn: BattleUnit[], side: 0 | 1, gen: BattleUnit, tier: 1 | 2 | 3) {
const element = skillElement(gen)
const name = skillName(gen, tier)
const power = (gen.force + gen.intel) / 2
const base = tier === 1 ? 15 : tier === 2 ? 27 : 46
const dmg = base * (0.65 + power / 130)
const units = unitsIn.map(u => {
if (u.gen && u.side === side && u.name === gen.name) return { ...u, anim: tier===3?'heavy':'skill', animT: 12 }
if (u.side === side || u.hp <= 0) return u
const falloff = tier === 1 && Math.abs(u.x - gen.x) > 360 ? 0.35 : 1
return { ...u, hp: u.hp - dmg * falloff * (u.gen ? 0.5 : 1) }
})
const colors = ELEMENT_COLORS[element]
const particles: Particle[] = []
const fx: Fx[] = []
const dir = side === 0 ? 1 : -1
const foeX = side === 0 ? 590 : 210
const count = tier === 1 ? 60 : tier === 2 ? 130 : 240
for (let i = 0; i < count; i++) {
const x = foeX + (Math.random() - 0.5) * (tier === 3 ? 640 : 460)
particles.push(...burst(x, 140 + Math.random() * 230, colors, 1, tier === 3 ? 4.2 : 2.8))
}
if (name === '炎龙' || name === '火牛阵') {
fx.push({ kind: 'dragon', x: gen.x + dir * 40, y: 235, dir, t: 34, maxT: 34, color: '#f97316' })
if (tier === 3) fx.push({ kind: 'dragon', x: gen.x + dir * 10, y: 310, dir, t: 38, maxT: 38, color: '#ef4444' })
} else if (element === 'thunder') {
for (let i = 0; i < tier * 5; i++) fx.push({ kind: 'bolt', x: foeX + (Math.random() - 0.5) * 520, y: 0, dir, t: 10 + Math.random() * 8, maxT: 18, color: '#fde047' })
} else if (name === '落月弓' || name === '万箭齐发') {
fx.push({ kind: 'rain', x: foeX, y: 60, dir, t: 30, maxT: 30, color: '#fde68a' })
} else if (name === '八面火') {
for (let i = 0; i < 8; i++) fx.push({ kind: 'pillar', x: foeX + (i - 3.5) * 62, y: 380, dir, t: 26, maxT: 26, color: '#f97316' })
} else {
for (let i = 0; i < tier * 3; i++) fx.push({ kind: 'slash', x: gen.x + dir * (90 + i * 70), y: 210 + (i % 3) * 55, dir, t: 14, maxT: 14, color: colors[0] })
}
return {
units, particles, fx, shake: tier === 1 ? 5 : tier === 2 ? 9 : 15, flash: tier === 3 ? 0.55 : tier === 2 ? 0.3 : 0.15,
banner: { text: name, t: 26, color: colors[0] },
}
}

// 战斗绘制 v4：800x420 原版式战场——黄土平原/每方120像素小兵方阵/武将骑马压阵/全屏技能特效
useEffect(() => {
const cv = canvasRef.current; if (!cv || !battle) return
const ctx = cv.getContext('2d'); if (!ctx) return
const night = battle.night
ctx.clearRect(0, 0, 800, 420)
ctx.save()
if (battle.shake > 0.3) ctx.translate((Math.random() - 0.5) * battle.shake, (Math.random() - 0.5) * battle.shake * 0.7)
// 天空
const sky = ctx.createLinearGradient(0, 0, 0, 420)
if (night) { sky.addColorStop(0, '#0b1120'); sky.addColorStop(0.55, '#1e293b'); sky.addColorStop(1, '#3f3f46') }
else { sky.addColorStop(0, '#7dd3fc'); sky.addColorStop(0.45, '#bae6fd'); sky.addColorStop(0.75, '#fde68a'); sky.addColorStop(1, '#fbbf24') }
ctx.fillStyle = sky; ctx.fillRect(-20, -20, 840, 460)
if (night) {
ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(688, 52, 23, 0, 7); ctx.fill()
ctx.fillStyle = '#0b1120'; ctx.beginPath(); ctx.arc(699, 45, 20, 0, 7); ctx.fill()
ctx.fillStyle = 'rgba(255,255,255,.9)'
for (let i = 0; i < 70; i++) ctx.fillRect((i * 173) % 800, (i * 67) % 140, 2, 2)
} else {
const sun = ctx.createRadialGradient(688, 54, 6, 688, 54, 70)
sun.addColorStop(0, 'rgba(254,249,195,1)'); sun.addColorStop(0.35, 'rgba(253,224,71,.85)'); sun.addColorStop(1, 'rgba(253,224,71,0)')
ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(688, 54, 70, 0, 7); ctx.fill()
ctx.fillStyle = 'rgba(255,255,255,.85)'
for (const [cx, cy, w] of [[120, 46, 52], [330, 32, 40], [520, 62, 58], [210, 78, 34]] as const) {
ctx.beginPath(); ctx.ellipse(cx, cy, w, 13, 0, 0, 7); ctx.ellipse(cx + w * 0.5, cy + 5, w * 0.7, 10, 0, 0, 7); ctx.fill()
}
}
// 远山（视差层1）
ctx.fillStyle = night ? 'rgba(30,41,59,.95)' : 'rgba(100,116,139,.55)'
ctx.beginPath(); ctx.moveTo(-20, 300)
for (const [mx, my] of [[60, 168], [150, 248], [245, 138], [340, 232], [445, 156], [545, 244], [645, 170], [740, 250], [820, 190]] as const) ctx.lineTo(mx, my)
ctx.lineTo(820, 300); ctx.closePath(); ctx.fill()
ctx.fillStyle = night ? 'rgba(248,250,252,.5)' : 'rgba(255,255,255,.75)'
for (const [mx, my] of [[245, 138], [445, 156], [60, 168]] as const) { ctx.beginPath(); ctx.moveTo(mx - 17, my + 24); ctx.lineTo(mx, my); ctx.lineTo(mx + 17, my + 24); ctx.lineTo(mx + 6, my + 18); ctx.lineTo(mx, my + 26); ctx.lineTo(mx - 7, my + 17); ctx.closePath(); ctx.fill() }
// 近丘+松林（视差层2）
ctx.fillStyle = night ? '#1c2520' : '#4d7c0f'
ctx.beginPath(); ctx.moveTo(-20, 330)
for (const [mx, my] of [[110, 272], [260, 306], [410, 268], [560, 308], [700, 278], [820, 312]] as const) ctx.quadraticCurveTo(mx - 70, my - 26, mx, my)
ctx.lineTo(820, 340); ctx.lineTo(-20, 340); ctx.closePath(); ctx.fill()
for (let i = 0; i < 26; i++) {
const tx = (i * 67 + 24) % 800, ty = 292 + (i * 37) % 34, th = 20 + (i % 4) * 6
ctx.fillStyle = night ? '#0f1a13' : '#365314'
ctx.beginPath(); ctx.moveTo(tx, ty - th); ctx.lineTo(tx - 8, ty); ctx.lineTo(tx + 8, ty); ctx.closePath(); ctx.fill()
ctx.fillStyle = '#451a03'; ctx.fillRect(tx - 1.6, ty, 3.2, 6)
}
// 守方城墙（右侧大城楼）
ctx.fillStyle = night ? '#27272a' : '#78716c'; ctx.fillRect(742, 150, 62, 218)
ctx.fillStyle = night ? '#3f3f46' : '#a8a29e'
for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) ctx.fillRect(746 + c * 20 + (r % 2) * 9, 196 + r * 24, 16, 3)
ctx.fillStyle = night ? '#18181b' : '#57534e'
for (let i = 0; i < 4; i++) ctx.fillRect(740 + i * 17, 132, 12, 20)
ctx.fillRect(754, 92, 40, 42)
ctx.fillStyle = night ? '#292524' : '#7c2d12'
ctx.beginPath(); ctx.moveTo(744, 94); ctx.lineTo(774, 72); ctx.lineTo(804, 94); ctx.closePath(); ctx.fill()
ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(773, 368, 19, Math.PI, 0); ctx.fillRect(754, 368, 38, 0); ctx.fill()
ctx.fillStyle = FACTIONS[battle.defFaction].color; ctx.fillRect(772, 40, 3, 38)
ctx.beginPath(); ctx.moveTo(775, 40); ctx.lineTo(803, 49); ctx.lineTo(775, 58); ctx.closePath(); ctx.fill()
ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(FACTIONS[battle.defFaction].name, 786, 53)
// 攻方营寨旗（左侧）
ctx.strokeStyle = '#292524'; ctx.lineWidth = 3
ctx.beginPath(); ctx.moveTo(26, 368); ctx.lineTo(26, 252); ctx.stroke()
ctx.fillStyle = FACTIONS[battle.atkFaction].color
ctx.beginPath(); ctx.moveTo(26, 252); ctx.lineTo(76, 266); ctx.lineTo(26, 282); ctx.closePath(); ctx.fill()
ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.fillText(FACTIONS[battle.atkFaction].name, 43, 273)
// 地面：原野+土路+草石纹理
const gnd = ctx.createLinearGradient(0, 178, 0, 420)
if (night) { gnd.addColorStop(0, '#292524'); gnd.addColorStop(1, '#1c1917') } else { gnd.addColorStop(0, '#d6b48a'); gnd.addColorStop(0.4, '#c8a06e'); gnd.addColorStop(1, '#a87f4f') }
ctx.fillStyle = gnd; ctx.fillRect(-20, 178, 840, 252)
ctx.fillStyle = night ? 'rgba(255,255,255,.05)' : 'rgba(254,243,199,.35)'
ctx.beginPath(); ctx.ellipse(400, 310, 430, 120, 0, 0, 7); ctx.fill()
ctx.strokeStyle = night ? 'rgba(163,230,53,.25)' : 'rgba(101,163,13,.8)'; ctx.lineWidth = 1.6
for (let i = 0; i < 90; i++) {
const gx = (i * 89 + 13) % 800, gy = 196 + (i * 53) % 214
ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8); ctx.stroke()
}
ctx.fillStyle = night ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.22)'
for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse((i * 131 + 40) % 800, 200 + (i * 61) % 204, 5 + (i % 3) * 3, 2.6, 0, 0, 7); ctx.fill() }
// 箭矢
ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2
for (const a of battle.arrows) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x - a.vx * 1.15, a.y - a.vy * 1.15); ctx.stroke() }
// 单位（按y排序画纵深；武将最后画压阵）
const sorted = [...battle.units].sort((a, b2) => (a.gen ? 1 : 0) - (b2.gen ? 1 : 0) || a.y - b2.y)
let flagIdx = 0
for (const u of sorted) {
const faction = u.side === 0 ? battle.atkFaction : battle.defFaction
const color = FACTIONS[faction].color
const dark = faction === 'wei' ? '#1d4ed8' : faction === 'shu' ? '#15803d' : '#b91c1c'
const dir = u.side === 0 ? 1 : -1
const dead = u.hp <= 0
const swing = Math.sin(u.phase) * 5
const atk = u.atkAnim > 0 ? Math.sin((6 - u.atkAnim) / 6 * Math.PI) : 0
ctx.save()
ctx.translate(u.x, u.y)
if (dead) { ctx.globalAlpha = u.gen ? Math.max(0, 1 - Math.max(0,u.deadT-7) / 5) : Math.max(0, 1 - u.deadT / 12); if(!u.gen) ctx.rotate(dir * Math.min(1.35, u.deadT * 0.22)) }
// 脚下影子
ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, u.gen ? 27 : 15, u.gen ? 54 : 11, u.gen ? 8 : 3.4, 0, 0, 7); ctx.fill()
if (u.gen) {
const cavImg = faction === 'wei' || faction === 'shu' || faction === 'wu' ? cavSprite(faction) : null
if (cavImg) {
// ===== 骑将图集（Codex素材）：按势力/朝向/状态播clip，0.28倍，脚底锚点对齐 =====
const gallop2 = Math.sin(u.phase * 1.6) * 7
ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 3.4
ctx.beginPath(); ctx.moveTo(-dir * 34, 22); ctx.lineTo(-dir * 34, -118); ctx.stroke()
ctx.fillStyle = color
ctx.beginPath(); ctx.moveTo(-dir * 34, -118)
ctx.quadraticCurveTo(-dir * 34 + dir * 28, -114 + gallop2 * 0.5, -dir * 34 + dir * 52, -105 + gallop2)
ctx.quadraticCurveTo(-dir * 34 + dir * 26, -97, -dir * 34, -90); ctx.closePath(); ctx.fill()
ctx.fillStyle = '#fff'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center'
ctx.fillText(FACTIONS[faction].name, -dir * 34 + dir * 23, -99 + gallop2 * 0.4)
let clipName = 'idle'
if (dead) clipName = 'down'
else if (battle.over) clipName = (battle.over.startsWith('胜利') ? u.side===0 : u.side===1) ? 'victory' : 'idle'
else if (u.animT && u.animT > 0 && u.anim) clipName = u.anim
else if (u.moving) clipName = 'run'
const clip = CAV_CLIPS[clipName]
let fi = 0
if (clip.loop) fi = Math.floor(performance.now() / 1000 * clip.fps + u.side * 2) % clip.frames.length
else if (clipName === 'down') fi = Math.min(clip.frames.length - 1, Math.floor(u.deadT * 0.1 * clip.fps))
else if (clipName === 'victory') fi = Math.min(clip.frames.length - 1, Math.floor(performance.now() / 1000 * clip.fps) % (clip.frames.length + 6))
else fi = Math.min(clip.frames.length - 1, Math.floor((12 - (u.animT || 0)) * 0.1 * clip.fps))
const n = clip.frames[fi]
const sc2 = 0.28
ctx.save(); if (dir < 0) ctx.scale(-1, 1)
ctx.drawImage(cavImg, (n % 3) * 256, Math.floor(n / 3) * 224, 256, 224, -256 * sc2, 24 - 426 * sc2, 512 * sc2, 448 * sc2)
ctx.restore()
} else {
// ===== 武将骑马大图（图集未加载时回退手绘）=====
const gallop = Math.sin(u.phase * 1.6) * 7
// 披风（身后飘动）
ctx.fillStyle = dark
ctx.beginPath(); ctx.moveTo(-dir * 4, -70)
ctx.quadraticCurveTo(-dir * (38 + gallop), -62, -dir * (46 + gallop * 1.4), -24)
ctx.quadraticCurveTo(-dir * 22, -34, -dir * 8, -42); ctx.closePath(); ctx.fill()
// 大旗（背后）
ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 3.4
ctx.beginPath(); ctx.moveTo(-dir * 19, 6); ctx.lineTo(-dir * 19, -122); ctx.stroke()
ctx.fillStyle = color
ctx.beginPath(); ctx.moveTo(-dir * 19, -122)
ctx.quadraticCurveTo(-dir * 19 + dir * 28, -118 + gallop * 0.5, -dir * 19 + dir * 52, -109 + gallop)
ctx.quadraticCurveTo(-dir * 19 + dir * 26, -101, -dir * 19, -94); ctx.closePath(); ctx.fill()
ctx.fillStyle = '#fff'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center'
ctx.fillText(FACTIONS[faction].name, -dir * 19 + dir * 23, -103 + gallop * 0.4)
// ===== 高头大马（对标原版：流线马身/弓颈扬头/鬃毛马尾飘动/四腿关节奔腾/鞍具缰绳）=====
const coat = faction === 'shu' ? '#e8e2d6' : faction === 'wu' ? '#8a4b21' : '#3a2e28'
const coatDark = faction === 'shu' ? '#b8ab94' : faction === 'wu' ? '#5f3011' : '#1d1611'
const coatLight = faction === 'shu' ? '#faf6ec' : faction === 'wu' ? '#b06a33' : '#5b4636'
const maneC = faction === 'shu' ? '#4a3f30' : '#241207'
const bob = Math.sin(u.phase * 1.6) * 2.2 // 奔腾起伏
ctx.save(); ctx.translate(0, bob)
const X = (v: number) => dir * v
// 马尾（多股飘动，先画在身后）
ctx.lineCap = 'round'
for (let i = 0; i < 5; i++) {
ctx.strokeStyle = i % 2 ? maneC : coatDark; ctx.lineWidth = 5.5 - i * 0.7
ctx.beginPath(); ctx.moveTo(X(-40), -36 + i * 2)
ctx.bezierCurveTo(X(-56 - gallop), -26 + i * 3, X(-64 - gallop * 1.3), -4 + i * 4, X(-58 - gallop) + (i - 2) * 3, 14 + i * 3)
ctx.stroke()
}
// 马腿绘制：大腿粗→关节→小腿细→蹄，奔腾摆动
const leg = (hipX: number, ph: number, front: boolean, far: boolean) => {
const sw = Math.sin(u.phase * 1.6 + ph)
const lift = Math.max(0, Math.cos(u.phase * 1.6 + ph)) * 9
const kx = hipX + sw * (front ? 13 : 10) + (front ? 3 : -6) // 膝/飞节
const ky = 2 - lift * 0.55
const hx2 = hipX + sw * 19 + (front ? 1 : -2) // 蹄
const hy2 = 25 - lift
ctx.strokeStyle = far ? coatDark : coat; ctx.lineCap = 'round'
ctx.lineWidth = front ? 10.5 : 13 // 大腿/前臂
ctx.beginPath(); ctx.moveTo(X(hipX), -14); ctx.quadraticCurveTo(X(hipX + (front ? 2 : -5)), -4, X(kx), ky); ctx.stroke()
ctx.lineWidth = 6.2 // 小腿
ctx.beginPath(); ctx.moveTo(X(kx), ky); ctx.quadraticCurveTo(X(kx + sw * 4), (ky + hy2) / 2, X(hx2), hy2 - 3); ctx.stroke()
ctx.fillStyle = '#17120e' // 马蹄
ctx.beginPath(); ctx.ellipse(X(hx2 + 2.5), hy2 - 1.5, 5.2, 3.2, 0, 0, 7); ctx.fill()
}
leg(24, 3.6, true, true); leg(-24, 0.4, false, true) // 远侧腿（深色）
// 马身：流线躯干，圆臀、微凹背、宽胸
const bodyG = ctx.createLinearGradient(0, -46, 0, 0)
bodyG.addColorStop(0, coatLight); bodyG.addColorStop(0.45, coat); bodyG.addColorStop(1, coatDark)
ctx.fillStyle = bodyG
ctx.beginPath()
ctx.moveTo(X(-41), -30)
ctx.bezierCurveTo(X(-42), -40, X(-34), -43, X(-22), -42) // 圆臀到腰
ctx.bezierCurveTo(X(-6), -40.5, X(10), -41, X(24), -44) // 背线到鬐甲
ctx.bezierCurveTo(X(36), -42, X(43), -34, X(43), -24) // 肩/胸
ctx.bezierCurveTo(X(43), -13, X(36), -7, X(26), -6) // 胸到腹
ctx.bezierCurveTo(X(8), -3.5, X(-14), -3.5, X(-28), -7) // 腹线
ctx.bezierCurveTo(X(-39), -10, X(-42), -18, X(-41), -30) // 后腹到臀
ctx.closePath(); ctx.fill()
// 肌肉线条：肩胛/后臀/肋腹高光与暗部
ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2.4
ctx.beginPath(); ctx.arc(X(27), -22, 15, dir > 0 ? -1.15 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 1.15, dir < 0); ctx.stroke() // 肩肌
ctx.beginPath(); ctx.arc(X(-27), -23, 16, dir > 0 ? -0.7 : Math.PI - 1.4, dir > 0 ? 1.4 : Math.PI + 0.7, dir < 0); ctx.stroke() // 臀肌
ctx.strokeStyle = 'rgba(255,255,255,.30)'; ctx.lineWidth = 3.4
ctx.beginPath(); ctx.moveTo(X(-30), -39); ctx.quadraticCurveTo(X(0), -42.5, X(28), -40); ctx.stroke() // 背部高光
ctx.strokeStyle = 'rgba(0,0,0,.20)'; ctx.lineWidth = 2
for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X(4 + i * 7), -24, 13, dir > 0 ? 0.25 : Math.PI - 1.15, dir > 0 ? 1.15 : Math.PI - 0.25, dir < 0); ctx.stroke() } // 肋线
// 马颈+马头：弓颈扬起，长脸、宽额、收口鼻
ctx.fillStyle = bodyG
ctx.beginPath()
ctx.moveTo(X(14), -44) // 鬐甲
ctx.bezierCurveTo(X(28), -58, X(40), -68, X(52), -74) // 颈弓上缘到头顶
ctx.lineTo(X(61), -70) // 额
ctx.bezierCurveTo(X(68), -63, X(74), -56, X(78), -50) // 鼻梁
ctx.bezierCurveTo(X(80), -46, X(77), -42.5, X(72), -42) // 口鼻
ctx.bezierCurveTo(X(65), -41.5, X(59), -44, X(55), -49) // 下颌
ctx.bezierCurveTo(X(50), -42, X(44), -34, X(41), -25) // 喉部到胸
ctx.bezierCurveTo(X(32), -32, X(22), -38, X(14), -44)
ctx.closePath(); ctx.fill()
// 颈肌线条
ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2.2
ctx.beginPath(); ctx.moveTo(X(24), -42); ctx.bezierCurveTo(X(36), -54, X(46), -62, X(55), -66); ctx.stroke()
ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 3
ctx.beginPath(); ctx.moveTo(X(20), -45); ctx.bezierCurveTo(X(33), -58, X(44), -67, X(53), -71); ctx.stroke()
// 鬃毛（沿颈弓多股飘动）
for (let i = 0; i < 6; i++) {
const t = i / 5, mx = 52 - t * 34, my = -74 + t * 30
ctx.strokeStyle = i % 2 ? maneC : coatDark; ctx.lineWidth = 4.6 - t * 1.2; ctx.lineCap = 'round'
ctx.beginPath(); ctx.moveTo(X(mx), my)
ctx.quadraticCurveTo(X(mx - 12 - gallop * 0.8), my + 7, X(mx - 15 - gallop), my + 19 + (i % 3) * 3)
ctx.stroke()
}
// 马耳（双耳竖起）
ctx.fillStyle = coat
for (const [ex, ey, tilt] of [[50, -73, -3], [56, -74, 2]] as const) {
ctx.beginPath(); ctx.moveTo(X(ex - 3.4), ey + 2); ctx.lineTo(X(ex + tilt), ey - 11); ctx.lineTo(X(ex + 3.6), ey + 1); ctx.closePath(); ctx.fill()
ctx.fillStyle = coatDark
ctx.beginPath(); ctx.moveTo(X(ex - 1.4), ey); ctx.lineTo(X(ex + tilt), ey - 7.5); ctx.lineTo(X(ex + 1.8), ey); ctx.closePath(); ctx.fill()
ctx.fillStyle = coat
}
// 马眼（大而有神+高光）、鼻孔、嘴线
ctx.fillStyle = '#120d09'; ctx.beginPath(); ctx.ellipse(X(60), -63, 3.1, 3.7, 0, 0, 7); ctx.fill()
ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(61.2), -64.6, 1.15, 0, 7); ctx.fill()
ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.7
ctx.beginPath(); ctx.moveTo(X(55), -67); ctx.quadraticCurveTo(X(60), -69, X(65), -66.5); ctx.stroke() // 眉骨
ctx.fillStyle = '#1d130c'; ctx.beginPath(); ctx.ellipse(X(75), -47.5, 2.7, 3.6, dir * 0.5, 0, 7); ctx.fill() // 鼻孔
ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.8
ctx.beginPath(); ctx.moveTo(X(71), -42.6); ctx.quadraticCurveTo(X(66), -41.6, X(61), -43.4); ctx.stroke() // 嘴线
ctx.beginPath(); ctx.arc(X(56), -50, 7.5, dir > 0 ? 0.3 : Math.PI - 1.7, dir > 0 ? 1.7 : Math.PI - 0.3, dir < 0); ctx.stroke() // 腮颌
leg(31, 5.7, true, false); leg(-31, 2.5, false, false) // 近侧腿
// 鞍具：鞍布（势力色金边）+皮鞍+肚带+镫
ctx.fillStyle = color
ctx.beginPath(); ctx.moveTo(X(-19), -41); ctx.lineTo(X(17), -41); ctx.lineTo(X(14), -22); ctx.quadraticCurveTo(X(-2), -18, X(-16), -22); ctx.closePath(); ctx.fill()
ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.4; ctx.stroke()
ctx.fillStyle = '#5b3413'
ctx.beginPath(); ctx.ellipse(X(-1), -43, 15, 6, 0, 0, 7); ctx.fill() // 鞍座
ctx.fillStyle = '#7c4a1e'; ctx.beginPath(); ctx.ellipse(X(-1), -45, 11.5, 4.4, 0, 0, 7); ctx.fill()
ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(X(11), -46, 3, 0, 7); ctx.fill() // 鞍头金饰
ctx.strokeStyle = '#3f2410'; ctx.lineWidth = 4
ctx.beginPath(); ctx.moveTo(X(4), -38); ctx.lineTo(X(5), -9); ctx.stroke() // 肚带
ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(X(0), -40); ctx.lineTo(X(7), -20); ctx.stroke() // 镫带
ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 2.4
ctx.beginPath(); ctx.moveTo(X(3.5), -20); ctx.lineTo(X(10.5), -20); ctx.lineTo(X(9), -14.5); ctx.lineTo(X(5), -14.5); ctx.closePath(); ctx.stroke() // 马镫
// 胸带+缰绳（衔铁到武将手）
ctx.strokeStyle = '#3f2410'; ctx.lineWidth = 3.4
ctx.beginPath(); ctx.moveTo(X(12), -42); ctx.quadraticCurveTo(X(34), -34, X(41), -20); ctx.stroke()
ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(X(33), -30, 3.2, 0, 7); ctx.fill()
ctx.strokeStyle = '#2b1a0c'; ctx.lineWidth = 2.2
ctx.beginPath(); ctx.moveTo(X(68), -45); ctx.quadraticCurveTo(X(44), -52, X(13), -62); ctx.stroke() // 缰绳
ctx.beginPath(); ctx.moveTo(X(62), -52); ctx.quadraticCurveTo(X(40), -58, X(13), -62); ctx.stroke() // 头络
ctx.restore()
// 武将身（金边铠甲）
ctx.fillStyle = color
ctx.beginPath(); ctx.roundRect(-11, -78, 22, 33, 7); ctx.fill()
ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.6; ctx.stroke()
ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-11, -56, 22, 5)
ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -66, 4.6, 0, 7); ctx.fill() // 护心镜
// 腿踩镫
ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 6
ctx.beginPath(); ctx.moveTo(dir * 2, -48); ctx.lineTo(dir * 8, -20); ctx.stroke() // 腿垂到镫
// 头+盔+盔缨
ctx.fillStyle = '#fcd9b8'; ctx.beginPath(); ctx.arc(0, -88, 10.5, 0, 7); ctx.fill()
ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -91, 11.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill()
ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -91, 11.4, Math.PI, 0); ctx.stroke()
ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4
ctx.beginPath(); ctx.moveTo(0, -102); ctx.quadraticCurveTo(-dir * 9, -112, -dir * (15 + gallop * 0.5), -104); ctx.stroke()
// 长武器（关刀/枪/剑）挥砍
const ang = -1.15 + atk * 2.0
const hx = dir * 12, hy = -66
ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4
ctx.beginPath(); ctx.moveTo(hx - Math.cos(ang) * 22 * dir, hy - Math.sin(ang) * 22)
ctx.lineTo(hx + Math.cos(ang) * 46 * dir, hy + Math.sin(ang) * 46); ctx.stroke()
ctx.fillStyle = '#e5e7eb'
const tx2 = hx + Math.cos(ang) * 46 * dir, ty2 = hy + Math.sin(ang) * 46
ctx.beginPath(); ctx.moveTo(tx2, ty2)
ctx.lineTo(tx2 + Math.cos(ang - 0.5) * 17 * dir, ty2 + Math.sin(ang - 0.5) * 17)
ctx.lineTo(tx2 + Math.cos(ang + 0.28) * 10 * dir, ty2 + Math.sin(ang + 0.28) * 10); ctx.closePath(); ctx.fill()
if (atk > 0.25) { // 挥砍弧光
ctx.strokeStyle = `rgba(165,243,252,${atk * 0.7})`; ctx.lineWidth = 4
ctx.beginPath(); ctx.arc(hx, hy, 50, dir > 0 ? -0.85 : Math.PI - 0.55, dir > 0 ? 0.55 : Math.PI + 0.85, dir < 0); ctx.stroke()
}
}
} else {
// ===== 像素小兵（方块头盔甲武器，纯fillRect保手机流畅；越靠前越大） =====
flagIdx++
const isFlag = flagIdx % 15 === 0
const sc = 0.78 + Math.max(0, Math.min(1, (u.y - 190) / 220)) * 0.5
const legSwing = Math.round(Math.sin(u.phase) * 3 * sc)
if (u.stype === '骑兵') {
// 马：方块马身/马头/四腿/尾
ctx.fillStyle = '#57534e'
ctx.fillRect(-11 * sc, -9 * sc, 22 * sc, 8 * sc)
ctx.fillRect(dir > 0 ? 9 * sc : -16 * sc, -15 * sc, 7 * sc, 7 * sc)
ctx.fillRect(dir > 0 ? 14 * sc : -17 * sc, -18 * sc, 3 * sc, 4 * sc)
ctx.fillStyle = '#292524'
ctx.fillRect(-dir * 13 * sc - 2 * sc, -10 * sc, 3 * sc, 10 * sc)
for (const lx of [-9, -4, 5, 9]) ctx.fillRect((lx + (lx % 2 ? legSwing / sc : -legSwing / sc)) * sc, -2 * sc, 3 * sc, 11 * sc)
ctx.fillStyle = color; ctx.fillRect(-6 * sc, -12 * sc, 12 * sc, 4 * sc)
}
const by = u.stype === '骑兵' ? -26 * sc : -13 * sc
if (u.stype !== '骑兵') {
ctx.fillStyle = '#1f2937'
ctx.fillRect(-4 * sc + legSwing, -2 * sc, 3.4 * sc, 11 * sc)
ctx.fillRect(1 * sc - legSwing, -2 * sc, 3.4 * sc, 11 * sc)
}
// 甲身：势力色方块+深色下摆+金腰带+护心
ctx.fillStyle = color; ctx.fillRect(-6 * sc, by, 12 * sc, 14 * sc)
ctx.fillStyle = dark; ctx.fillRect(-6 * sc, by + 10 * sc, 12 * sc, 4 * sc)
ctx.fillStyle = '#fbbf24'; ctx.fillRect(-6 * sc, by + 8 * sc, 12 * sc, 2 * sc)
ctx.fillRect(-2 * sc, by + 3 * sc, 4 * sc, 4 * sc)
// 方块头+盔+红缨
ctx.fillStyle = '#fcd9b8'; ctx.fillRect(-4 * sc, by - 8 * sc, 8 * sc, 8 * sc)
ctx.fillStyle = dark; ctx.fillRect(-5 * sc, by - 11 * sc, 10 * sc, 5 * sc)
ctx.fillStyle = '#ef4444'; ctx.fillRect(-1.4 * sc, by - 15 * sc, 2.8 * sc, 5 * sc)
if (isFlag) {
ctx.fillStyle = '#292524'; ctx.fillRect(-dir * 8 * sc - 1, by - 30 * sc, 2.4, 42 * sc)
ctx.fillStyle = color
ctx.beginPath(); ctx.moveTo(-dir * 8 * sc, by - 30 * sc); ctx.lineTo(-dir * 8 * sc + dir * 20 * sc, by - 25 * sc); ctx.lineTo(-dir * 8 * sc, by - 19 * sc); ctx.closePath(); ctx.fill()
}
// 武器
const jab = atk * 6 * sc
if (u.stype === '弓兵') {
ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.4 * sc
ctx.beginPath(); ctx.arc(dir * 9 * sc, by + 6 * sc, 10 * sc, -1.3, 1.3, dir < 0); ctx.stroke()
ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1
ctx.beginPath(); ctx.moveTo(dir * 12 * sc, by - 3 * sc); ctx.lineTo(dir * 12 * sc, by + 15 * sc); ctx.stroke()
} else {
// 长枪斜指前方+枪尖，步兵带盾
ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4 * sc; ctx.lineCap = 'round'
ctx.beginPath(); ctx.moveTo(dir * 4 * sc, by + 8 * sc); ctx.lineTo(dir * (24 * sc + jab), by - 2 * sc); ctx.stroke()
ctx.fillStyle = '#e5e7eb'
ctx.beginPath(); ctx.moveTo(dir * (24 * sc + jab), by - 5 * sc); ctx.lineTo(dir * (31 * sc + jab), by - 2 * sc); ctx.lineTo(dir * (24 * sc + jab), by + 1 * sc); ctx.closePath(); ctx.fill()
if (u.stype === '步兵') {
ctx.fillStyle = dark; ctx.fillRect(dir > 0 ? 4 * sc : -11 * sc, by + 2 * sc, 7 * sc, 12 * sc)
ctx.fillStyle = '#fbbf24'; ctx.fillRect(dir > 0 ? 4 * sc : -11 * sc, by + 2 * sc, 7 * sc, 2 * sc)
}
}
}
ctx.restore()
if (u.gen && !dead) {
ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center'
ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.75)'
ctx.strokeText(u.name || '', u.x, u.y - 134)
ctx.fillStyle = '#ffffff'; ctx.fillText(u.name || '', u.x, u.y - 134)
ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(u.x - 36, u.y - 129, 72, 8)
ctx.fillStyle = '#22c55e'; ctx.fillRect(u.x - 36, u.y - 129, 72 * Math.max(0, u.hp) / u.maxHp, 8)
ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1; ctx.strokeRect(u.x - 36, u.y - 129, 72, 8)
}
}
// ===== 全屏技能特效 =====
for (const f of battle.fx || []) {
const a = Math.max(0, Math.min(1, f.t / (f.maxT * 0.55)))
ctx.save(); ctx.globalAlpha = a
if (f.kind === 'dragon') {
// 炎龙：火球龙头+蛇形火身横扫全屏
for (let i = 0; i < 26; i++) {
const dx = f.x - f.dir * i * 17, dy = f.y + Math.sin(i * 0.62 + f.t * 0.7) * 26 - i * 1.1
const r = Math.max(4, 27 - i * 0.85)
const grad = ctx.createRadialGradient(dx, dy, 1, dx, dy, r)
grad.addColorStop(0, 'rgba(254,249,195,.98)'); grad.addColorStop(0.45, 'rgba(249,115,22,.92)'); grad.addColorStop(1, 'rgba(220,38,38,0)')
ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill()
}
ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(f.x + f.dir * 8, f.y - 6, 5, 0, 7); ctx.fill()
ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(f.x + f.dir * 10, f.y - 6, 2.6, 0, 7); ctx.fill()
ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4; ctx.lineCap = 'round'
ctx.beginPath(); ctx.moveTo(f.x - f.dir * 4, f.y - 20); ctx.quadraticCurveTo(f.x - f.dir * 22, f.y - 40, f.x - f.dir * 38, f.y - 30); ctx.stroke()
} else if (f.kind === 'bolt') {
// 五雷轰顶：锯齿闪电劈到地面+落点爆光
ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4.5; ctx.shadowColor = '#facc15'; ctx.shadowBlur = 16
ctx.beginPath(); let bx = f.x; ctx.moveTo(bx, -6)
for (let y = 36; y < 372; y += 42) { bx += (Math.random() - 0.5) * 44; ctx.lineTo(bx, y) }
ctx.stroke(); ctx.shadowBlur = 0
const grad = ctx.createRadialGradient(bx, 376, 2, bx, 376, 46)
grad.addColorStop(0, 'rgba(254,249,195,.95)'); grad.addColorStop(1, 'rgba(250,204,21,0)')
ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(bx, 376, 46, 0, 7); ctx.fill()
} else if (f.kind === 'slash') {
// 半月斩：青色月牙弧光
ctx.strokeStyle = f.color; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.shadowColor = f.color; ctx.shadowBlur = 18
ctx.beginPath(); ctx.arc(f.x, f.y, 58, f.dir > 0 ? -1.25 : Math.PI - 1.05, f.dir > 0 ? 1.05 : Math.PI + 1.25, f.dir < 0); ctx.stroke()
ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4
ctx.beginPath(); ctx.arc(f.x, f.y, 58, f.dir > 0 ? -1.05 : Math.PI - 0.85, f.dir > 0 ? 0.85 : Math.PI + 1.05, f.dir < 0); ctx.stroke()
ctx.shadowBlur = 0
} else if (f.kind === 'pillar') {
// 八面火：火柱冲天
const grad = ctx.createLinearGradient(0, 380, 0, 130)
grad.addColorStop(0, 'rgba(220,38,38,.95)'); grad.addColorStop(0.55, 'rgba(249,115,22,.9)'); grad.addColorStop(1, 'rgba(254,240,138,0)')
ctx.fillStyle = grad
ctx.beginPath(); ctx.moveTo(f.x - 19, 384)
ctx.quadraticCurveTo(f.x - 12, 250, f.x + Math.sin(f.t * 1.3 + f.x) * 9, 138)
ctx.quadraticCurveTo(f.x + 13, 252, f.x + 19, 384); ctx.closePath(); ctx.fill()
} else if (f.kind === 'rain') {
// 落月弓：箭雨倾泻
ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6
for (let i = 0; i < 46; i++) {
const rx = f.x + ((i * 53 + f.t * 31) % 460) - 230, ry = 30 + ((i * 97 + (30 - f.t) * 42) % 330)
ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - f.dir * 13, ry - 19); ctx.stroke()
}
}
ctx.restore()
}
// 粒子
for (const pt of battle.particles) {
ctx.globalAlpha = Math.max(0, pt.t / pt.maxT)
ctx.fillStyle = pt.color
ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 7); ctx.fill()
}
ctx.globalAlpha = 1
ctx.restore()
// 闪光
if (battle.flash > 0.02) { ctx.fillStyle = `rgba(255,251,235,${battle.flash})`; ctx.fillRect(0, 0, 800, 420) }
// 技能名大字横幅
if (battle.banner) {
const a = Math.min(1, battle.banner.t / 7)
ctx.globalAlpha = a
ctx.fillStyle = 'rgba(0,0,0,.58)'; ctx.fillRect(0, 26, 800, 74)
ctx.fillStyle = battle.banner.color; ctx.fillRect(0, 26, 800, 4); ctx.fillRect(0, 96, 800, 4)
ctx.font = 'bold 52px "STKaiti","KaiTi",serif'; ctx.textAlign = 'center'
ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.9)'
ctx.strokeText(battle.banner.text, 400, 82)
ctx.fillStyle = '#fff7ed'; ctx.fillText(battle.banner.text, 400, 82)
ctx.globalAlpha = 1
}
}, [battle])

function castSkill(tier: 1 | 2 | 3) {
const b = battleRef.current; if (!b || b.over) return
const cost = tier === 1 ? 30 : tier === 2 ? 60 : 100
if (b.energy < cost) return
const myGen = b.units.find(u => u.side === 0 && u.gen && u.hp > 0); if (!myGen) return
const res = applySkill(b.units, 0, myGen, tier)
setBattle({ ...b, units: res.units, particles: [...b.particles, ...res.particles], fx: [...(b.fx || []), ...res.fx], shake: res.shake, flash: res.flash, banner: res.banner, energy: b.energy - cost, log: `${myGen.name}发动「${skillName(myGen, tier)}」！` })
}

function endTurn() {
if (!player || battle) return
const income = myCities.reduce((s, c) => s + c.dev * 40, 0)
setGold(g => g + income); setTurn(t => t + 1)
// 敌方成长：兵力恢复
setGenerals(gs => gs.map(g => ({...g, troops: Math.min(220, g.troops + (g.faction === player? (settings.difficulty === 'easy' ? 10 : 6): (settings.difficulty === 'hard' ? 22 : settings.difficulty === 'easy' ? 8 : 14))), hp: 100})))
setMsg(`第${turn + 1}回合：税收+${income}金。敌军也在扩军，抓紧进攻。`)
}

const selCity = sel? cityById[sel]: null
const attackTargets = selCity && player && selCity.owner === player? selCity.links.map(id => cityById[id]).filter(c => c.owner!== player): []

return (
<div className="min-h-full bg-amber-50 p-3 pb-28 md:p-6 md:pb-6 max-w-5xl mx-auto" style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}>
{screen !== 'game' || !player ? (
<div className="max-w-2xl mx-auto">
{screen === 'menu' && (
<div className="rounded-3xl bg-stone-900 text-amber-50 shadow-2xl px-5 py-8 md:py-12 mt-2" style={{ background: 'linear-gradient(170deg,#292524,#1c1917 55%,#44403c)' }}>
<div className="text-center text-amber-500 font-bold tracking-[0.5em] text-sm">群 雄 逐 鹿 · 天 下 一 统</div>
<h1 className="text-center text-5xl md:text-6xl font-black tracking-widest mt-3 text-amber-100" style={{ textShadow: '0 3px 0 #92400e, 0 6px 18px rgba(0,0,0,.6)' }}>三国群英传</h1>
<div className="text-center text-amber-400/90 font-bold mt-2">网 页 版</div>
<div className="mt-8 space-y-3 max-w-sm mx-auto">
<button type="button" onClick={() => { beep(660); setScreen('scenario') }} className="w-full min-h-[60px] py-4 rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-2xl font-black tracking-widest shadow touch-manipulation active:scale-[.98] border border-amber-500/60">开始游戏</button>
<button type="button" onClick={loadSave} disabled={!saveInfo} className="w-full min-h-[60px] py-4 rounded-xl bg-stone-700 hover:bg-stone-600 text-white text-2xl font-black tracking-widest shadow touch-manipulation active:scale-[.98] disabled:opacity-40 border border-stone-500/60">读取进度{saveInfo && <span className="block text-xs font-normal tracking-normal text-amber-200 mt-1">{saveInfo.scenario} · {saveInfo.lord} · 第{saveInfo.turn}回合 · {saveInfo.cities}城</span>}</button>
<button type="button" onClick={() => { beep(520); setScreen('gallery') }} className="w-full min-h-[60px] py-4 rounded-xl bg-stone-700 hover:bg-stone-600 text-white text-2xl font-black tracking-widest shadow touch-manipulation active:scale-[.98] border border-stone-500/60">武将图鉴</button>
<button type="button" onClick={() => { beep(520); setScreen('settings') }} className="w-full min-h-[60px] py-4 rounded-xl bg-stone-700 hover:bg-stone-600 text-white text-2xl font-black tracking-widest shadow touch-manipulation active:scale-[.98] border border-stone-500/60">设定</button>
<a href="/" className="block w-full min-h-[60px] py-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-2xl font-black tracking-widest shadow text-center touch-manipulation active:scale-[.98] border border-stone-600/60">退出游戏</a>
</div>
<p className="text-center text-stone-400 text-xs mt-8">内政 → 出征 → 横版战斗放武将技 → 占城统一 · 进度自动保存</p>
</div>
)}
{screen === 'scenario' && (
<div className="mt-2">
<div className="flex items-center gap-3"><button type="button" onClick={goMenu} className="px-4 py-2.5 rounded-lg bg-white border font-bold touch-manipulation active:scale-95">← 返回</button><h2 className="text-2xl md:text-3xl font-black text-amber-900">选择剧本</h2></div>
<div className="space-y-3 mt-4">
{SCENARIOS.map(sc => (
<button type="button" key={sc.id} onClick={() => { beep(660); setScenario(sc); setScreen('lord') }} className="w-full text-left rounded-2xl bg-stone-900 text-amber-50 p-5 shadow touch-manipulation active:scale-[.99] border border-amber-800/50">
<div className="flex items-baseline gap-3 flex-wrap"><span className="text-3xl font-black tracking-wide">{sc.name}</span><span className="text-amber-400 font-bold">{sc.year}年</span><span className="text-stone-400 text-sm">{sc.forces.length}位君主可选</span></div>
<div className="text-stone-300 mt-1.5">{sc.desc}</div>
<div className="flex gap-1.5 flex-wrap mt-3">{sc.forces.map(f => <span key={f.id} className="px-2 py-1 rounded-md text-white text-xs font-black" style={{ background: FACTIONS[f.id].color }}>{f.lord} {f.cities.length}城</span>)}</div>
</button>
))}
</div>
</div>
)}
{screen === 'lord' && (
<div className="mt-2">
<div className="flex items-center gap-3"><button type="button" onClick={() => setScreen('scenario')} className="px-4 py-2.5 rounded-lg bg-white border font-bold touch-manipulation active:scale-95">← 返回</button><h2 className="text-2xl md:text-3xl font-black text-amber-900">选择君主</h2><span className="text-amber-800 font-bold">{scenario.name} · {scenario.year}年</span></div>
<div className="grid md:grid-cols-2 gap-3 mt-4">
{scenario.forces.map(f => { const gens = INIT_GENERALS.filter(g => g.faction !== 'free' && f.cities.includes(g.city)); const stars = f.cities.length >= 10 ? '★☆☆☆☆ 开局简单' : f.cities.length >= 6 ? '★★☆☆☆' : f.cities.length >= 3 ? '★★★☆☆' : f.cities.length >= 2 ? '★★★★☆' : '★★★★★ 地狱开局'
return (
<button type="button" key={f.id} onClick={() => startScenario(scenario, f)} className="rounded-2xl p-5 text-left text-white shadow touch-manipulation active:scale-[.98]" style={{ background: FACTIONS[f.id].color }}>
<div className="flex items-baseline justify-between gap-2"><span className="text-4xl font-black">{f.lord}</span><span className="font-black text-lg">{FACTIONS[f.id].name} · {f.cities.length}城</span></div>
<div className="mt-1 font-bold opacity-95">{f.desc}</div>
<div className="text-sm mt-2 opacity-90">武将：{gens.slice(0, 8).map(g => g.name).join('、')}{gens.length > 8 ? ` 等${gens.length}人` : ''}</div>
<div className="text-sm mt-2 font-bold text-amber-100">{stars}</div>
</button>) })}
</div>
</div>
)}
{screen === 'settings' && (
<div className="mt-2">
<div className="flex items-center gap-3"><button type="button" onClick={goMenu} className="px-4 py-2.5 rounded-lg bg-white border font-bold touch-manipulation active:scale-95">← 返回</button><h2 className="text-2xl md:text-3xl font-black text-amber-900">设定</h2></div>
<div className="bg-white rounded-2xl border shadow p-5 mt-4 space-y-6">
<div>
<div className="font-black text-lg">音效</div>
<button type="button" onClick={() => setSettings(s => ({ ...s, sound: !s.sound }))} className={`mt-2 min-h-[52px] px-6 py-3 rounded-xl font-black text-white touch-manipulation active:scale-95 ${settings.sound ? 'bg-green-600' : 'bg-stone-400'}`}>{settings.sound ? '音效：开' : '音效：关'}</button>
</div>
<div>
<div className="font-black text-lg">难度<span className="text-sm font-normal text-stone-500 ml-2">影响开局金钱与敌军成长</span></div>
<div className="grid grid-cols-3 gap-2 mt-2">
{([['easy', '简单'], ['normal', '普通'], ['hard', '困难']] as const).map(([v, label]) => (
<button type="button" key={v} onClick={() => setSettings(s => ({ ...s, difficulty: v }))} className={`min-h-[52px] py-3 rounded-xl font-black touch-manipulation active:scale-95 ${settings.difficulty === v ? 'bg-amber-700 text-white' : 'bg-stone-100 border'}`}>{label}</button>
))}
</div>
</div>
<div>
<div className="font-black text-lg">战斗速度</div>
<div className="grid grid-cols-3 gap-2 mt-2">
{([['slow', '慢'], ['normal', '普通'], ['fast', '快']] as const).map(([v, label]) => (
<button type="button" key={v} onClick={() => setSettings(s => ({ ...s, speed: v }))} className={`min-h-[52px] py-3 rounded-xl font-black touch-manipulation active:scale-95 ${settings.speed === v ? 'bg-amber-700 text-white' : 'bg-stone-100 border'}`}>{label}</button>
))}
</div>
</div>
<p className="text-sm text-stone-500">设定自动保存，下次打开游戏仍然有效。</p>
</div>
</div>
)}
{screen === 'gallery' && (
<div className="mt-2">
<div className="flex items-center gap-3"><button type="button" onClick={goMenu} className="px-4 py-2.5 rounded-lg bg-white border font-bold touch-manipulation active:scale-95">← 返回</button><h2 className="text-2xl md:text-3xl font-black text-amber-900">武将图鉴</h2><span className="text-amber-800 font-bold">共{INIT_GENERALS.length}人</span></div>
<div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-4">
{[...INIT_GENERALS].sort((a, b) => b.force + b.intel - a.force - a.intel).map(g => (
<div key={g.id} className="bg-white rounded-xl border shadow-sm p-3">
<div className="flex items-baseline justify-between"><span className="font-black text-lg">{g.name}</span><span className="text-[11px] px-1.5 py-0.5 rounded font-bold text-white" style={{ background: g.faction === 'free' ? '#a8a29e' : FACTIONS[g.faction].color }}>{g.faction === 'free' ? '在野' : FACTIONS[g.faction].name}</span></div>
<div className="text-sm mt-1">武<b>{g.force}</b> 智<b>{g.intel}</b> · {g.type}</div>
<div className="text-xs text-amber-800 font-bold mt-0.5">「{g.skill}」</div>
</div>
))}
</div>
</div>
)}
</div>
) : (
<>
<div className="flex items-center justify-between flex-wrap gap-2">
<h1 className="text-2xl md:text-3xl font-black text-amber-900">三国群英传 · {scenario.name}</h1>
<div className="flex gap-2">
<button type="button" onClick={goMenu} className="px-3 py-2 rounded-lg bg-white border text-sm font-bold touch-manipulation active:scale-95">主菜单</button>
<button type="button" onClick={reset} className="px-3 py-2 rounded-lg bg-white border text-sm touch-manipulation active:scale-95">重开一局</button>
</div>
</div>
<div className="flex gap-2 mt-4 flex-wrap text-sm font-bold">
<span className="px-3 py-2 rounded-lg text-white" style={{ background: FACTIONS[player].color}}>{FACTIONS[player].name} · {lordName || FACTIONS[player].lord}</span>
<span className="px-3 py-2 rounded-lg bg-white border">回合 {turn}</span>
<span className="px-3 py-2 rounded-lg bg-white border">金钱 {gold}</span>
<span className="px-3 py-2 rounded-lg bg-white border">城池 {myCities.length}/{cities.length}</span>
<button type="button" onClick={endTurn} disabled={!!battle &&!battle.over} className="px-4 py-2 rounded-lg bg-amber-700 text-white disabled:opacity-40">结束回合</button>
</div>
<div className="mt-2 px-3 py-2 rounded-lg bg-white border text-sm">{won? '天下统一！你就是新的霸主。': lost? '城池尽失……重开一局再战。': msg}</div>

{battle? (
<div className="mt-3">
{(() => { const mg = battle.units.find(u => u.side === 0 && u.gen); const eg = battle.units.find(u => u.side === 1 && u.gen)
const cnt = (s: 0 | 1) => battle.units.filter(u => u.side === s && u.hp > 0 && !u.gen).length
return (
<div className="rounded-t-2xl bg-stone-900 text-white px-3 py-2.5 flex items-stretch gap-2">
<div className="flex-1 min-w-0">
<div className="flex items-baseline gap-1.5"><span className="font-black text-lg truncate">{mg?.name || '—'}</span><span className="text-[11px] px-1.5 py-0.5 rounded font-bold" style={{ background: FACTIONS[battle.atkFaction].color }}>{FACTIONS[battle.atkFaction].name}</span><span className="text-xs text-stone-300">兵{cnt(0)} 将{battle.atkQueue.length}</span></div>
<div className="h-2.5 mt-1 rounded-full bg-stone-700 overflow-hidden"><div className="h-full bg-green-500 transition-all" style={{ width: `${mg ? Math.max(0, mg.hp) / mg.maxHp * 100 : 0}%` }} /></div>
<div className="h-2 mt-1 rounded-full bg-stone-700 overflow-hidden"><div className="h-full bg-orange-500 transition-all" style={{ width: `${battle.energy}%` }} /></div>
</div>
<div className="self-center font-black text-2xl text-amber-400 italic px-1">VS</div>
<div className="flex-1 min-w-0 text-right">
<div className="flex items-baseline gap-1.5 justify-end"><span className="text-xs text-stone-300">将{battle.defQueue.length} 兵{cnt(1)}</span><span className="text-[11px] px-1.5 py-0.5 rounded font-bold" style={{ background: FACTIONS[battle.defFaction].color }}>{FACTIONS[battle.defFaction].name}</span><span className="font-black text-lg truncate">{eg?.name || '—'}</span></div>
<div className="h-2.5 mt-1 rounded-full bg-stone-700 overflow-hidden"><div className="h-full bg-green-500 transition-all ml-auto" style={{ width: `${eg ? Math.max(0, eg.hp) / eg.maxHp * 100 : 0}%` }} /></div>
<div className="h-2 mt-1 rounded-full bg-stone-700 overflow-hidden"><div className="h-full bg-orange-500 transition-all ml-auto" style={{ width: `${battle.enemyEnergy}%` }} /></div>
</div>
</div>) })()}
<canvas ref={canvasRef} width={800} height={420} className="w-full rounded-b-2xl border shadow pointer-events-none" />
<p className="text-sm mt-1.5 font-bold">{battle.log}<span className="text-xs text-stone-500 font-normal">（绿条武将血 · 橙条技力 {Math.floor(battle.energy)}/100）</span></p>
{battle.over? (
<button type="button" onClick={() => setBattle(null)} className="mt-2 w-full py-4 rounded-xl bg-amber-700 text-white text-lg font-black">{battle.over} · 返回大地图</button>
): (
<div className="grid grid-cols-3 gap-2 mt-2">
{([1, 2, 3] as const).map(tier => { const mg = battle.units.find(u => u.side === 0 && u.gen && u.hp > 0); const cost = tier === 1 ? 30 : tier === 2 ? 60 : 100
return <button type="button" key={tier} onClick={() => castSkill(tier)} disabled={battle.energy < cost} className={`min-h-[68px] py-3 rounded-xl text-white font-black touch-manipulation active:scale-[.97] disabled:opacity-40 ${tier === 1 ? 'bg-amber-600 text-base' : tier === 2 ? 'bg-orange-600 text-lg' : 'bg-red-600 text-xl'}`}>{mg ? skillName(mg, tier) : '武将技'}<span className="block text-xs font-normal">{tier === 1 ? '小技' : tier === 2 ? '大技' : '必杀'} · {cost}技力</span></button> })}</div>
)}
</div>
): (
<>
<div className="relative mt-3 rounded-2xl border shadow overflow-hidden" style={{ height: 600, background: 'linear-gradient(160deg,#bae6fd,#e0f2fe 55%,#a5f3fc)'}}>
<svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
<path d="M6,34 L10,26 L16,20 L24,17 L32,15 L38,11 L46,12 L52,9 L58,11 L64,8 L70,10 L74,6 L80,4 L87,3 L93,5 L95,9 L91,13 L89,18 L87,24 L84,28 L86,33 L83,37 L85,42 L82,47 L84,53 L82,60 L84,66 L81,72 L77,77 L73,82 L68,87 L63,91 L57,92 L52,95 L47,92 L43,88 L39,85 L35,83 L31,80 L27,78 L23,74 L20,69 L17,63 L15,55 L13,47 L10,40 Z" fill="#fde68a" stroke="#b45309" strokeWidth="0.7" strokeLinejoin="round" opacity="0.95" />
<path d="M82,84 L86,82 L87,86 L84,89 L82,87 Z" fill="#fde68a" stroke="#b45309" strokeWidth="0.5" />
<ellipse cx="62" cy="96" rx="3" ry="2" fill="#fde68a" stroke="#b45309" strokeWidth="0.5" />
<polyline points="24,26 34,28 44,30 54,30 64,32 74,36 80,42" fill="none" stroke="#38bdf8" strokeWidth="1.1" opacity="0.75" />
<polyline points="20,60 32,59 42,60 52,58 62,56 72,54 82,52" fill="none" stroke="#38bdf8" strokeWidth="1.1" opacity="0.75" />
{cities.flatMap(c => c.links.filter(l => c.id < l).map(l => (
<line key={c.id + l} x1={c.x} y1={c.y} x2={cityById[l].x} y2={cityById[l].y} stroke="#92400e" strokeWidth="0.45" strokeDasharray="1.6 1.1" opacity="0.55" />
)))}
</svg>
<div className="absolute top-2 left-2 flex gap-1.5 text-[11px] font-black pointer-events-none z-30">
{(Object.keys(FACTIONS) as OwnerId[]).filter(f => cities.some(c => c.owner === f)).map(f => (
<span key={f} className="px-2 py-1 rounded-md text-white shadow" style={{ background: FACTIONS[f].color }}>{FACTIONS[f].name} {cities.filter(c => c.owner === f).length}城</span>
))}
</div>
{cities.map(c => (
<button type="button" key={c.id} onClick={() => selectCity(c.id)} aria-label={`选中${c.name}`}
className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg px-1 text-white font-black shadow border-2 touch-manipulation active:scale-95 ${sel === c.id? 'border-black scale-125 z-20': 'border-white/80 z-10'}`}
style={{ left: `${c.x}%`, top: `${c.y}%`, background: FACTIONS[c.owner].color, fontSize: 11, minWidth: 42, minHeight: 38, paddingTop: 3, paddingBottom: 3, lineHeight: 1.15}}>
{c.name}
<span className="block text-[9px] font-normal opacity-90">{FACTIONS[c.owner].name}</span>
</button>
))}
</div>

<div className="mt-3 bg-white rounded-2xl border p-3">
<div className="font-black text-sm mb-2">点城池（地图点不准就点这里）</div>
<div className="grid grid-cols-4 md:grid-cols-5 gap-1.5">
{cities.map(c => (
<button type="button" key={'list-' + c.id} onClick={() => selectCity(c.id)} className={`min-h-[46px] rounded-xl text-white font-black text-sm touch-manipulation active:scale-[.97] border-2 ${sel === c.id ? 'border-black' : 'border-transparent'}`} style={{ background: FACTIONS[c.owner].color }}>{c.name}<span className="block text-[10px] font-normal">{FACTIONS[c.owner].name}{player && c.owner === player ? ' · 自家' : ''}</span></button>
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
