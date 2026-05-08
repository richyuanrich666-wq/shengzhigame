// ui.js — 视图渲染与状态栏同步。

import { state } from './state.js';
import { LEVEL_TITLES, TURNS_PER_LEVEL } from './engine.js';

// ============ 菜单弹窗 ============

export function setupMenu(onRestart, onHome) {
  const btn = document.getElementById('btn-menu');
  const popup = document.getElementById('menu-popup');
  if (!btn || !popup) return;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    popup.hidden = !popup.hidden;
  });

  document.getElementById('menu-restart').onclick = () => {
    popup.hidden = true;
    onRestart();
  };
  document.getElementById('menu-home').onclick = () => {
    popup.hidden = true;
    onHome();
  };

  document.addEventListener('click', () => { popup.hidden = true; });
}

// ============ View 切换 ============

export function showView(id) {
  document.querySelectorAll('.view').forEach(v => {
    const active = v.id === id;
    v.classList.toggle('is-active', active);
    if (active) v.removeAttribute('hidden');
    else v.setAttribute('hidden', '');
  });
}

// ============ 状态栏 ============

const ATTR_KEYS = ['performance', 'team', 'leadership', 'morality'];

export function syncStatusBar() {
  const root = document.getElementById('view-event');
  if (!root) return;

  root.querySelector('[data-bind="level"]').textContent = state.level;
  root.querySelector('[data-bind="title"]').textContent = LEVEL_TITLES[state.level] || '';
  root.querySelector('[data-bind="turn"]').textContent = state.turn;
  root.querySelector('[data-bind="turn-max"]').textContent = TURNS_PER_LEVEL;

  for (const key of ATTR_KEYS) {
    const value = state.attributes[key];
    const valueEl = root.querySelector(`[data-bind="${key}"]`);
    if (valueEl) valueEl.textContent = value;

    const bar = root.querySelector(`[data-bar="${key}"]`);
    if (bar) bar.style.setProperty('--bar-fill', `${value}%`);

    const attrEl = bar?.closest('.attr');
    if (attrEl) {
      const isWarn =
        (key === 'performance' && value < 20) ||
        (key === 'team' && value < 15) ||
        (key === 'morality' && value < 20);
      attrEl.classList.toggle('is-warning', isWarn);
    }
  }
}

// 浮字提示（属性变动时）
export function flashEffects(effects) {
  for (const [key, delta] of Object.entries(effects)) {
    if (delta === 0) continue;
    const attrEl = document.querySelector(`.attr--${key}`);
    if (!attrEl) continue;
    const span = document.createElement('span');
    span.className = 'attr-float';
    span.textContent = (delta > 0 ? '+' : '') + delta;
    span.style.color = delta > 0 ? 'var(--good)' : 'var(--warn)';
    attrEl.appendChild(span);
    setTimeout(() => span.remove(), 900);
  }
}

// ============ 事件场景渲染 ============

let _characters = {};
let _typewriterTimer = null;
export function setCharacters(c) { _characters = c; }

function renderAvatars(event) {
  const speakers = new Set();
  (event.dialogue || []).forEach(d => {
    if (d.speaker && d.speaker !== 'narrator') speakers.add(d.speaker);
  });

  const slots = ['left', 'right'];
  const arr = Array.from(speakers).slice(0, 2);

  slots.forEach((slot, i) => {
    const el = document.querySelector(`[data-slot="${slot}"]`);
    if (!el) return;
    const speaker = arr[i];
    if (!speaker) {
      el.hidden = true;
      return;
    }
    const cfg = _characters[speaker] || { display: speaker, color: '#999', sigil: speaker.slice(0, 2) };
    el.hidden = false;
    el.style.setProperty('--avatar-color', cfg.color);
    el.dataset.color = '1';
    el.dataset.speaker = speaker;
    el.textContent = cfg.sigil;
  });
}

function stopTypewriter() {
  if (_typewriterTimer) { clearTimeout(_typewriterTimer); _typewriterTimer = null; }
}

