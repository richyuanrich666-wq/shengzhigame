// state.js — 游戏状态单例。Phase 6 之后会扩展行为方法。

export const initialState = () => ({
  industry: null,
  level: 1,
  turn: 0,
  attributes: {
    performance: 30,
    team: 30,
    leadership: 20,
    morality: 50,
    funds: 0,
  },
  tags: [],
  history: [],
  seenEvents: [],
  completed: false,
  choseJump: false,
  startedAt: null,
});

export const state = initialState();

export function resetState() {
  Object.assign(state, initialState());
}

export function applyEffects(effects = {}) {
  for (const [key, delta] of Object.entries(effects)) {
    if (key in state.attributes) {
      const next = state.attributes[key] + delta;
      state.attributes[key] = key === 'funds'
        ? Math.max(0, next)
        : Math.max(0, Math.min(100, next));
    }
  }
}

export function addTag(tag) {
  if (tag && !state.tags.includes(tag)) state.tags.push(tag);
}

export function recordChoice(eventId, choiceIndex, effects) {
  state.history.push({ eventId, choiceIndex, effects, turn: state.turn });
  if (!state.seenEvents.includes(eventId)) state.seenEvents.push(eventId);
}
