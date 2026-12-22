(function () {
  const L = window.Logic;
  const KEY = 'spendwise-v1';
  const COLORS = ['#5eeab0', '#6aa8ff', '#b493ff', '#ffc766', '#ff7a85', '#5ad1e6', '#f29be0', '#a5d86b', '#8a93a3'];
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  let state = load();
  let month = today.slice(0, 7);
  let editing = null;

  function load() {
    const empty = { expenses: [], budget: 0, currency: '৳' };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (!saved || !Array.isArray(saved.expenses)) return empty;
      return { ...empty, ...saved };
    } catch { return empty; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { alert('Your browser blocked saving. Changes will be lost when you close the page.'); }
  }
  const money = n => (n < 0 ? '-' : '') + state.currency + Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const color = name => COLORS[L.CATEGORIES.indexOf(name)] || COLORS[8];
  function el(tag, text, props) {
    const node = Object.assign(document.createElement(tag), props);
    if (text != null) node.textContent = text;
    return node;
  }

  function render() {
    const list = L.inMonth(state.expenses, month);
    const total = L.sum(list);
    const days = L.daysElapsed(month, today);
    $('currency').value = state.currency;
    $('spent').textContent = money(total);
    $('left').textContent = state.budget ? money(state.budget - total) : 'Not set';
    $('left').classList.toggle('over', state.budget > 0 && total > state.budget);
    $('average').textContent = money(days ? total / days : 0);

    const used = state.budget ? total / state.budget : 0;
    $('budgetBar').style.width = Math.min(used, 1) * 100 + '%';
    $('budgetBar').className = used > 1 ? 'over' : used > 0.8 ? 'warn' : '';
    $('budgetText').textContent = state.budget
      ? `${Math.round(used * 100)}% of ${money(state.budget)} used` : 'Set a monthly budget to track it';
    $('budgetInput').value = state.budget || '';

    $('insights').replaceChildren(...L.insights(state.expenses, month, state.budget, today, money).map(t => el('li', t)));
    renderHistory(list);
    renderDonut(list, total);
    renderTrend();
  }

  function renderHistory(list) {
    const q = $('search').value.trim().toLowerCase();
    const cat = $('filter').value;
    const rows = list.filter(e => (!cat || e.category === cat) && e.note.toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date));
    $('list').replaceChildren(...(rows.length ? rows.map(e => {
      const li = el('li');
      const info = el('div', e.note || e.category);
      info.append(el('small', `${e.category} · ${e.date}`));
      const actions = el('div', null, { className: 'inline' });
      actions.append(
        el('button', 'Edit', { className: 'ghost', onclick: () => startEdit(e) }),
        el('button', 'Delete', { className: 'ghost', onclick: () => remove(e) }));
      li.append(info, el('strong', money(e.amount)), actions);
      return li;
    }) : [el('li', 'No transactions to show.', { className: 'muted' })]));
  }

  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, text) {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (text != null) node.textContent = text;
    return node;
  }
  function openCategory(name) { $('filter').value = name; show('history'); render(); }

  function renderDonut(list, total) {
    const parts = L.byCategory(list);
    const chart = svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': 'Spending by category' });
    const R = 70, C = 2 * Math.PI * R;
    let offset = 0;
    chart.append(svg('circle', { cx: 100, cy: 100, r: R, fill: 'none', stroke: '#ffffff10', 'stroke-width': 24 }));
    for (const p of parts) {
      const length = p.total / total * C;
      const arc = svg('circle', { cx: 100, cy: 100, r: R, fill: 'none', stroke: color(p.name), 'stroke-width': 24,
        'stroke-dasharray': `${length} ${C - length}`, 'stroke-dashoffset': -offset,
        transform: 'rotate(-90 100 100)', 'data-key': p.name });
      arc.append(svg('title', {}, `${p.name}: ${money(p.total)}`));
      arc.onclick = () => openCategory(p.name);
      chart.append(arc);
      offset += length;
    }
    chart.append(svg('text', { x: 100, y: 105, 'text-anchor': 'middle' }, money(total)));
    $('donut').replaceChildren(chart);
    $('legend').replaceChildren(...parts.map(p => {
      const li = el('li', null, { onclick: () => openCategory(p.name), tabIndex: 0 });
      li.onkeydown = ev => { if (ev.key === 'Enter') openCategory(p.name); };
      const name = el('span');
      const dot = el('b');
      dot.style.background = color(p.name);
      name.append(dot, p.name);
      li.append(name, el('span', money(p.total)));
      return li;
    }));
  }

  function renderTrend() {
    const months = [-5, -4, -3, -2, -1, 0].map(i => L.shiftMonth(month, i));
    const totals = months.map(m => L.sum(L.inMonth(state.expenses, m)));
    const max = Math.max(...totals, 1);
    const chart = svg('svg', { viewBox: '0 0 360 220', role: 'img', 'aria-label': 'Spending over six months' });
    months.forEach((m, i) => {
      const h = totals[i] / max * 160, x = 12 + i * 58;
      const bar = svg('rect', { x, y: 190 - h, width: 40, height: Math.max(h, 2), rx: 6,
        fill: m === month ? '#5eeab0' : '#6aa8ff', 'data-key': m });
      bar.append(svg('title', {}, `${m}: ${money(totals[i])}`));
      bar.onclick = () => { month = m; $('month').value = m; render(); };
      const [y, mm] = m.split('-').map(Number);
      chart.append(bar,
        svg('text', { x: x + 20, y: 208, 'text-anchor': 'middle' }, new Date(y, mm - 1).toLocaleString('en-US', { month: 'short' })),
        svg('text', { x: x + 20, y: 182 - h, 'text-anchor': 'middle' }, totals[i] ? Math.round(totals[i]).toLocaleString('en-US') : ''));
    });
    $('trend').replaceChildren(chart);
  }

  function show(view) {
    document.querySelectorAll('.view').forEach(v => (v.hidden = v.id !== view));
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  }
  function resetForm() {
    editing = null;
    $('expenseForm').reset();
    $('date').value = today;
    $('formTitle').textContent = $('submit').textContent = 'Add expense';
    $('cancel').hidden = true;
  }
  function startEdit(e) {
    editing = e.id;
    for (const k of ['amount', 'category', 'date', 'note']) $(k).value = e[k];
    $('formTitle').textContent = 'Edit expense';
    $('submit').textContent = 'Save changes';
    $('cancel').hidden = false;
    show('dashboard');
    $('amount').focus();
  }
  function remove(e) {
    if (!confirm(`Delete ${money(e.amount)} (${e.note || e.category})?`)) return;
    state.expenses = state.expenses.filter(x => x.id !== e.id);
    if (editing === e.id) resetForm();
    save(); render();
  }
  function demoData() {
    if (state.expenses.length && !confirm('Replace your current data with demo data?')) return;
    const items = [['Housing', 9000, 'Room rent', 1], ['Food', 450, 'Groceries', 2], ['Transport', 120, 'Bus fare', 3],
      ['Bills', 800, 'Internet', 5], ['Education', 1500, 'Course books', 8], ['Food', 320, 'Lunch', 11],
      ['Entertainment', 400, 'Movie night', 14], ['Shopping', 1800, 'Shoes', 17], ['Health', 350, 'Medicine', 20]];
    state.expenses = [];
    for (let back = 5; back >= 0; back--) {
      const m = L.shiftMonth(today.slice(0, 7), -back);
      items.forEach(([category, amount, note, day], i) => {
        const date = `${m}-${pad(day)}`;
        if (date <= today) state.expenses.push({ id: `${date}-${i}`, category, note, date,
          amount: Math.round(amount * (1 + ((back * 7 + i * 3) % 9 - 4) / 25)) });
      });
    }
    state.budget = 16000;
    save(); render();
  }

  for (const c of L.CATEGORIES) $('category').append(el('option', c));
  $('filter').append(el('option', 'All categories', { value: '' }), ...L.CATEGORIES.map(c => el('option', c)));
  $('month').value = month;
  resetForm();

  $('tabs').onclick = e => { if (e.target.dataset.view) show(e.target.dataset.view); };
  $('month').onchange = e => { month = e.target.value || today.slice(0, 7); e.target.value = month; render(); };
  $('currency').onchange = e => { state.currency = e.target.value; save(); render(); };
  $('search').oninput = $('filter').onchange = () => render();
  $('cancel').onclick = resetForm;
  $('demo').onclick = demoData;
  $('budgetForm').onsubmit = e => {
    e.preventDefault();
    state.budget = Math.max(0, Number($('budgetInput').value) || 0);
    save(); render();
  };
  $('expenseForm').onsubmit = e => {
    e.preventDefault();
    const amount = Math.round(Number($('amount').value) * 100) / 100;
    if (!(amount > 0)) return;
    const entry = { id: editing || Date.now().toString(36) + Math.random().toString(36).slice(2),
      amount, category: $('category').value, date: $('date').value, note: $('note').value.trim() };
    state.expenses = [...state.expenses.filter(x => x.id !== entry.id), entry];
    month = entry.date.slice(0, 7);
    $('month').value = month;
    resetForm(); save(); render();
  };
  $('export').onclick = () => {
    const url = URL.createObjectURL(new Blob(['\ufeff' + L.toCSV(state.expenses)], { type: 'text/csv' }));
    el('a', null, { href: url, download: 'spendwise.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  render();
})();
