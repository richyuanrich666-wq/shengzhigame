// engine.js — 核心游戏逻辑：事件抽取、选择处理、升职/失败/结局判定。

import { state, applyEffects, addTag, recordChoice } from './state.js';

export const TURNS_PER_LEVEL = 5;

export const PROMOTION_THRESHOLDS = {
  1: { performance: 48, team: 35 },
  2: { performance: 60, team: 48, leadership: 40 },
  3: { performance: 68, team: 58, leadership: 55 },
};

export const LEVEL_TITLES = {
  1: '管培生',
  2: '小组长',
  3: '部门经理',
};

let _events = [];
let _endings = [];

export function loadContent({ events, endings }) {
  _events = events.events || [];
  _endings = endings.endings || [];
}

export function getEvents() { return _events; }
export function getEndings() { return _endings; }

// ============ 事件筛选与抽取 ============

function matchesRequires(requires) {
  if (!requires) return true;
  for (const [key, value] of Object.entries(requires)) {
    if (key === 'tags_any') {
      if (!value.some(t => state.tags.includes(t))) return false;
    } else if (key === 'tags_none') {
      if (value.some(t => state.tags.includes(t))) return false;
    } else if (Array.isArray(value)) {
      const v = state.attributes[key];
      if (v === undefined) return false;
      if (v < value[0] || v > value[1]) return false;
    }
  }
  return true;
}

function getCandidates() {
  return _events.filter(e =>
    e.level === state.level &&
    !state.seenEvents.includes(e.id) &&
    matchesRequires(e.requires)
  );
}

function weightedPick(events) {
  const total = events.reduce((s, e) => s + (e.weight || 1), 0);
  if (total === 0) return events[0];
  let r = Math.random() * total;
  for (const e of events) {
    r -= e.weight || 1;
    if (r <= 0) return e;
  }
  return events[events.length - 1];
}

export function pickNextEvent() {
  const candidates = getCandidates();
  if (candidates.length === 0) return null;

  const remaining = TURNS_PER_LEVEL - state.turn;
  const keys = candidates.filter(e => e.tier === 'key');

  // key 类必出：当剩余回合数 ≤ key 数量时强制
  if (keys.length > 0 && remaining <= keys.length) {
    return keys[0];
  }

  // crisis 优先（40% 触发概率，仅当存在）
  const crisis = candidates.filter(e => e.tier === 'crisis');
  if (crisis.length > 0 && Math.random() < 0.4) {
    return weightedPick(crisis);
  }

  // common 加权随机
  const common = candidates.filter(e => e.tier === 'common');
  if (common.length > 0) return weightedPick(common);

  return weightedPick(candidates);
}

// ============ 选择处理 ============

export function applyChoice(event, choiceIndex) {
  const choice = event.choices[choiceIndex];
  if (!choice) return null;

  let resolvedEffects = {};
  let outcome = '';

  if (choice.effects_random && choice.effects_random.length > 0) {
    // 概率分支
    const total = choice.effects_random.reduce((s, b) => s + (b.weight || 1), 0);
    let r = Math.random() * total;
    let branch = choice.effects_random[0];
    for (const b of choice.effects_random) {
      r -= b.weight || 1;
      if (r <= 0) { branch = b; break; }
    }
    resolvedEffects = branch.effects || {};
    outcome = branch.outcome_text || choice.outcome_text || '';
  } else {
    resolvedEffects = choice.effects || {};
    outcome = choice.outcome_text || '';
  }

  const before = { ...state.attributes };
  applyEffects(resolvedEffects);
  if (Array.isArray(choice.tags_add)) choice.tags_add.forEach(addTag);
  recordChoice(event.id, choiceIndex, resolvedEffects);
  state.turn += 1;

  return { resolvedEffects, outcome, before, after: { ...state.attributes } };
}

// ============ 评估与升职 ============

export function evaluateLevel() {
  const t = PROMOTION_THRESHOLDS[state.level];
  if (!t) return { passed: false, missing: [] };
  const missing = [];
  for (const [key, threshold] of Object.entries(t)) {
    if (state.attributes[key] < threshold) {
      missing.push({ key, current: state.attributes[key], threshold });
    }
  }
  return { passed: missing.length === 0, missing, thresholds: t };
}

export function levelUp() {
  if (state.level >= 3) {
    state.completed = true;
  } else {
    state.level += 1;
    state.turn = 0;
  }
}

// ============ 失败 / 结局判定 ============

function matchesEndingTrigger(trigger) {
  for (const [key, val] of Object.entries(trigger)) {
    if (key === 'level_completed') {
      if (!state.completed) return false;
      if (state.level < val) return false;
    } else if (key === '_chosen_jump') {
      if (!state.choseJump) return false;
    } else if (Array.isArray(val)) {
      const v = state.attributes[key];
      if (v === undefined) return false;
      if (v < val[0] || v > val[1]) return false;
    }
  }
  return true;
}

export function checkEnding() {
  const sorted = [..._endings].sort((a, b) => (a.priority || 99) - (b.priority || 99));
  for (const e of sorted) {
    if (matchesEndingTrigger(e.trigger)) return e;
  }
  return null;
}

// ============ 主流程：决定下一步 ============

export const NEXT = {
  ENDING: 'ending',
  REVIEW: 'review',
  EVENT: 'event',
  EXHAUSTED: 'exhausted',
};

export function decideNext() {
  // 1. 失败/灾难性结局优先
  const ending = checkEnding();
  if (ending && ending.tier !== 'good' && ending.tier !== 'neutral' && ending.priority <= 3) {
    return { type: NEXT.ENDING, ending };
  }

  // 2. 任期满 → 评估
  if (state.turn >= TURNS_PER_LEVEL) {
    return { type: NEXT.REVIEW, evaluation: evaluateLevel() };
  }

  // 3. 通关也算 ending（这里覆盖 level_completed 类的 ending）
  if (ending) return { type: NEXT.ENDING, ending };

  // 4. 抽下一个事件
  const event = pickNextEvent();
  if (!event) return { type: NEXT.EXHAUSTED };
  return { type: NEXT.EVENT, event };
}