export function renderEvent(event, onChoose) {
  const dialogueEl = document.getElementById('dialogue');
  const choicesEl = document.getElementById('choices');

  stopTypewriter();
  renderAvatars(event);
  choicesEl.hidden = true;
  choicesEl.innerHTML = '';

  // 构建对白结构
  const lines = (event.dialogue || []).map(line => {
    const cfg = _characters[line.speaker] || {};
    const speakerHTML = line.speaker === 'narrator'
      ? '<em class="dialogue-line__narrator">旁白</em>'
      : `<strong class="dialogue-line__speaker">${cfg.display || line.speaker}</strong>`;
    return {
      speakerHTML,
      text: line.text,
      isNarrator: line.speaker === 'narrator',
    };
  });

  // 渲染标题 + 对白容器
  dialogueEl.innerHTML = `
    ${event.title ? `<div class="dialogue__title anim-fade-up">${event.title}</div>` : ''}
    <div class="dialogue__body anim-fade-up"></div>
    <div class="dialogue__hint anim-fade-in">点击继续 ▸</div>
  `;
  dialogueEl.style.cursor = 'pointer';
  const body = dialogueEl.querySelector('.dialogue__body');
  const hint = dialogueEl.querySelector('.dialogue__hint');

  let currentLine = 0;
  let currentChar = 0;
  let finished = false;

  function nextChar() {
    if (finished) return;

    // 确保当前行 DOM 存在
    while (body.children.length <= currentLine) {
      const div = document.createElement('div');
      div.className = 'dialogue-line anim-fade-up';
      const info = lines[body.children.length];
      div.innerHTML = (info ? info.speakerHTML : '') + '<p></p>';
      body.appendChild(div);
    }

    const line = lines[currentLine];
    if (!line) { finishTyping(); return; }

    const lineEl = body.children[currentLine];
    const p = lineEl.querySelector('p');
    if (!p) { finishTyping(); return; }

    if (currentChar < line.text.length) {
      p.textContent += line.text[currentChar];
      currentChar++;
      const speed = line.isNarrator ? 22 : 38;
      _typewriterTimer = setTimeout(nextChar, speed);
    } else {
      // 当前行完成 → 延迟后下一行
      currentLine++;
      currentChar = 0;
      if (currentLine < lines.length) {
        _typewriterTimer = setTimeout(nextChar, 120);
      } else {
        finishTyping();
      }
    }
  }

  function skipLine() {
    if (finished) return;
    const line = lines[currentLine];
    if (!line) { finishTyping(); return; }

    if (currentChar < line.text.length) {
      // 跳到行尾
      const lineEl = body.children[currentLine];
      if (lineEl) {
        const p = lineEl.querySelector('p');
        if (p) p.textContent = line.text;
      }
      currentChar = line.text.length;
      // 给个小停顿后自动下一行
      stopTypewriter();
      if (currentLine < lines.length - 1) {
        currentLine++;
        currentChar = 0;
        _typewriterTimer = setTimeout(nextChar, 50);
      } else {
        currentLine++;
        currentChar = 0;
        finishTyping();
      }
    }
  }

  function finishTyping() {
    if (finished) return;
    finished = true;
    stopTypewriter();
    // 保证所有行完整显示
    for (let i = 0; i < lines.length; i++) {
      if (body.children.length <= i) {
        const div = document.createElement('div');
        div.className = 'dialogue-line';
        div.innerHTML = lines[i].speakerHTML + '<p>' + lines[i].text + '</p>';
        body.appendChild(div);
      }
    }
    hint.remove();
    dialogueEl.style.cursor = '';
    dialogueEl.onclick = null;
    showChoices(event, onChoose);
  }

  dialogueEl.onclick = () => skipLine();

  showView('view-event');
  syncStatusBar();
  _typewriterTimer = setTimeout(nextChar, 250);
}

function showChoices(event, onChoose) {
  const choicesEl = document.getElementById('choices');
  choicesEl.hidden = false;
  choicesEl.innerHTML = '';

  event.choices.forEach((choice, idx) => {
    const btn = document.createElement('button');
    btn.className = 'choice anim-fade-up';
    btn.style.animationDelay = `${idx * 80}ms`;
    btn.type = 'button';
    btn.innerHTML = `
      <span class="choice__text">${choice.text}</span>
      <span class="choice__effects">${formatEffects(choice)}</span>
    `;
    btn.addEventListener('click', () => {
      Array.from(choicesEl.children).forEach(c => {
        c.classList.add(c === btn ? 'is-selected' : 'is-faded');
        c.disabled = true;
      });
      setTimeout(() => onChoose(idx, btn), 350);
    });
    choicesEl.appendChild(btn);
  });
}

