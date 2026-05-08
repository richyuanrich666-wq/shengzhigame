// save.js — 多槽位存档（最多 3 个）+ 导入导出。

const PREFIX = 'climb.save.v2.slot.';
const SLOT_KEY = 'climb.save.v2.activeSlot';
const LEGACY_KEY = 'climb.save.v1';
export const MAX_SLOTS = 3;

function slotKey(n) { return PREFIX + n; }

function makeSummary(state) {
  const titles = { 1: '管培生', 2: '小组长', 3: '部门经理' };
  return {
    level: state.level,
    title: titles[state.level] || '?',
    turn: state.turn,
    industry: state.industry || '?',
  };
}

// ============ 基础读写 ============

export function hasSave(slot) {
  const key = slotKey(slot ?? getActiveSlot());
  return localStorage.getItem(key) !== null || localStorage.getItem(LEGACY_KEY) !== null;
}

export function saveGame(state, slot) {
  try {
    const s = slot ?? getActiveSlot();
    setActiveSlot(s);
    const record = {
      ...state,
      savedAt: Date.now(),
      _summary: makeSummary(state),
    };
    localStorage.setItem(slotKey(s), JSON.stringify(record));
    return true;
  } catch (e) {
    console.warn('[save] failed:', e);
    return false;
  }
}

export function loadGame(slot) {
  const s = slot ?? getActiveSlot();
  // 尝试读新格式
  let raw = localStorage.getItem(slotKey(s));
  // 兼容旧格式
  if (!raw && localStorage.getItem(LEGACY_KEY)) {
    raw = localStorage.getItem(LEGACY_KEY);
    setActiveSlot(0);
  }
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    delete data._summary;
    delete data.savedAt;
    return data;
  } catch (e) {
    console.warn('[save] parse failed:', e);
    return null;
  }
}

export function clearSave(slot) {
  if (slot !== undefined) {
    localStorage.removeItem(slotKey(slot));
  } else {
    // 清除全部
    for (let i = 0; i < MAX_SLOTS; i++) localStorage.removeItem(slotKey(i));
    localStorage.removeItem(LEGACY_KEY);
  }
}

// ============ 槽位管理 ============

export function getActiveSlot() {
  const v = localStorage.getItem(SLOT_KEY);
  return v !== null ? parseInt(v, 10) : 0;
}

export function setActiveSlot(n) {
  localStorage.setItem(SLOT_KEY, String(n));
}

export function getSlotList() {
  const list = [];
  for (let i = 0; i < MAX_SLOTS; i++) {
    const raw = localStorage.getItem(slotKey(i));
    if (raw) {
      try {
        const data = JSON.parse(raw);
        list.push({
          slot: i,
          savedAt: data.savedAt || 0,
          summary: data._summary || makeSummary(data),
        });
      } catch (_) { /* skip corrupt */ }
    }
  }
  return list;
}

export function deleteSlot(n) {
  localStorage.removeItem(slotKey(n));
}

// ============ 导入导出 ============

export function exportSave(slot) {
  const s = slot ?? getActiveSlot();
  const raw = localStorage.getItem(slotKey(s));
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    return JSON.stringify({ version: 2, ...data }, null, 2);
  } catch (_) {
    return null;
  }
}

export function importSave(jsonStr, targetSlot) {
  try {
    const data = JSON.parse(jsonStr);
    if (data.version !== 2) return false;
    // 清理内部字段
    delete data.version;
    delete data._summary;
    // 写入目标槽位
    const stateData = { ...data, savedAt: Date.now() };
    // Re-add summary
    stateData._summary = makeSummary(data);
    const s = targetSlot ?? getActiveSlot();
    localStorage.setItem(slotKey(s), JSON.stringify(stateData));
    return true;
  } catch (_) {
    return false;
  }
}
