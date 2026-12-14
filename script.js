'use strict';

/* ==========================================================
   Calculator – logic
   1. Expression engine (safe parser, no eval)
   2. Calculator state machine (input rules)
   3. UI wiring (DOM, history, theme, keyboard, copy)
   ========================================================== */

const OPERATORS = ['+', '−', '×', '÷'];
const MAX_DIGITS = 15;
const MAX_HISTORY = 50;
const STORAGE_KEYS = { history: 'calculator.history', theme: 'calculator.theme' };

/* ---------- 1. Expression engine ---------- */

class CalcError extends Error {}

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[0-9.]/.test(expr[j])) j++;
      const raw = expr.slice(i, j);
      if (raw === '.' || (raw.match(/\./g) || []).length > 1) {
        throw new CalcError('Invalid number');
      }
      tokens.push({ type: 'num', value: parseFloat(raw) });
      i = j;
    } else if (OPERATORS.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
    } else if (ch === '%') {
      tokens.push({ type: 'pct' });
      i++;
    } else if (ch === ' ') {
      i++;
    } else {
      throw new CalcError('Invalid expression');
    }
  }
  return tokens;
}

/**
 * Evaluates an expression such as "12.5+3×4÷2−10%".
 * Percent rules:
 *   - "50%"        -> 0.5
 *   - "200+10%"    -> 220   (10% of the left value, like a phone calculator)
 *   - "200−10%"    -> 180
 *   - "200×10%"    -> 20
 */
