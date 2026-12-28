'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Circle, Loader2, RotateCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import { newClientRequestId, reliableJsonPost } from '@/lib/reliable-fetch'

type ExerciseSet = { id: string; exerciseType: string; value: number | null; count: number; calories: number | null; recordedAt: string }
type ExerciseRecord = { id: string; date: string; pushups: number | null; sets: ExerciseSet[] }
type PlanItem = { type: string; name: string; sets: number; reps: number; unit?: '次' | '秒' | '分钟' | '拳'; note?: string; since?: string }
type PlanDay = { title: string; focus: string; items: PlanItem[]; rest?: string }

const simplePlan: PlanDay[] = [
  { title: '周一', focus: '胸肌 + 二头肌', items: [
    { type: 'pushups', name: '俯卧撑', sets: 2, reps: 5 },
    { type: 'dumbbellFloorPress10', name: '哑铃地板卧推（双手各 10kg）', sets: 2, reps: 8 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周二', focus: '背部 + 二头肌', items: [
    { type: 'pullups', name: '引体向上', sets: 2, reps: 3 },
    { type: 'oneArmDumbbellRow5', name: '单臂哑铃划船（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'hammerCurl5', name: '锤式弯举（5kg）', sets: 1, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周三', focus: '核心 + 手臂', items: [
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'lateralRaise10', name: '哑铃侧平举（双手各 10kg）', sets: 1, reps: 5 },
    { type: 'deadBug', name: '死虫式', sets: 2, reps: 6, note: '每侧' },
    { type: 'gluteBridge', name: '臀桥', sets: 2, reps: 10 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周四', focus: '肩部 + 核心', items: [
    { type: 'seatedDumbbellPress5', name: '坐姿哑铃推举（双手各 5kg）', sets: 2, reps: 8 },
    { type: 'lateralRaise5', name: '哑铃侧平举（双手各 5kg）', sets: 2, reps: 8 },
    { type: 'seatedReverseFly5', name: '坐姿反向飞鸟（双手各 5kg）', sets: 1, reps: 8 },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 15, unit: '秒' },
    { type: 'deadBug', name: '死虫式', sets: 1, reps: 6, note: '每侧' },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周五', focus: '低冲击 + 稳定性', items: [
    { type: 'gluteBridge', name: '臀桥', sets: 2, reps: 8 },
    { type: 'sideLegRaise', name: '侧卧抬腿', sets: 1, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 1, reps: 8, note: '每侧' },
    { type: 'birdDog', name: '鸟狗式', sets: 1, reps: 6, note: '每侧' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 5 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周六', focus: '综合力量', items: [
    { type: 'pushups', name: '俯卧撑', sets: 2, reps: 8 },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 10, note: '每侧' },
    { type: 'dumbbellFloorPress10', name: '哑铃地板卧推（双手各 10kg）', sets: 1, reps: 2 },
    { type: 'situps', name: '仰卧起坐', sets: 1, reps: 50 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周日', focus: '手臂 + 稳定性', items: [
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 20, unit: '秒' },
    { type: 'birdDog', name: '鸟狗式', sets: 2, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
]

const advancedPlan: PlanDay[] = [
  { title: '周一', focus: '胸肌 + 二头肌', items: [
    { type: 'pushups', name: '俯卧撑', sets: 2, reps: 5 },
    { type: 'dumbbellFloorPress10', name: '哑铃地板卧推（双手各 10kg）', sets: 2, reps: 8 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周二', focus: '背部 + 二头肌', items: [
    { type: 'pullups', name: '引体向上', sets: 2, reps: 3 },
    { type: 'oneArmDumbbellRow5', name: '单臂哑铃划船（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'hammerCurl5', name: '锤式弯举（5kg）', sets: 1, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周三', focus: '核心 + 手臂', items: [
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'lateralRaise10', name: '哑铃侧平举（双手各 10kg）', sets: 1, reps: 5 },
    { type: 'deadBug', name: '死虫式', sets: 2, reps: 6, note: '每侧' },
    { type: 'gluteBridge', name: '臀桥', sets: 2, reps: 10 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周四', focus: '肩部 + 核心', items: [
    { type: 'seatedDumbbellPress5', name: '坐姿哑铃推举（双手各 5kg）', sets: 2, reps: 8 },
    { type: 'lateralRaise5', name: '哑铃侧平举（双手各 5kg）', sets: 2, reps: 8 },
    { type: 'seatedReverseFly5', name: '坐姿反向飞鸟（双手各 5kg）', sets: 1, reps: 8 },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 15, unit: '秒' },
    { type: 'deadBug', name: '死虫式', sets: 1, reps: 6, note: '每侧' },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周五', focus: '低冲击 + 稳定性', items: [
    { type: 'gluteBridge', name: '臀桥', sets: 2, reps: 8 },
    { type: 'sideLegRaise', name: '侧卧抬腿', sets: 1, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 1, reps: 8, note: '每侧' },
    { type: 'birdDog', name: '鸟狗式', sets: 1, reps: 6, note: '每侧' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 5 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周六', focus: '综合力量', items: [
    { type: 'pushups', name: '俯卧撑', sets: 2, reps: 8 },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 10, note: '每侧' },
    { type: 'dumbbellFloorPress10', name: '哑铃地板卧推（双手各 10kg）', sets: 1, reps: 2 },
    { type: 'situps', name: '仰卧起坐', sets: 1, reps: 50 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周日', focus: '手臂 + 稳定性', items: [
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 2, reps: 8, note: '每侧' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 20, unit: '秒' },
    { type: 'birdDog', name: '鸟狗式', sets: 2, reps: 8, note: '每侧' },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, since: '2026-12-21' },
    { type: 'pushups', name: '俯卧撑', sets: 6, reps: 25, since: '2026-12-21' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 1, reps: 10, since: '2026-12-21' },
    { type: 'pullups', name: '引体向上', sets: 2, reps: 5, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 5, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 1, reps: 5, unit: '分钟', since: '2026-12-21' },
    { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 5, reps: 10, since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
]

const hardPlan: PlanDay[] = [
  { title: '周一', focus: '胸肌 + 二头肌', items: [
    { type: 'pushups', name: '俯卧撑', sets: 4, reps: 20 },
    { type: 'dumbbellFloorPress10', name: '哑铃地板卧推（双手各 10kg）', sets: 4, reps: 12 },
    { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 3, reps: 10, note: '每侧' },
    { type: 'pushups', name: '俯卧撑', sets: 5, reps: 20, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周二', focus: '背部 + 二头肌', items: [
    { type: 'pullups', name: '引体向上', sets: 4, reps: 10 },
    { type: 'oneArmDumbbellRow5', name: '单臂哑铃划船（5kg）', sets: 4, reps: 15, note: '每侧' },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 4, reps: 12, note: '每侧' },
    { type: 'hammerCurl5', name: '锤式弯举（5kg）', sets: 3, reps: 12, note: '每侧' },
    { type: 'pushups', name: '俯卧撑', sets: 5, reps: 20, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周三', focus: '核心 + 手臂', items: [
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 4, reps: 12, note: '每侧' },
    { type: 'lateralRaise10', name: '哑铃侧平举（双手各 10kg）', sets: 1, reps: 15 },
    { type: 'deadBug', name: '死虫式', sets: 3, reps: 15, note: '每侧' },
    { type: 'gluteBridge', name: '臀桥', sets: 4, reps: 20 },
    { type: 'pushups', name: '俯卧撑', sets: 5, reps: 20, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周四', focus: '肩部 + 核心', items: [
    { type: 'seatedDumbbellPress5', name: '坐姿哑铃推举（双手各 5kg）', sets: 4, reps: 12 },
    { type: 'lateralRaise5', name: '哑铃侧平举（双手各 5kg）', sets: 4, reps: 15 },
    { type: 'seatedReverseFly5', name: '坐姿反向飞鸟（双手各 5kg）', sets: 3, reps: 15 },
    { type: 'plank', name: '平板支撑', sets: 3, reps: 60, unit: '秒' },
    { type: 'deadBug', name: '死虫式', sets: 3, reps: 15, note: '每侧' },
    { type: 'pushups', name: '俯卧撑', sets: 5, reps: 20, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周五', focus: '低冲击 + 稳定性', items: [
    { type: 'gluteBridge', name: '臀桥', sets: 4, reps: 20 },
    { type: 'sideLegRaise', name: '侧卧抬腿', sets: 3, reps: 15, note: '每侧' },
    { type: 'seatedKneeExtension', name: '坐姿伸膝', sets: 3, reps: 15, note: '每侧' },
    { type: 'birdDog', name: '鸟狗式', sets: 3, reps: 12, note: '每侧' },
    { type: 'dumbbellReverseFly10', name: '站姿哑铃反向飞鸟（双手各 10kg）', sets: 3, reps: 5 },
    { type: 'pushups', name: '俯卧撑', sets: 5, reps: 20, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周六', focus: '综合力量', items: [
    { type: 'pushups', name: '俯卧撑', sets: 4, reps: 20 },
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 4, reps: 12, note: '每侧' },
    { type: 'dumbbellFloorPress10', name: '哑铃地板卧推（双手各 10kg）', sets: 1, reps: 10 },
    { type: 'situps', name: '仰卧起坐', sets: 1, reps: 150 },
    { type: 'pushups', name: '俯卧撑', sets: 5, reps: 20, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
  { title: '周日', focus: '手臂 + 稳定性', items: [
    { type: 'dumbbellCurl5', name: '哑铃弯举（5kg）', sets: 4, reps: 12, note: '每侧' },
    { type: 'plank', name: '平板支撑', sets: 3, reps: 60, unit: '秒' },
    { type: 'birdDog', name: '鸟狗式', sets: 3, reps: 12, note: '每侧' },
    { type: 'pushups', name: '俯卧撑', sets: 5, reps: 20, since: '2026-12-21' },
    { type: 'plank', name: '平板支撑', sets: 2, reps: 60, unit: '秒', since: '2026-12-21' },
    { type: 'underLegClap', name: '普通胯下击掌', sets: 1, reps: 60, since: '2026-12-28' },
    { type: 'crossKneeTouch', name: '对侧提膝', sets: 1, reps: 80, note: '每侧', since: '2026-12-28' },
    { type: 'kneePressDown', name: '提膝下压', sets: 1, reps: 60, note: '每侧', since: '2026-12-28' },
  ] },
]

const marineTargets: PlanItem[] = [
  { type: 'pullups', name: '引体向上', sets: 8, reps: 5 },
  { type: 'pushups', name: '俯卧撑', sets: 15, reps: 20 },
  { type: 'plank', name: '平板支撑', sets: 15, reps: 60, unit: '秒' },
  { type: 'ammoCanLift10', name: '弹药箱推举（10kg替代）', sets: 10, reps: 20 },
  { type: 'heavyBagPunch', name: '重拳击打沙袋', sets: 12, reps: 100, unit: '拳' },
  { type: 'farmerCarry20', name: '农夫行走（双手各10kg）', sets: 8, reps: 2.5, unit: '分钟' },
  { type: 'suitcaseCarry10', name: '单臂提重行走（10kg）', sets: 4, reps: 3, unit: '分钟', note: '左右合计' },
  { type: 'oneArmDumbbellRow10', name: '单臂哑铃划船（10kg）', sets: 4, reps: 15, note: '每侧' },
  { type: 'dumbbellFloorPress10', name: '哑铃地板卧推（双手各10kg）', sets: 4, reps: 20 },
  { type: 'dumbbellCurl10', name: '哑铃弯举（10kg）', sets: 6, reps: 10, note: '每侧' },
]

// 陆战版从首次上线所在周开始累计欠量；上线前的历史周不追债。
const marinePlanEpoch = new Date('2026-12-07T00:00:00')

type PlanLevel = 'simple' | 'advanced' | 'hard' | 'marine'
const plans: Record<PlanLevel, { name: string; days: PlanDay[] }> = {
  simple: { name: '简单版', days: simplePlan },
  advanced: { name: '进阶版', days: advancedPlan },
  hard: { name: '困难版', days: hardPlan },
  marine: { name: '陆战版', days: [] },
}

function isoLocal(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function mondayOf(date: Date) {
  const result = new Date(date)
  result.setHours(0, 0, 0, 0)
  const day = result.getDay() || 7
  result.setDate(result.getDate() - day + 1)
  return result
}

function valuePerSet(item: PlanItem) {
  if (item.type === 'plank') return item.reps / 60
  return item.note === '每侧' ? item.reps * 2 : item.reps
}

function marineValue(item: PlanItem, value: number) {
  if (item.type === 'plank' || item.type === 'farmerCarry20' || item.type === 'suitcaseCarry10') {
    const seconds = Math.round(value * 60)
    return `${Math.floor(seconds / 60)}分${seconds % 60}秒`
  }
  return `${Number(value.toFixed(1))} ${item.unit ?? '次'}`
}

export default function WeeklyTrainingPlan({ profileId, records, onRecordChange }: { profileId: string; records: ExerciseRecord[]; onRecordChange: (record: ExerciseRecord) => void }) {
  const [weekOffset, setWeekOffset] = useState(0)
  const [level, setLevel] = useState<PlanLevel>('simple')
  const [busyKey, setBusyKey] = useState('')
  const [optimisticAdds, setOptimisticAdds] = useState<Record<string, number>>({})
  const [expandedDaysByLevel, setExpandedDaysByLevel] = useState<Record<PlanLevel, Set<number>>>(() => ({
    simple: new Set([0, 1, 2, 3, 4, 5, 6]),
    advanced: new Set([0, 1, 2, 3, 4, 5, 6]),
    hard: new Set([0, 1, 2, 3, 4, 5, 6]),
    marine: new Set([0, 1, 2, 3, 4, 5, 6]),
  }))
  const today = isoLocal(new Date())
  const weekStart = useMemo(() => {
    const date = mondayOf(new Date())
    date.setDate(date.getDate() + weekOffset * 7)
    return date
  }, [weekOffset])
  // 2026-12-21 起的周计划取消死虫式与鸟狗式；此前周（含本周）保留原计划。
  const selectedPlan = useMemo(() => {
    const plan = plans[level]
    const mergeItems = (items: PlanItem[]) => {
      const merged: PlanItem[] = []
      items.forEach(item => {
        const existing = merged.find(candidate => candidate.type === item.type && candidate.name === item.name && candidate.note === item.note)
        if (existing) {
          if (existing.reps === item.reps || item.type === 'plank') existing.sets += item.sets
          else {
            const total = existing.sets * existing.reps + item.sets * item.reps
            existing.sets = 1
            existing.reps = total
          }
        } else merged.push({ ...item })
      })
      // 按实际能做的一组数量拆分显示；总量不变，不足一组的零头单独一行。
      // 俯卧撑/胯下击掌/对侧提膝/提膝下压 20 个一组（提膝为每侧 20），
      // 站姿哑铃反向飞鸟（10kg）5 个一组，农夫行走 2.5 分钟一组。
      return merged.flatMap(item => {
        const groupSize =
          item.type === 'pushups' && item.name === '俯卧撑' ? 20
          : item.type === 'dumbbellReverseFly10' ? 5
          : item.type === 'farmerCarry20' ? 2.5
          : item.type === 'underLegClap' || item.type === 'crossKneeTouch' || item.type === 'kneePressDown' ? 20
          : null
        if (!groupSize) return [item]
        const total = item.sets * item.reps
        const fullSets = Math.floor(total / groupSize)
        const remainder = total - fullSets * groupSize
        const result: PlanItem[] = []
        if (fullSets > 0) result.push({ ...item, sets: fullSets, reps: groupSize })
        if (remainder > 0) result.push({ ...item, name: `${item.name}（零头）`, sets: 1, reps: remainder })
        return result
      })
    }
    const weekStartIso = isoLocal(weekStart)
    const days = plan.days.map(day => ({ ...day, items: mergeItems(day.items.filter(item => (!item.since || weekStartIso >= item.since) && (weekStartIso < '2026-12-21' || (item.type !== 'deadBug' && item.type !== 'birdDog')))) }))
    // 简单版俯卧撑欠量滚到下周：从 2026-12-21 那周起累计，未做完的加到下周周日。
    if (level === 'simple' && weekStartIso >= '2026-12-28') {
      const epoch = new Date('2026-12-21T00:00:00')
      const elapsedWeeks = Math.max(0, Math.round((weekStart.getTime() - epoch.getTime()) / (7 * 24 * 60 * 60 * 1000)))
      const baseWeeklyPushups = simplePlan.flatMap(day => day.items).filter(item => item.type === 'pushups' && (!item.since || item.since <= '2026-12-21')).reduce((sum, item) => sum + item.sets * item.reps, 0)
      const recordedBeforeWeek = records
        .filter(record => { const recordDate = record.date.slice(0, 10); return recordDate >= '2026-12-21' && recordDate < weekStartIso })
        .flatMap(record => record.sets)
        .filter(set => set.exerciseType === 'pushups')
        .reduce((sum, set) => sum + (set.value ?? set.count), 0)
      const debt = Math.max(0, baseWeeklyPushups * elapsedWeeks - recordedBeforeWeek)
      if (debt > 0) {
        const fullSets = Math.floor(debt / 20)
        const remainder = debt - fullSets * 20
        if (fullSets > 0) days[6].items.push({ type: 'pushups', name: '俯卧撑（欠量）', sets: fullSets, reps: 20, note: `此前欠 ${debt} 个` })
        if (remainder > 0) days[6].items.push({ type: 'pushups', name: '俯卧撑（欠量零头）', sets: 1, reps: remainder, note: `此前欠 ${debt} 个` })
      }
    }
    return { ...plan, days }
  }, [level, weekStart, records])
  const dates = useMemo(() => Array.from({ length: 7 }, (_, index) => { const date = new Date(weekStart); date.setDate(date.getDate() + index); return isoLocal(date) }), [weekStart])

  function weekRecorded(type: string) {
    const saved = records
      .filter(record => record.date.slice(0, 10) >= dates[0] && record.date.slice(0, 10) <= dates[6])
      .flatMap(record => record.sets)
      .filter(set => set.exerciseType === type || (type === 'pullups' && set.exerciseType === 'pullupsOverhand'))
      .reduce((sum, set) => sum + (set.value ?? set.count), 0)
    return saved + (optimisticAdds[type] ?? 0)
  }

  function marineRequirement(item: PlanItem) {
    const baseTarget = item.sets * valuePerSet(item)
    const elapsedWeeks = Math.max(0, Math.round((weekStart.getTime() - marinePlanEpoch.getTime()) / (7 * 24 * 60 * 60 * 1000)))
    if (elapsedWeeks === 0) return baseTarget
    const weekStartDate = dates[0]
    const recordedBeforeWeek = records
      .filter(record => {
        const recordDate = record.date.slice(0, 10)
        return recordDate >= '2026-12-07' && recordDate < weekStartDate
      })
      .flatMap(record => record.sets)
      .filter(set => set.exerciseType === item.type || (item.type === 'pullups' && set.exerciseType === 'pullupsOverhand'))
      .reduce((sum, set) => sum + (set.value ?? set.count), 0)
    const previousDebt = Math.max(0, baseTarget * elapsedWeeks - recordedBeforeWeek)
    return baseTarget + previousDebt
  }

  function recordedValue(dayIndex: number, itemIndex: number, item: PlanItem) {
    let earlierTarget = 0
    selectedPlan.days.forEach((day, currentDayIndex) => day.items.forEach((candidate, currentItemIndex) => {
      const isEarlier = currentDayIndex < dayIndex || (currentDayIndex === dayIndex && currentItemIndex < itemIndex)
      if (isEarlier && candidate.type === item.type) earlierTarget += candidate.sets * valuePerSet(candidate)
    }))
    return Math.max(0, Math.min(item.sets * valuePerSet(item), weekRecorded(item.type) - earlierTarget))
  }

  function completedSets(dayIndex: number, itemIndex: number, item: PlanItem) {
    const total = recordedValue(dayIndex, itemIndex, item)
    return Math.min(item.sets, Math.floor((total + 0.0001) / valuePerSet(item)))
  }

  async function completeSet(dayIndex: number, item: PlanItem) {
    const key = `${dayIndex}:${item.type}`
    const addedValue = valuePerSet(item)
    setBusyKey(key)
    setOptimisticAdds(current => ({ ...current, [item.type]: (current[item.type] ?? 0) + addedValue }))
    try {
      const data = await reliableJsonPost<ExerciseRecord>('/api/exercise', { profileId, date: today, exerciseType: item.type, value: addedValue, clientRequestId: newClientRequestId() })
      onRecordChange(data)
      toast.success(`完成一组：${item.name}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setOptimisticAdds(current => ({ ...current, [item.type]: Math.max(0, (current[item.type] ?? 0) - addedValue) }))
      setBusyKey('')
    }
  }

  function toggleDay(dayIndex: number) {
    setExpandedDaysByLevel(current => {
      const nextDays = new Set(current[level])
      nextDays.has(dayIndex) ? nextDays.delete(dayIndex) : nextDays.add(dayIndex)
      return { ...current, [level]: nextDays }
    })
  }

  const marineCompleted = marineTargets.reduce((sum, item) => sum + Math.min(Math.ceil(marineRequirement(item) / valuePerSet(item)), Math.floor((weekRecorded(item.type) + 0.0001) / valuePerSet(item))), 0)
  const marineTarget = marineTargets.reduce((sum, item) => sum + Math.ceil(marineRequirement(item) / valuePerSet(item)), 0)
  const marineEquivalent = marineTargets.reduce((sum, item) => sum + Math.min(Math.ceil(marineRequirement(item) / valuePerSet(item)), weekRecorded(item.type) / valuePerSet(item)), 0)
  const weekCompleted = level === 'marine' ? marineCompleted : selectedPlan.days.reduce((sum, day, dayIndex) => sum + day.items.reduce((daySum, item, itemIndex) => daySum + completedSets(dayIndex, itemIndex, item), 0), 0)
  const weekTarget = level === 'marine' ? marineTarget : selectedPlan.days.reduce((sum, day) => sum + day.items.reduce((daySum, item) => daySum + item.sets, 0), 0)
  const weekEquivalent = level === 'marine' ? marineEquivalent : selectedPlan.days.reduce((sum, day, dayIndex) => sum + day.items.reduce((daySum, item, itemIndex) => daySum + Math.min(item.sets, recordedValue(dayIndex, itemIndex, item) / valuePerSet(item)), 0), 0)
  const weekPercent = weekTarget ? Math.round(weekEquivalent / weekTarget * 100) : 0
  const weekFinished = weekTarget > 0 && weekCompleted >= weekTarget


  const caloriePerUnit: Record<string, number> = { pushups: 0.8, pullups: 1.5, plank: 5, situps: 0.5, dumbbellCurl10: 0.4, dumbbellCurl5: 0.25, hammerCurl5: 0.25, dumbbellFloorPress10: 0.6, oneArmDumbbellRow5: 0.4, oneArmDumbbellRow10: 0.6, lateralRaise10: 0.5, lateralRaise5: 0.3, seatedDumbbellPress5: 0.5, seatedReverseFly5: 0.3, dumbbellReverseFly10: 0.5, gluteBridge: 0.4, sideLegRaise: 0.25, seatedKneeExtension: 0.25, deadBug: 0.25, birdDog: 0.25, ammoCanLift10: 0.8, heavyBagPunch: 0.4, farmerCarry20: 10, suitcaseCarry10: 8, runWalk1km: 80, underLegClap: 0.18, crossKneeTouch: 0.15, kneePressDown: 0.15 }
  const summaryItems = level === 'marine' ? marineTargets : selectedPlan.days.flatMap(day => day.items)
  const weeklyTotals = new Map<string, { name: string; unit: string; total: number; calories: number }>()
  summaryItems.forEach(item => {
    const total = item.sets * valuePerSet(item)
    const unit = item.type === 'plank' || item.type === 'farmerCarry20' || item.type === 'suitcaseCarry10' ? '分钟' : (item.unit ?? '次')
    const key = item.name
    const current = weeklyTotals.get(key) ?? { name: item.name, unit, total: 0, calories: 0 }
    current.total += total
    current.calories += total * (caloriePerUnit[item.type] ?? 0.25)
    weeklyTotals.set(key, current)
  })
  const weeklyCalories = Math.round(Array.from(weeklyTotals.values()).reduce((sum, item) => sum + item.calories, 0))

  // 某天全部做完后自动折叠该卡片；手动重新展开后不反复折叠。
  const finishedDayIndexes = level === 'marine' ? [] : selectedPlan.days
    .map((day, dayIndex) => day.items.length > 0 && day.items.every((item, itemIndex) => completedSets(dayIndex, itemIndex, item) >= item.sets) ? dayIndex : -1)
    .filter(dayIndex => dayIndex >= 0)
  const autoCollapsedRef = useRef<Set<string>>(new Set())
  const finishedKey = finishedDayIndexes.join(',')
  useEffect(() => {
    const finished = finishedKey ? finishedKey.split(',').map(Number) : []
    selectedPlan.days.forEach((_, dayIndex) => {
      if (!finished.includes(dayIndex)) autoCollapsedRef.current.delete(`${level}:${dates[0]}:${dayIndex}`)
    })
    const toCollapse = finished.filter(dayIndex => !autoCollapsedRef.current.has(`${level}:${dates[0]}:${dayIndex}`))
    if (toCollapse.length === 0) return
    toCollapse.forEach(dayIndex => autoCollapsedRef.current.add(`${level}:${dates[0]}:${dayIndex}`))
    setExpandedDaysByLevel(current => {
      const nextDays = new Set(current[level])
      toCollapse.forEach(dayIndex => nextDays.delete(dayIndex))
      return { ...current, [level]: nextDays }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, dates[0], finishedKey])

  return <div className="space-y-4">
    <section className={`rounded-2xl border p-4 shadow-sm transition-colors ${weekFinished ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-100' : 'bg-white'}`}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setWeekOffset(value => value - 1)} className="rounded-lg border p-2 text-slate-600" aria-label="上一周"><ChevronLeft className="h-5 w-5"/></button>
        <div className="min-w-0 flex-1 text-center"><div className="flex items-center justify-center gap-2 font-bold"><CalendarDays className="h-5 w-5 text-emerald-600"/>{selectedPlan.name}周计划</div>{weekFinished && <div className="mx-auto mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white"><Check className="h-3.5 w-3.5"/>本周已完成</div>}<div className={`mt-1 text-xs ${weekFinished ? 'font-medium text-emerald-700' : 'text-gray-500'}`}>{dates[0].slice(5).replace('-', '/')}—{dates[6].slice(5).replace('-', '/')} · 完成度 {weekPercent}% · 完整 {weekCompleted}/{weekTarget} 组</div></div>
        <button type="button" onClick={() => setWeekOffset(value => value + 1)} className="rounded-lg border p-2 text-slate-600" aria-label="下一周"><ChevronRight className="h-5 w-5"/></button>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${weekPercent}%` }}/></div>
      <div className="mt-4 grid grid-cols-4 rounded-xl bg-slate-100 p-1">{(Object.keys(plans) as PlanLevel[]).map(key => <button type="button" key={key} onClick={() => setLevel(key)} className={`rounded-lg px-1 py-2 text-xs font-semibold transition sm:text-sm ${level === key ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'}`}>{plans[key].name}</button>)}</div>
      {weekOffset !== 0 && <button type="button" onClick={() => setWeekOffset(0)} className="mx-auto mt-3 flex items-center gap-1 text-xs font-medium text-emerald-700"><RotateCcw className="h-3.5 w-3.5"/>回到本周</button>}
    </section>


    <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
      <div className="border-b bg-slate-50 px-4 py-3"><div className="font-bold">每周总质量</div><div className="mt-1 text-xs text-gray-500">估算总热量约 {weeklyCalories} 大卡/周</div></div>
    </section>

    {level === 'marine' && <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
      <div className="border-b bg-slate-50 px-4 py-3"><div className="font-bold">本周累计目标</div><div className="mt-1 text-xs text-gray-500">做到哪算到哪；每次点击会按右侧的一组数量记入今天。</div></div>
      <div className="divide-y">{marineTargets.map(item => {
        const perSet = valuePerSet(item)
        const baseTarget = item.sets * perSet
        const target = marineRequirement(item)
        const carried = Math.max(0, target - baseTarget)
        const recorded = Math.min(target, weekRecorded(item.type))
        const debtOffset = Math.min(carried, recorded)
        const remainingDebt = carried - debtOffset
        const remainingBase = Math.max(0, baseTarget - Math.max(0, recorded - carried))
        const remaining = Math.max(0, target - recorded)
        const complete = recorded >= target
        const key = `7:${item.type}`
        return <div key={item.type} className="px-4 py-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${complete ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-400'}`}>{complete ? <Check className="h-5 w-5"/> : <Circle className="h-5 w-5"/>}</div>
            <div className="min-w-0 flex-1"><div className="font-medium text-gray-900">{item.name}</div><div className="mt-0.5 text-sm text-gray-500">本周 {marineValue(item, recorded)} / {marineValue(item, target)} · 每组 {marineValue(item, perSet)}{item.note ? ` / ${item.note}` : ''}</div>{remainingDebt > 0 && <div className="mt-1 text-xs font-medium text-amber-700">剩余 {marineValue(item, remaining)}{remaining !== remainingBase ? `（基础 ${marineValue(item, remainingBase)}＋欠量 ${marineValue(item, remainingDebt)}，已抵 ${marineValue(item, debtOffset)}）` : ''}</div>}</div>
            <button type="button" disabled={weekOffset !== 0 || complete || Boolean(busyKey)} onClick={() => completeSet(7, item)} className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:bg-gray-200 disabled:text-gray-400">{busyKey === key ? <Loader2 className="h-4 w-4 animate-spin"/> : weekOffset !== 0 ? '仅查看' : complete ? '已达标' : '+1组'}</button>
          </div>
          <div className="ml-12 mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${target ? Math.min(100, recorded / target * 100) : 0}%` }}/></div>
        </div>
      })}</div>
    </section>}

    {level !== 'marine' && <div className="space-y-3">{selectedPlan.days.map((day, dayIndex) => {
      const date = dates[dayIndex]
      const isToday = date === today
      const finished = day.items.length > 0 && day.items.every((item, itemIndex) => completedSets(dayIndex, itemIndex, item) >= item.sets)
      const isExpanded = expandedDaysByLevel[level].has(dayIndex)
      const dayCompleted = day.items.reduce((sum, item, itemIndex) => sum + completedSets(dayIndex, itemIndex, item), 0)
      const dayTarget = day.items.reduce((sum, item) => sum + item.sets, 0)
      return <section key={day.title} className={`overflow-hidden rounded-2xl border shadow-sm transition-colors ${finished ? 'border-emerald-400 bg-emerald-50/40' : 'bg-white'} ${isToday ? 'ring-2 ring-emerald-100' : ''}`}>
        <button type="button" onClick={() => toggleDay(dayIndex)} className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left ${finished ? 'bg-emerald-100' : isToday ? 'bg-emerald-50' : 'bg-slate-50'}`}>
          <div><div className="flex items-center gap-2"><b>{day.title}</b><span className="text-xs text-gray-400">{date.slice(5).replace('-', '/')}</span>{isToday && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs text-white">今天</span>}</div><div className="mt-0.5 text-sm text-gray-600">{day.focus}</div></div>
          <div className="flex shrink-0 items-center gap-2">{finished ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white"><Check className="h-3.5 w-3.5"/>当天已完成</span> : <span className="text-xs font-medium text-gray-500">{dayCompleted}/{dayTarget} 组</span>}{isExpanded ? <ChevronUp className={`h-5 w-5 ${finished ? 'text-emerald-700' : 'text-gray-400'}`}/> : <ChevronDown className={`h-5 w-5 ${finished ? 'text-emerald-700' : 'text-gray-400'}`}/>}</div>
        </button>
        {isExpanded && (day.items.length === 0 ? <div className="px-4 py-4 text-sm text-gray-500">{day.rest}</div> : <div className="divide-y">{day.items.map((item, itemIndex) => {
          const done = completedSets(dayIndex, itemIndex, item)
          const recorded = recordedValue(dayIndex, itemIndex, item)
          const target = item.sets * valuePerSet(item)
          const complete = done >= item.sets
          const key = `${dayIndex}:${item.type}`
          return <div key={`${item.type}-${itemIndex}`} className="flex items-center gap-3 px-4 py-3">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${complete ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-400'}`}>{complete ? <Check className="h-5 w-5"/> : <Circle className="h-5 w-5"/>}</div>
            <div className="min-w-0 flex-1"><div className="font-medium text-gray-900">{item.name}</div><div className="mt-0.5 text-sm text-gray-500">{item.sets} × {item.reps}{item.unit ?? '次'}{item.note ? ` / ${item.note}` : ''} · {item.type === 'plank' ? `${Math.round(recorded * 60)}/${Math.round(target * 60)}秒` : `${Number(recorded.toFixed(1))}/${Number(target.toFixed(1))}次`} · 完整 {done}/{item.sets} 组</div></div>
            <button type="button" disabled={weekOffset !== 0 || complete || Boolean(busyKey)} onClick={() => completeSet(dayIndex, item)} className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white disabled:bg-gray-200 disabled:text-gray-400">{busyKey === key ? <Loader2 className="h-4 w-4 animate-spin"/> : weekOffset !== 0 ? '仅查看' : complete ? '已完成' : '今天 +1组'}</button>
          </div>
        })}</div>)}
      </section>
    })}</div>}
    <p className="px-2 text-center text-xs leading-5 text-gray-400">计划包含 5kg 与 10kg 哑铃动作；请根据动作质量和身体状态选择难度，不必急于升级。出现关节疼痛、胸闷或眩晕应立即停止。</p>
  </div>
}
