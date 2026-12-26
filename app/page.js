'use client';
import { useEffect, useState } from 'react';
import { db } from '../lib/db';
import { tr } from '../lib/i18n';
import Dashboard from './Dashboard';
export default function Page() {
  const [user, setUser] = useState(null), [msg, setMsg] = useState('');
  const [lang, setLang] = useState('en'), [recover, setRecover] = useState(false), t = tr(lang);
  useEffect(() => {
    setLang(localStorage.getItem('lang') || 'en');
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/money-ledger-web/sw.js');
    const { data } = db.auth.onAuthStateChange((event, s) => { if (event === 'PASSWORD_RECOVERY') setRecover(true); setUser(s?.user ?? null); });
    return () => data.subscription.unsubscribe();
  }, []);
  async function auth(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const signup = e.nativeEvent.submitter.value === 'up';
    const { error } = await db.auth[signup ? 'signUp' : 'signInWithPassword'](f);
    setMsg(error ? error.message : signup ? t('Check your email.') : '');
  }
  async function reset(e) {
    const email = e.currentTarget.form.email.value;
    if (!email) return setMsg(t('Email'));
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/money-ledger-web/' });
    setMsg(error ? error.message : t('Check your email.'));
  }
  async function newPassword(e) {
    e.preventDefault();
    const { error } = await db.auth.updateUser({ password: e.currentTarget.password.value });
    if (error) setMsg(error.message); else { setRecover(false); setMsg(''); }
  }
  const top = <><select aria-label="Language" value={lang} onChange={e => { setLang(e.target.value); localStorage.setItem('lang', e.target.value); }}>
    <option value="en">English</option><option value="bn">বাংলা</option></select><a href="/money-ledger-web/privacy/">{t('Privacy policy')}</a></>;
  if (recover) return <form onSubmit={newPassword}>{top}<input name="password" type="password" minLength={8} required placeholder={t('New password')} /><button>{t('Save')}</button><p>{msg}</p></form>;
  if (user) return <>{top}<Dashboard key={user.id} uid={user.id} lang={lang} /></>;
  return <form onSubmit={auth}>{top}<h1>{t('Money ledger')}</h1>
    <input name="email" type="email" placeholder={t('Email')} required />
    <input name="password" type="password" placeholder={t('Password')} minLength={8} required />
    <button value="in">{t('Log in')}</button><button value="up">{t('Create account')}</button>
    <button type="button" onClick={reset}>{t('Forgot password')}</button><p>{msg}</p></form>;
}
