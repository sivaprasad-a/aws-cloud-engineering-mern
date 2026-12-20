import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider, useAuth } from 'react-oidc-context';
import { InMemoryWebStorage, WebStorageStateStore } from 'oidc-client-ts';
import './style.css';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');
const authority = import.meta.env.VITE_COGNITO_AUTHORITY;
const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
const oidcConfig = authority && clientId ? {
  authority, client_id: clientId, redirect_uri: window.location.origin + '/',
  response_type: 'code', scope: 'openid email profile', automaticSilentRenew: false,
  userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
  onSigninCallback: () => window.history.replaceState({}, document.title, window.location.pathname)
} : null;

function Dashboard({ token, clearSession }) {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(API + path, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed: ' + response.status);
    return data;
  }, [token]);

  const refresh = useCallback(async () => setTasks(await request('/api/tasks')), [request]);
  useEffect(() => {
    let active = true;
    request('/api/tasks').then(data => { if (active) setTasks(data); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request]);

  async function perform(action) {
    setBusy(true); setNotice(''); setError('');
    try { await action(); } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function add(e) {
    e.preventDefault();
    await perform(async () => {
      await request('/api/tasks', { method: 'POST', body: JSON.stringify({ title }) });
      setTitle(''); await refresh(); setNotice('Task created.');
    });
  }

  async function upload(e) {
    e.preventDefault();
    if (!file) return;
    await perform(async () => {
      const post = await request('/api/uploads', { method: 'POST', body: JSON.stringify({ contentType: file.type, size: file.size }) });
      const form = new FormData();
      Object.entries(post.fields).forEach(([name, value]) => form.append(name, value));
      form.append('file', file);
      const response = await fetch(post.url, { method: 'POST', body: form });
      if (!response.ok) throw new Error('S3 rejected the upload. Check policy, type, size and CORS.');
      setNotice('Uploaded to the private S3 bucket.'); setFile(null);
    });
  }

  return <main>
    <header><div><h1>CloudTasks</h1><p>{token ? 'Authenticated AWS MERN lab' : 'Local demonstration · fake data only'}</p></div>
      {clearSession && <button onClick={clearSession}>Clear local session</button>}</header>
    {error && <div role="alert" className="error">{error}</div>}
    {notice && <div role="status" className="notice">{notice}</div>}
    <section><h2>Tasks</h2>
      <form onSubmit={add}><label htmlFor="title">New task</label><div className="row">
        <input id="title" value={title} maxLength={120} onChange={e => setTitle(e.target.value)} required/>
        <button disabled={busy || !title.trim()}>Add task</button></div></form>
      <div className="row spread"><span>{tasks.length} shown</span><button disabled={busy} onClick={() => perform(refresh)}>Refresh</button></div>
      {loading ? <p>Loading…</p> : tasks.length === 0 ? <p>No tasks yet.</p> :
        <ul>{tasks.map(task => <li key={task._id}>
          <label><input type="checkbox" checked={task.completed} disabled={busy}
            onChange={e => { const completed = e.target.checked; perform(async () => {
              await request('/api/tasks/' + task._id, { method: 'PATCH', body: JSON.stringify({ completed }) });
              await refresh();
            }); }}/><span>{task.title}</span></label>
          <div className="row"><span>{task.processed ? 'Processed' : 'Not processed'}</span>
            <button disabled={busy || task.processed} onClick={() => perform(async () => {
              await request('/api/tasks/' + task._id + '/process', { method: 'POST' });
              setNotice('Job accepted. Refresh to see worker result.');
            })}>Process</button></div></li>)}</ul>}
    </section>
    <section><h2>Private S3 upload (optional AWS lab)</h2>
      <form onSubmit={upload}><label htmlFor="file">JPEG, PNG or PDF up to 5 MiB</label>
      <input id="file" type="file" accept="image/jpeg,image/png,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} />
      <button disabled={busy || !file}>Upload directly to S3</button></form>
    </section>
  </main>;
}

function SecureDashboard() {
  const auth = useAuth();
  if (auth.isLoading) return <main><p>Checking session…</p></main>;
  if (auth.error) return <main><p role="alert">Login failed.</p><button onClick={() => auth.signinRedirect()}>Try again</button></main>;
  if (!auth.isAuthenticated || auth.user?.expired) return <main><h1>CloudTasks</h1>
    <p>Sign in with your lab Cognito account.</p><button onClick={() => auth.signinRedirect()}>Sign in</button></main>;
  return <Dashboard token={auth.user.access_token} clearSession={() => auth.removeUser()}/>;
}

function App() {
  if (oidcConfig) return <AuthProvider {...oidcConfig}><SecureDashboard/></AuthProvider>;
  if (authority || clientId) return <main><p role="alert">Set both Cognito configuration values.</p></main>;
  if (import.meta.env.PROD) return <main><h1>CloudTasks</h1><p>Frontend deployed. Configure Cognito and the HTTPS API URL to enable cloud tasks.</p></main>;
  return <Dashboard/>;
}
createRoot(document.getElementById('root')).render(<App/>);