function evaluate(expr) {
  const tokens = tokenize(expr);
  if (tokens.length === 0) throw new CalcError('Nothing to calculate');
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (t, ...ops) => t && t.type === 'op' && ops.includes(t.value);

  function parseExpression() {
    let left = parseTerm();
    while (isOp(peek(), '+', '−')) {
      const op = tokens[pos++].value;
      const right = parseTerm();
      const operand = right.percent ? left.value * right.value : right.value;
      left = { value: op === '+' ? left.value + operand : left.value - operand, percent: false };
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    while (isOp(peek(), '×', '÷')) {
      const op = tokens[pos++].value;
      const right = parseUnary();
      if (op === '÷') {
        if (right.value === 0) throw new CalcError('Cannot divide by zero');
        left = { value: left.value / right.value, percent: false };
      } else {
        left = { value: left.value * right.value, percent: false };
      }
    }
    return left;
  }

  function parseUnary() {
    const t = peek();
    if (isOp(t, '−', '+')) {
      pos++;
      const inner = parseUnary();
      return { value: t.value === '−' ? -inner.value : inner.value, percent: inner.percent };
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t || t.type !== 'num') throw new CalcError('Incomplete expression');
    pos++;
    let value = t.value;
    let percent = false;
    while (peek() && peek().type === 'pct') {
      pos++;
      value /= 100;
      percent = true;
    }
    return { value, percent };
  }

  const result = parseExpression();
  if (pos < tokens.length) throw new CalcError('Invalid expression');
  if (!Number.isFinite(result.value)) throw new CalcError('Result is too large');

  // Round away floating point noise (0.1 + 0.2 -> 0.3)
  return Number(result.value.toPrecision(12)) || 0;
}

function formatNumber(n) {
  return String(n).replace('-', '−');
}

function prettify(expr) {
  return expr
    .replace(/([+−×÷])/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^([+−]) /, '$1')
    .replace(/([×÷]) ([+−]) /g, '$1 $2');
}

/* ---------- 2. Calculator state ---------- */

class Calculator {
  constructor() {
    this.reset();
  }

  reset() {
    this.expr = '';
    this.error = null;
    this.justEvaluated = false;
    this.result = '';
    this.lastExpr = '';
  }

  get lastNumber() {
    return (this.expr.match(/[\d.]*$/) || [''])[0];
  }

  /** Starts fresh after an error or a finished calculation. */
  startFresh() {
    if (this.error) this.reset();
    if (this.justEvaluated) {
      this.expr = '';
      this.justEvaluated = false;
      this.result = '';
      this.lastExpr = '';
    }
  }

  inputDigit(d) {
    this.startFresh();
    if (this.expr.endsWith('%')) return;
    const seg = this.lastNumber;
    if (seg === '0') {
      if (d === '0') return;
      this.expr = this.expr.slice(0, -1) + d;
      return;
    }
    if (seg.replace('.', '').length >= MAX_DIGITS) return;
    this.expr += d;
  }

  inputDecimal() {
    this.startFresh();
    if (this.expr.endsWith('%')) return;
    const seg = this.lastNumber;
    if (seg.includes('.')) return;
    this.expr += seg === '' ? '0.' : '.';
  }

  inputOperator(op) {
    if (this.error) this.reset();
    if (this.justEvaluated) {
      this.justEvaluated = false;
      this.lastExpr = '';
    }
    let e = this.expr;
    if (e.endsWith('.')) e = e.slice(0, -1);
    if (e === '') {
      this.expr = op === '−' ? '−' : '';
      return;
    }
    const last = e.slice(-1);
    if (OPERATORS.includes(last)) {
      // Allow a negative sign after × or ÷ (e.g. 5×−3)
      if (op === '−' && (last === '×' || last === '÷')) {
        this.expr = e + op;
        return;
      }
      e = e.replace(/[+−×÷]+$/, '');
      if (e === '') {
        this.expr = op === '−' ? '−' : '';
        return;
      }
    }
    this.expr = e + op;
  }

  inputPercent() {
    if (this.error) {
      this.reset();
      return;
    }
    if (this.justEvaluated) {
      this.justEvaluated = false;
      this.lastExpr = '';
    }
    if (!/[\d%]$/.test(this.expr)) return;
    this.expr += '%';
  }

  backspace() {
    if (this.error) {
      this.reset();
      return;
    }
    this.justEvaluated = false;
    this.lastExpr = '';
    this.expr = this.expr.slice(0, -1);
  }

  clearAll() {
    this.reset();
  }

  /** Returns a history entry, or null if nothing needs to be saved. */
  equals() {
    if (this.error || !this.expr) return null;
    let e = this.expr;
    if (e.endsWith('.')) e = e.slice(0, -1);
    const pretty = prettify(e);
    let value;
    try {
      value = evaluate(e);
    } catch (err) {
      if (err instanceof CalcError) {
        this.error = err.message;
        return null;
      }
      throw err;
    }
    const plain = !/[+−×÷%]/.test(e.slice(1));
    const resultStr = formatNumber(value);
    this.result = resultStr;
    this.lastExpr = pretty;
    this.expr = /^[\d.−]+$/.test(resultStr) ? resultStr : '';
    this.justEvaluated = true;
    return plain ? null : { expression: pretty, result: resultStr };
  }

  /** Live result shown while typing, or null. */
  get preview() {
    if (this.error || this.justEvaluated) return null;
    const e = this.expr.replace(/[+−×÷.]+$/, '');
    if (!e) return null;
    if (!(/[+−×÷]/.test(e.slice(1)) || e.includes('%'))) return null;
    try {
      return formatNumber(evaluate(e));
    } catch (err) {
      return null;
    }
  }

  get mainText() {
    if (this.error) return this.error;
    if (this.justEvaluated) return this.result;
    return prettify(this.expr) || '0';
  }

  get subText() {
    if (this.error) return prettify(this.expr);
    if (this.justEvaluated) return this.lastExpr + ' =';
    const p = this.preview;
    return p === null ? '' : '= ' + p;
  }

  /** Plain number string for the clipboard, or null. */
  get copyValue() {
    let v = null;
    if (this.error) return null;
    if (this.justEvaluated) v = this.result;
    else if (this.preview !== null) v = this.preview;
    else if (/^[\d.−]+$/.test(this.expr)) v = this.expr.replace(/\.$/, '');
    return v === null || v === '' ? null : v.replace('−', '-');
  }

  loadValue(str) {
    this.reset();
    const clean = String(str).replace('-', '−');
    if (/^[\d.−]+$/.test(clean)) this.expr = clean;
  }
}

/* ---------- 3. UI ---------- */

function safeGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function safeSet(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* storage unavailable */ }
}

function loadHistory() {
  try {
    const data = JSON.parse(safeGet(STORAGE_KEYS.history) || '[]');
    if (!Array.isArray(data)) return [];
    return data
      .filter((h) => h && typeof h.expression === 'string' && typeof h.result === 'string')
      .slice(0, MAX_HISTORY);
  } catch (e) {
    return [];
  }
}