function formatEffects(choice) {
  if (choice.effects_random) {
    return '· 不确定·有风险';
  }
  const e = choice.effects || {};
  const labels = {
    performance: '业绩', team: '团队', leadership: '领导力', morality: '道德', funds: '资金',
  };
  const parts = [];
  for (const [k, v] of Object.entries(e)) {
    if (v === 0) continue;
    parts.push(`${labels[k] || k} ${v > 0 ? '+' : ''}${v}`);
  }
  return parts.length ? '· ' + parts.join('  ') : '';
}

export function showOutcome(outcomeText, onContinue) {
  const dialogueEl = document.getElementById('dialogue');
  const choicesEl = document.getElementById('choices');

  choicesEl.innerHTML = '';
  choicesEl.hidden = true;

  const block = document.createElement('div');
  block.className = 'outcome anim-fade-up';
  block.innerHTML = `
    <p class="outcome__text">${outcomeText}</p>
    <button class="btn btn--ghost outcome__next" type="button">继续 →</button>
  `;
  dialogueEl.appendChild(block);

  block.querySelector('.outcome__next').addEventListener('click', () => {
    onContinue();
  });
}

// ============ 升职过渡 ============

const TRANSITION_DATA = {
  2: {
    title: '小组长',
    narration: '半年的轮岗结束了。你从工位搬到了靠窗的那排座位——虽然离落地窗还有两层。\n\n陈姐把小组的周报模板发给你，附了一句："现在你是对的人。"',
  },
  3: {
    title: '部门经理',
    narration: '又一个年头过去。你的名字开始出现在更高层的邮件里，抄送栏的排序往前挪了几位。\n\n王总监把部门预算表推到你面前："这次由你决定怎么花。"',
  },
};

export function showTransition(newLevel, onContinue) {
  const data = TRANSITION_DATA[newLevel];
  if (!data) { onContinue(); return; }

  const root = document.getElementById('view-transition');
  root.querySelector('[data-bind="transition-title"]').textContent = data.title;
  root.querySelector('[data-bind="transition-narration"]').textContent = data.narration;

  showView('view-transition');
  document.getElementById('btn-transition-next').onclick = onContinue;
}

// ============ 职业分岔口（L2 跳槽） ============

export function showCareerFork(onPromote, onJump) {
  const body = document.getElementById('review-body');
  body.innerHTML = `
    <p class="review-summary">但在晋升之前，你接到了一通猎头的电话……</p>
    <div class="review-rows">
      <div class="review-row is-pass">
        <span>🏢 接受晋升</span>
        <span style="color:var(--text-soft);font-size:13px">部门经理 · 继续攀登</span>
      </div>
      <div class="review-row" style="border-left:3px solid var(--attr-leadership)">
        <span>✈️ 跳槽离开</span>
        <span style="color:var(--text-soft);font-size:13px">新赛道 · 更高的薪资</span>
      </div>
    </div>
    <p class="review-verdict review-verdict--pass" style="font-size:15px;font-weight:400">这是你职业生涯的第一个真正分岔口。晋升意味着更多权力，跳槽意味着换个战场。你怎么选？</p>
  `;

  const jumpBtn = document.getElementById('btn-jump-ship');
  jumpBtn.hidden = false;
  jumpBtn.style.display = '';

  const btn = document.getElementById('btn-review-next');
  btn.textContent = '接受晋升 · 继续攀登';
  btn.className = 'btn btn--primary';
  btn.onclick = onPromote;

  jumpBtn.textContent = '跳槽离开 · 换个赛道';
  jumpBtn.className = 'btn btn--ghost';
  jumpBtn.onclick = onJump;

  showView('view-review');
}

// ============ 评估屏 ============

