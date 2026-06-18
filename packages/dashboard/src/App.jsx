import React, { useState, useEffect } from 'react';
import { Shield, ShieldAlert, Plus, RefreshCw, Key } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api/v1/admin';

export default function App() {
  const [licenses, setLicenses] = useState([]);
  const [clientName, setClientName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(false);

  // Fetch licenses from Express backend
  const fetchLicenses = async () => {
    try {
      const res = await fetch(`${API_BASE}/licenses`);
      const data = await res.json();
      if (Array.isArray(data)) setLicenses(data);
    } catch (err) {
      console.error("Error connecting to Veto server:", err);
    }
  };

  useEffect(() => {
    fetchLicenses();
  }, []);

  // Handle onboarding a new project
  const createLicense = async (e) => {
    e.preventDefault();
    if (!clientName || !projectName) return;
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/licenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientName, projectName })
      });
      if (res.ok) {
        setClientName('');
        setProjectName('');
        fetchLicenses();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Flip the active state of a license deployment
  const toggleSwitch = async (id, currentStatus) => {
    const reason = !currentStatus ? "Subscription active" : prompt("Enter revocation reason:", "Account suspended: Payment terms violated.");
    if (reason === null) return; // Cancelled prompt

    try {
      const res = await fetch(`${API_BASE}/licenses/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentStatus, revocationReason: reason })
      });
      if (res.ok) fetchLicenses();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', borderBottom: '1px solid #334155', paddingBottom: '1rem' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8', margin: 0 }}>
          <Shield size={32} /> VETO // Management Panel
        </h1>
        <button onClick={fetchLicenses} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <RefreshCw size={16} /> Refresh
        </button>
      </header>

      {/* Onboarding Form */}
      <section style={{ background: '#1e293b', padding: '1.5rem', borderRadius: '8px', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.2rem', marginTop: 0, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Plus size={18}/> Protect New Project</h2>
        <form onSubmit={createLicense} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <input type="text" placeholder="Client Name (e.g., Acme Corp)" value={clientName} onChange={e => setClientName(e.target.value)} style={{ padding: '0.5rem 1rem', background: '#0f172a', border: '1px solid #475569', borderRadius: '4px', color: '#fff', flex: 1 }} required />
          <input type="text" placeholder="Project Name (e.g., Delivery API)" value={projectName} onChange={e => setProjectName(e.target.value)} style={{ padding: '0.5rem 1rem', background: '#0f172a', border: '1px solid #475569', borderRadius: '4px', color: '#fff', flex: 1 }} required />
          <button type="submit" disabled={loading} style={{ padding: '0.5rem 1.5rem', background: '#0284c7', border: 'none', borderRadius: '4px', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>
            {loading ? 'Generating...' : 'Deploy Guard'}
          </button>
        </form>
      </section>

      {/* Projects List Grid */}
      <section>
        <h2 style={{ fontSize: '1.2rem', marginBottom: '1rem' }}>Monitored Deployments ({licenses.length})</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '1.5rem' }}>
          {licenses.map((lic) => (
            <div key={lic._id} style={{ background: lic.isActive ? '#1e293b' : '#311015', border: `1px solid ${lic.isActive ? '#334155' : '#991b1b'}`, borderRadius: '8px', padding: '1.25rem', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#f8fafc' }}>{lic.projectName}</h3>
                  <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#94a3b8' }}>Client: {lic.clientName}</p>
                </div>
                <button onClick={() => toggleSwitch(lic._id, lic.isActive)} style={{ padding: '0.4rem 0.8rem', borderRadius: '4px', border: 'none', fontWeight: 'bold', cursor: 'pointer', background: lic.isActive ? '#ef4444' : '#22c55e', color: '#fff', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  {lic.isActive ? <ShieldAlert size={16}/> : <Shield size={16}/>}
                  {lic.isActive ? 'TRIGGER KILL' : 'RE-ACTIVATE'}
                </button>
              </div>

              <div style={{ background: '#0f172a', padding: '0.75rem', borderRadius: '4px', fontSize: '0.8rem', fontFamily: 'monospace' }}>
                <div style={{ color: '#38bdf8', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}><Key size={12}/> API KEY:</div>
                <div style={{ color: '#94a3b8', wordBreak: 'break-all' }}>{lic.apiKey}</div>
                <div style={{ color: '#38bdf8', margin: '0.5rem 0 0.25rem 0' }}>PRODUCT ID:</div>
                <div style={{ color: '#fff' }}>{lic.productId}</div>
              </div>
              
              <div style={{ marginTop: '1rem', borderTop: '1px solid #334155', paddingTop: '0.75rem' }}>
  <div style={{ fontSize: '0.85rem', color: '#38bdf8', marginBottom: '0.5rem', fontWeight: 'bold' }}>📡 LIVE ENVIRONMENT TELEMETRY:</div>
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8rem', color: '#94a3b8' }}>
    <div><strong>Server Host:</strong> <span style={{color: '#fff'}}>{lic.telemetry?.lastSeenHost || 'N/A'}</span></div>
    <div><strong>Server IP:</strong> <span style={{color: '#fff'}}>{lic.telemetry?.lastSeenIp || 'N/A'}</span></div>
    <div><strong>Node Env:</strong> <span style={{color: '#fff', color: lic.telemetry?.nodeEnv === 'production' ? '#22c55e' : '#eab308'}}>{lic.telemetry?.nodeEnv || 'N/A'}</span></div>
    <div><strong>Total Sync Pings:</strong> <span style={{color: '#38bdf8'}}>{lic.telemetry?.totalHits || 0}</span></div>
  </div>
  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem', fontFamily: 'monospace' }}>
    Platform: {lic.telemetry?.platform || 'Unknown OS'}
  </div>
</div>

              {!lic.isActive && (
                <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: '#fca5a5', background: '#7f1d1d', padding: '0.5rem', borderRadius: '4px' }}>
                  <strong>Block Reason:</strong> {lic.revocationReason}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}