function initApp() {
  const calc = new Calculator();
  let history = loadHistory();

  const $ = (id) => document.getElementById(id);
  const els = {
    display: $('display'),
    main: $('display-main'),
    sub: $('display-sub'),
    keys: $('keys'),
    copyBtn: $('copy-btn'),
    historyPanel: $('history-panel'),
    historyList: $('history-list'),
    clearHistory: $('clear-history'),
    historyToggle: $('history-toggle'),
    themeToggle: $('theme-toggle'),
    toast: $('toast'),
  };

  /* --- Rendering --- */

  function render() {
    const text = calc.mainText;
    els.main.textContent = text;
    els.sub.textContent = calc.subText;
    els.display.classList.toggle('is-error', Boolean(calc.error));

    els.main.classList.remove('size-md', 'size-sm', 'size-xs');
    if (!calc.error) {
      if (text.length > 22) els.main.classList.add('size-xs');
      else if (text.length > 15) els.main.classList.add('size-sm');
      else if (text.length > 10) els.main.classList.add('size-md');
    }
    els.main.scrollLeft = els.main.scrollWidth;
  }

  function renderHistory() {
    els.historyList.textContent = '';
    history.forEach((entry, index) => {
      const li = document.createElement('li');
      li.className = 'history-item';

      const use = document.createElement('button');
      use.type = 'button';
      use.className = 'history-use';
      use.dataset.index = String(index);
      use.dataset.role = 'use';
      use.title = 'Use this result';
      const expr = document.createElement('span');
      expr.className = 'history-expr';
      expr.textContent = entry.expression + ' =';
      const res = document.createElement('span');
      res.className = 'history-result';
      res.textContent = entry.result;
      use.append(expr, res);

      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'history-copy';
      copy.dataset.index = String(index);
      copy.dataset.role = 'copy';
      copy.title = 'Copy result';
      copy.setAttribute('aria-label', 'Copy result ' + entry.result);
      copy.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';

      li.append(use, copy);
      els.historyList.append(li);
    });
    const empty = history.length === 0;
    els.historyPanel.classList.toggle('is-empty', empty);
    els.clearHistory.disabled = empty;
  }

  function saveHistory() {
    safeSet(STORAGE_KEYS.history, JSON.stringify(history));
  }

  /* --- Toast & copy --- */

  let toastTimer;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1700);
  }

  async function copyText(text) {
    if (text === null || text === undefined || text === '') {
      showToast('Nothing to copy yet');
      return;
    }
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
    }
    showToast(ok ? 'Copied ' + text : 'Copy failed. Select the number and copy it manually.');
  }

  /* --- Actions --- */

  function perform(action, value) {
    switch (action) {
      case 'digit': calc.inputDigit(value); break;
      case 'decimal': calc.inputDecimal(); break;
      case 'operator': calc.inputOperator(value); break;
      case 'percent': calc.inputPercent(); break;
      case 'delete': calc.backspace(); break;
      case 'clear': calc.clearAll(); break;
      case 'equals': {
        const entry = calc.equals();
        if (entry) {
          history.unshift({ ...entry, time: Date.now() });
          history = history.slice(0, MAX_HISTORY);
          saveHistory();
          renderHistory();
        }
        break;
      }
      default: return;
    }
    render();
  }

  els.keys.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (btn) perform(btn.dataset.action, btn.dataset.value);
  });

  els.copyBtn.addEventListener('click', () => copyText(calc.copyValue));

  els.historyList.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-index]');
    if (!btn) return;
    const entry = history[Number(btn.dataset.index)];
    if (!entry) return;
    if (btn.dataset.role === 'copy') {
      copyText(entry.result.replace('−', '-'));
    } else {
      calc.loadValue(entry.result);
      render();
      els.historyPanel.classList.remove('open');
      els.historyToggle.setAttribute('aria-expanded', 'false');
    }
  });

  els.clearHistory.addEventListener('click', () => {
    history = [];
    saveHistory();
    renderHistory();
    showToast('History cleared');
  });

  els.historyToggle.addEventListener('click', () => {
    const open = els.historyPanel.classList.toggle('open');
    els.historyToggle.setAttribute('aria-expanded', String(open));
  });

  /* --- Theme --- */

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    els.themeToggle.setAttribute(
      'aria-label',
      theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
    );
  }

  applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

  els.themeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    safeSet(STORAGE_KEYS.theme, next);
  });

  /* --- Keyboard --- */

  const keyMap = new Map();
  els.keys.querySelectorAll('button[data-key]').forEach((btn) => {
    btn.dataset.key.split(' ').forEach((k) => keyMap.set(k, btn));
  });

  document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + C copies the result when no text is selected
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      const selection = window.getSelection ? window.getSelection().toString() : '';
      if (!selection) {
        e.preventDefault();
        copyText(calc.copyValue);
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Let Enter activate header buttons when they have focus
    if (e.key === 'Enter' && e.target.closest && e.target.closest('button') && !e.target.closest('#keys')) {
      return;
    }

    const btn = keyMap.get(e.key);
    if (!btn) return;
    e.preventDefault();
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 120);
    perform(btn.dataset.action, btn.dataset.value);
  });

  renderHistory();
  render();
}

if (typeof document !== 'undefined') {
  initApp();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Calculator, evaluate, CalcError };
}