export function showReview({ passed, missing, thresholds }, onNext) {
  const body = document.getElementById('review-body');
  const attrLabels = {
    performance: '🎯 业绩', team: '👥 团队', leadership: '🧠 领导力', morality: '⚖ 道德',
  };
  const rows = Object.entries(thresholds).map(([k, threshold]) => {
    const v = state.attributes[k];
    const ok = v >= threshold;
    return `
      <div class="review-row ${ok ? 'is-pass' : 'is-fail'}">
        <span>${attrLabels[k]}</span>
        <span class="review-row__num">${v} <span class="review-row__sep">/</span> ${threshold} ${ok ? '✓' : '✗'}</span>
      </div>
    `;
  }).join('');

  const verdict = passed
    ? `<p class="review-verdict review-verdict--pass">恭喜，你被提拔为 L${state.level + 1} · ${LEVEL_TITLES[state.level + 1] || '总监级'}</p>`
    : `<p class="review-verdict review-verdict--fail">数值未达标。你被解雇了。</p>`;

  body.innerHTML = `
    <p class="review-summary">L${state.level} · ${LEVEL_TITLES[state.level]} · 第 ${TURNS_PER_LEVEL} 回合任期评估</p>
    <div class="review-rows">${rows}</div>
    ${verdict}
  `;

  showView('view-review');
  document.getElementById('btn-review-next').onclick = onNext;
  document.getElementById('btn-review-next').textContent = '继续';
  document.getElementById('btn-review-next').className = 'btn btn--primary';
  document.getElementById('btn-jump-ship').hidden = true;
}

// ============ 结局屏 ============

export function showEnding(ending, onRestart) {
  const root = document.getElementById('view-ending');

  // 结局层级标签
  const tierLabels = { bad: '恶途', neutral: '转身', ambiguous: '灰色地带', good: '善途' };
  const tierClass = `ending-card__tier ending-card__tier--${ending.tier || 'neutral'}`;
  root.querySelector('[data-bind="ending-title"]').innerHTML =
    `<span class="${tierClass}">${tierLabels[ending.tier] || ''}</span><br>${ending.title}`;

  const narrEl = root.querySelector('[data-bind="ending-narration"]');
  narrEl.innerHTML = (ending.narration || []).map((p, i) =>
    `<p class="anim-fade-up" style="animation-delay:${i * 350}ms">${p}</p>`
  ).join('');

  root.querySelector('[data-bind="ending-epilogue"]').textContent = ending.epilogue || '';

  // 轨迹卡
  const trace = document.getElementById('ending-trace');
  trace.innerHTML = `
    <div class="ending-card__stats">
      <div class="ending-card__stat"><div class="ending-card__stat-val">${state.attributes.performance}</div><div class="ending-card__stat-label">🎯 业绩</div></div>
      <div class="ending-card__stat"><div class="ending-card__stat-val">${state.attributes.team}</div><div class="ending-card__stat-label">👥 团队</div></div>
      <div class="ending-card__stat"><div class="ending-card__stat-val">${state.attributes.leadership}</div><div class="ending-card__stat-label">🧠 领导力</div></div>
      <div class="ending-card__stat"><div class="ending-card__stat-val">${state.attributes.morality}</div><div class="ending-card__stat-label">⚖ 道德</div></div>
    </div>
    <div><strong>层级轨迹</strong> L1${state.level >= 2 ? ' → L2' : ''}${state.level >= 3 ? ' → L3' : ''}${state.completed ? ' ✓' : ''}</div>
    <div><strong>关键标签</strong> ${state.tags.length ? state.tags.join(' · ') : '（无）'}</div>
    <div><strong>决策次数</strong> ${state.history.length} 次</div>
  `;

  showView('view-ending');
  document.getElementById('btn-restart').onclick = onRestart;
  document.getElementById('btn-share').onclick = () => {
    const text = `【升职记】${ending.title}\n` +
      `层级：L1${state.level >= 2 ? '→L2' : ''}${state.level >= 3 ? '→L3' : ''} · ` +
      `业绩${state.attributes.performance} 团队${state.attributes.team} 领导力${state.attributes.leadership} 道德${state.attributes.morality}\n` +
      `标签：${state.tags.length ? state.tags.join(' · ') : '（无）'}\n` +
      `共 ${state.history.length} 次抉择`;
    if (navigator.share) {
      navigator.share({ title: '升职记', text });
    } else {
      navigator.clipboard.writeText(text).then(() => {
        const btn = document.getElementById('btn-share');
        const orig = btn.textContent;
        btn.textContent = '已复制到剪贴板';
        setTimeout(() => { btn.textContent = orig; }, 1800);
      });
    }
  };
}
