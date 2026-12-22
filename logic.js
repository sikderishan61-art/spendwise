// Pure calculations, shared by the app and the tests.
(function (root) {
  const CATEGORIES = ['Food', 'Transport', 'Housing', 'Bills', 'Shopping', 'Health', 'Education', 'Entertainment', 'Other'];
  const sum = list => Math.round(list.reduce((t, e) => t + e.amount, 0) * 100) / 100;
  const inMonth = (list, month) => list.filter(e => e.date.startsWith(month));

  function shiftMonth(month, by) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + by, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function daysIn(month) {
    const [y, m] = month.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }
  // Days of the month that have happened, relative to today (YYYY-MM-DD).
  function daysElapsed(month, today) {
    const current = today.slice(0, 7);
    if (month < current) return daysIn(month);
    return month > current ? 0 : Number(today.slice(8));
  }
  function byCategory(list) {
    return CATEGORIES.map(name => ({ name, total: sum(list.filter(e => e.category === name)) }))
      .filter(c => c.total > 0).sort((a, b) => b.total - a.total);
  }
  function insights(all, month, budget, today, money) {
    const list = inMonth(all, month);
    if (!list.length) return ['Add an expense to see insights for this month.'];
    const total = sum(list), out = [];
    const top = byCategory(list)[0];
    out.push(`${top.name} is your biggest category: ${money(top.total)} (${Math.round(top.total / total * 100)}%).`);
    const current = month === today.slice(0, 7);
    const day = current ? Number(today.slice(8)) : 31;
    const upTo = l => l.filter(e => Number(e.date.slice(8)) <= day);
    const before = sum(upTo(inMonth(all, shiftMonth(month, -1))));
    if (before > 0) {
      const change = Math.round((sum(upTo(list)) - before) / before * 100);
      const period = current ? 'the same days last month' : 'the month before';
      out.push(change === 0 ? `Spending is level with ${period}.`
        : `Spending is ${Math.abs(change)}% ${change > 0 ? 'higher' : 'lower'} than ${period}.`);
    }
    const big = list.reduce((a, b) => (b.amount > a.amount ? b : a));
    out.push(`Largest expense: ${money(big.amount)} for ${big.note || big.category}.`);
    if (budget > 0 && current) {
      const projected = total / Number(today.slice(8)) * daysIn(month);
      out.push(`At this pace you will spend about ${money(projected)}, ${projected > budget ? 'over' : 'within'} your budget.`);
    }
    return out;
  }
  function toCSV(list) {
    const cell = v => {
      let s = String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
      return '"' + s.replace(/"/g, '""') + '"';
    };
    return ['Date,Category,Amount,Note', ...list.map(e => [e.date, e.category, e.amount, e.note].map(cell).join(','))].join('\n');
  }
  const api = { CATEGORIES, sum, inMonth, shiftMonth, daysIn, daysElapsed, byCategory, insights, toCSV };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Logic = api;
})(this);
