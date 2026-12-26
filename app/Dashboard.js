'use client';
import { useEffect, useState } from 'react';
import { db } from '../lib/db';
import Chart from './Chart';
import { tr } from '../lib/i18n';
const TABLES = ['profiles','categories','budgets','transactions','savings_goals'];
async function all(table) {
  let rows = [];
  for (let i = 0; ; i += 500) {
    const { data, error } = await db.from(table).select().order(table === 'transactions' ? 'id' : 'user_id').range(i, i + 499);
    if (error) throw error;
    rows = rows.concat(data);
    if (data.length < 500) return rows;
  }
}
const key = t => JSON.stringify([t.date, t.category, t.type, Number(t.amount), t.note]);
const BASE = ['Accommodation','Food and groceries','Transportation','Utilities','Education','Healthcare','Debt repayments'];
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

export default function Dashboard({ uid, lang }) {
  const t_ = tr(lang), [offline, setOffline] = useState(false);
  const [month, setMonth] = useState(today().slice(0, 7));
  const [d, setD] = useState(null), [edit, setEdit] = useState(null), [msg, setMsg] = useState('');

  async function load() {
    const [y, m] = month.split('-').map(Number);
    const end = `${month}-${new Date(y, m, 0).getDate()}`;
    const res = await Promise.all([
      db.from('profiles').select(), db.from('categories').select(),
      db.from('budgets').select().eq('month', month),
      db.from('transactions').select().gte('date', `${month}-01`).lte('date', end).order('date', { ascending: false }),
      db.from('savings_goals').select().eq('month', month)]);
    const err = res.find(r => r.error);
    const cache = `ledger:${uid}:${month}`;
    if (err) {
      const old = localStorage.getItem(cache);
      if (old) { setD(JSON.parse(old)); setOffline(true); } else setMsg(err.error.message);
      return;
    }
    const [p, c, b, t, g] = res.map(r => r.data);
    const next = { month, cur: p[0]?.currency || 'BDT', cats: [...new Set([...BASE, ...c.map(x => x.name)])],
      budget: Object.fromEntries(b.map(x => [x.category, +x.amount])), tx: t, target: +(g[0]?.target || 0) };
    setD(next); setOffline(false); localStorage.setItem(cache, JSON.stringify(next));
  }
  useEffect(() => { if (month) load(); }, [month]);
  async function run(query) {
    const { error } = await query;
    setMsg(error ? error.message : t_('Saved.'));
    if (!error) await load();
    return !error;
  }
  if (!d || d.month !== month) return <p>{msg || t_('Loading…')}</p>;

  const sum = a => a.reduce((s, t) => s + Math.round(t.amount * 100), 0) / 100;
  const expenses = d.tx.filter(t => t.type === 'expense');
  const income = sum(d.tx.filter(t => t.type === 'income')), spent = sum(expenses), bal = Math.round((income - spent) * 100) / 100;
  const f = n => `${d.cur} ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  const cats = [...new Set([...d.cats, ...expenses.map(t => t.category)])];
  const progress = d.target > 0 ? Math.min(100, Math.max(0, bal / d.target * 100)) : 0;

  async function saveTx(e) {
    e.preventDefault();
    const form = e.currentTarget, v = Object.fromEntries(new FormData(form));
    if (v.type === 'income') v.category = 'Income';
    const ok = await run(edit ? db.from('transactions').update(v).eq('id', edit.id) : db.from('transactions').insert(v));
    if (ok) { setEdit(null); form.reset(); setMonth(v.date.slice(0, 7)); }
  }
  async function backup() {
    try {
      const data = {};
      for (const n of TABLES) data[n] = await all(n);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      a.download = 'ledger-backup.json'; a.click();
    } catch (e) { setMsg(e.message); }
  }
  async function restore(e) {
    const input = e.target, file = input.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!TABLES.every(n => Array.isArray(data[n]))) throw new Error(t_('Invalid backup file.'));
      const clean = n => data[n].map(({ user_id, id, ...row }) => row);
      const have = {};
      (await all('transactions')).forEach(x => have[key(x)] = (have[key(x)] || 0) + 1);
      const fresh = clean('transactions').filter(x => !(have[key(x)]-- > 0));
      for (const n of TABLES) {
        const rows = n === 'transactions' ? fresh : clean(n);
        if (!rows.length) continue;
        const { error } = await (n === 'transactions' ? db.from(n).insert(rows) : db.from(n).upsert(rows));
        if (error) throw error;
      }
      setMsg(t_('Saved.')); await load();
    } catch (err) { setMsg(err.message); }
    input.value = '';
  }

  return <>
    <h1>{t_('Money ledger')}</h1>
    {offline && <p className="bad">{t_('Offline: showing saved data. Changes are disabled.')}</p>}
    <fieldset disabled={offline} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />
    <select value={d.cur} onChange={e => run(db.from('profiles').upsert({ currency: e.target.value }))}>
      {['BDT','USD','EUR','GBP'].map(c => <option key={c}>{c}</option>)}</select>
    <p role="status">{msg}</p>
    <h2 className={bal < 0 ? 'bad' : ''}>{t_('Balance')}: {f(bal)}</h2>
    <p>{t_('Income')}: {f(income)}<br />{t_('Spent')}: {f(spent)}<br />{t_('Savings rate')}: {income > 0 ? (bal / income * 100).toFixed(1) + '%' : t_('No income yet')}<br />
      {t_('Savings target')}: {d.target > 0 ? progress.toFixed(1) + '% / ' + f(d.target) : '—'}</p>
    <div className="bar"><i style={{ width: progress + '%' }} /></div>

    <h2>{t_('Categories')}</h2>
    <Chart fmt={f} rows={cats.map(c => [t_(c), sum(expenses.filter(x => x.category === c))]).filter(r => r[1] > 0)} />
    {cats.map(c => {
      const used = sum(expenses.filter(t => t.category === c)), limit = d.budget[c] || 0, over = limit > 0 && used > limit;
      return <div key={c + month}>
        <span className={over ? 'bad' : ''}>{t_(c)}: {f(used)}{limit > 0 && ` / ${f(limit)}`}{over && ` (${t_('Over budget')})`}</span>
        <div className="bar"><i className={over ? 'o' : ''} style={{ width: (spent ? used / spent * 100 : 0) + '%' }} /></div>
        <input type="number" min="0" step="0.01" placeholder={t_('Budget')} defaultValue={limit || ''}
          onBlur={e => e.target.value !== '' && +e.target.value !== limit && run(db.from('budgets').upsert({ category: c, month, amount: e.target.value }))} />
      </div>;
    })}
    <form onSubmit={e => { e.preventDefault(); const form = e.currentTarget, name = form.name.value.trim();
      if (name) run(db.from('categories').upsert({ name })).then(ok => ok && form.reset()); }}>
      <input name="name" maxLength={30} placeholder={t_('Custom category')} /><button>{t_('Add category')}</button></form>
    <input type="number" min="0" step="0.01" key={'g' + month} placeholder={t_('Savings target')} defaultValue={d.target || ''}
      onBlur={e => e.target.value !== '' && +e.target.value !== d.target && run(db.from('savings_goals').upsert({ month, target: e.target.value }))} />

    <h2>{t_('Transaction')}</h2>
    <form onSubmit={saveTx} key={edit?.id || 'new'}>
      <select name="type" defaultValue={edit?.type || 'expense'}><option value="expense">{t_('Expense')}</option><option value="income">{t_('Income')}</option></select>
      <select name="category" defaultValue={edit?.category}>{cats.map(c => <option key={c} value={c}>{t_(c)}</option>)}</select>
      <input name="date" type="date" defaultValue={edit?.date || today()} required />
      <input name="amount" type="number" min="0.01" step="0.01" placeholder={t_('Amount')} defaultValue={edit?.amount} required />
      <input name="note" maxLength={60} placeholder={t_('Note')} defaultValue={edit?.note} />
      <button>{t_('Save')}</button>{edit && <button type="button" onClick={() => setEdit(null)}>{t_('Cancel')}</button>}
    </form>
    {d.tx.map(t => <p key={t.id}>{t.date} {t_(t.category)}: {t.type === 'income' ? '+' : '−'}{f(+t.amount)} {t.note}
      <button onClick={() => setEdit(t)}>{t_('Edit')}</button>
      <button onClick={() => confirm(t_('Delete?')) && run(db.from('transactions').delete().eq('id', t.id))}>{t_('Delete')}</button></p>)}

    <button onClick={backup}>{t_('Backup')}</button>
    <label>{t_('Restore')}<input type="file" accept=".json" onChange={restore} /></label>
    </fieldset>
    <button onClick={() => { Object.keys(localStorage).filter(k => k.startsWith('ledger:')).forEach(k => localStorage.removeItem(k)); db.auth.signOut({ scope: 'local' }); }}>{t_('Log out')}</button>
    <button onClick={async () => { if (!confirm(t_('Delete account') + '?')) return;
      const { error } = await db.rpc('delete_account'); if (error) setMsg(error.message); else db.auth.signOut({ scope: 'local' }); }}>{t_('Delete account')}</button>
  </>;
}
