// main.js — 入口与流程编排。

import { state, resetState } from './state.js';
import {
  hasSave, loadGame, saveGame, clearSave,
  getSlotList, deleteSlot, exportSave, importSave,
  getActiveSlot, setActiveSlot, MAX_SLOTS,
} from './save.js';
import {
  loadContent, decideNext, applyChoice, levelUp, checkEnding, NEXT, LEVEL_TITLES,
} from './engine.js';
import {
  setCharacters, showView, syncStatusBar, setupMenu,
  renderEvent, showOutcome, showReview, showTransition, showCareerFork, showEnding, flashEffects,
} from './ui.js';

const data = { events: null, endings: null, characters: null };

async function loadData() {
  const [events, endings, characters] = await Promise.all([
    fetch('./data/events.json').then(r => r.json()),
    fetch('./data/endings.json').then(r => r.json()),
    fetch('./data/characters.json').then(r => r.json()),
  ]);
  data.events = events;
  data.endings = endings;
  data.characters = characters;
  loadContent({ events, endings });
  setCharacters(characters.characters);
}

// ============ 主流程 ============

function tick() {
  saveGame(state);
  const next = decideNext();

  if (next.type === NEXT.ENDING) {
    showEnding(next.ending, restart);
    clearSave(getActiveSlot());
    return;
  }

  if (next.type === NEXT.REVIEW) {
    handleReview(next.evaluation);
    return;
  }

  if (next.type === NEXT.EXHAUSTED) {
    document.getElementById('dialogue').innerHTML =
      '<p class="dialogue__body">本层级事件已用尽。等待回合结束……</p>';
    return;
  }

  // EVENT
  renderEvent(next.event, (choiceIndex) => {
    const result = applyChoice(next.event, choiceIndex);
    syncStatusBar();
    flashEffects(result.resolvedEffects);
    showOutcome(result.outcome, tick);
  });
}

function handleReview(evaluation) {
  showReview(evaluation, () => {
    if (!evaluation.passed) {
      // 失败 → 解雇结局
      const fired = data.endings.endings.find(e => e.id === 'ending_fired');
      if (fired) {
        showEnding(fired, restart);
        clearSave(getActiveSlot());
      }
      return;
    }

    // 升职通过
    if (state.level === 2) {
      // L2 评估通过 → 职业分岔口
      showCareerFork(
        () => {
          // 接受晋升 → 过场 → L3
          levelUp();
          showTransition(state.level, () => {
            showView('view-event');
            syncStatusBar();
            tick();
          });
        },
        () => {
          // 跳槽离开 → 直接触发跳槽结局
          state.choseJump = true;
          saveGame(state);
          const jumpEnding = checkEnding();
          if (jumpEnding) {
            showEnding(jumpEnding, restart);
            clearSave(getActiveSlot());
          }
        }
      );
      return;
    }

    // L1 评估通过 → 升职过场 → 继续
    levelUp();
    showTransition(state.level, () => {
      showView('view-event');
      syncStatusBar();
      tick();
    });
  });
}

function startNewGame(industry) {
  resetState();
  state.industry = industry;
  state.startedAt = Date.now();
  saveGame(state);
  showView('view-event');
  syncStatusBar();
  tick();
}

function restart() {
  clearSave(getActiveSlot());
  resetState();
  showView('view-start');
  bindStartScreen();
}

function continueGame() {
  const saved = loadGame();
  if (!saved) return;
  Object.assign(state, saved);
  showView('view-event');
  syncStatusBar();
  tick();
}

function bindStartScreen() {
  document.querySelectorAll('.industry-card--available').forEach(card => {
    card.onclick = () => startNewGame(card.dataset.industry);
  });

  const btnContinue = document.getElementById('btn-continue');
  const btnStart = document.getElementById('btn-start');

  if (hasSave()) {
    btnContinue.classList.remove('is-hidden');
    btnContinue.onclick = continueGame;
  } else {
    btnContinue.classList.add('is-hidden');
  }

  btnStart.onclick = () => {
    clearSave(getActiveSlot());
    btnContinue.classList.add('is-hidden');
    renderSaveSlots();
  };

  renderSaveSlots();
  bindExportImport();
}

function renderSaveSlots() {
  const container = document.getElementById('save-slots');
  if (!container) return;

  const slots = getSlotList();
  const activeSlot = getActiveSlot();
  const slotMap = {};
  slots.forEach(s => { slotMap[s.slot] = s; });

  let html = '';
  for (let i = 0; i < MAX_SLOTS; i++) {
    const s = slotMap[i];
    if (s) {
      const date = new Date(s.savedAt).toLocaleString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const isActive = i === activeSlot;
      html += `<div class="save-slot${isActive ? ' save-slot--active' : ''}">
        <div class="save-slot__info">
          <span class="save-slot__label">存档 ${i + 1}${isActive ? ' · 当前' : ''}</span>
          <span class="save-slot__detail">L${s.summary.level} · ${s.summary.title} · 第 ${s.summary.turn} 回合 · ${date}</span>
        </div>
        <div class="save-slot__actions">
          <button class="save-slot__btn" data-action="load" data-slot="${i}">读档</button>
          <button class="save-slot__btn save-slot__btn--danger" data-action="delete" data-slot="${i}">删除</button>
        </div>
      </div>`;
    } else {
      html += `<div class="save-slot save-slot--empty">存档 ${i + 1} — 空</div>`;
    }
  }
  container.innerHTML = html;

  // 绑定事件
  container.querySelectorAll('[data-action="load"]').forEach(btn => {
    btn.onclick = () => {
      setActiveSlot(parseInt(btn.dataset.slot));
      continueGame();
    };
  });
  container.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.onclick = () => {
      const slot = parseInt(btn.dataset.slot);
      deleteSlot(slot);
      if (getActiveSlot() === slot) {
        // 如果删的是当前槽位，切换到 0
        setActiveSlot(0);
      }
      renderSaveSlots();
      // 更新继续按钮
      if (!hasSave()) {
        document.getElementById('btn-continue').classList.add('is-hidden');
      }
    };
  });
}

function bindExportImport() {
  document.getElementById('btn-export').onclick = () => {
    const json = exportSave();
    if (!json) { alert('没有可导出的存档'); return; }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `升职记_存档_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  document.getElementById('btn-import').onclick = () => {
    document.getElementById('import-file').click();
  };

  document.getElementById('import-file').onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importSave(reader.result);
      if (ok) {
        renderSaveSlots();
        document.getElementById('btn-continue').classList.remove('is-hidden');
        document.getElementById('btn-continue').onclick = continueGame;
        alert('存档导入成功！');
      } else {
        alert('导入失败：存档格式不正确');
      }
    };
    reader.readAsText(file);
  };
}

async function boot() {
  try {
    await loadData();
    bindStartScreen();
    setupMenu(restart, () => { resetState(); showView('view-start'); bindStartScreen(); });
    console.info('[boot] ready', {
      events: data.events.events.length,
      endings: data.endings.endings.length,
      characters: Object.keys(data.characters.characters).length,
    });
  } catch (e) {
    document.body.innerHTML = `<pre style="padding:24px;color:#B85450;font-family:monospace;line-height:1.6">数据加载失败：${e.message}\n\n请用本地服务器运行（不要直接双击 index.html）：\n\n  python -m http.server 8000\n或\n  npx serve\n\n然后访问 http://localhost:8000</pre>`;
    console.error(e);
  }
}

boot();
