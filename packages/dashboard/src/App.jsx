import React, { useState, useEffect } from 'react';
import { Shield, ShieldAlert, Plus, RefreshCw, Key, Lock, Loader2 } from 'lucide-react';

const SERVER_URL=import.meta.env.VITE_API_URL || "http://localhost:5000"
const API_BASE = 'http://localhost:5000/api/v1/admin';

let sessionStartTime = null;

export default function App() {
  const [isBackendAwake, setIsBackendAwake] = useState(false);
  const [pingAttempts, setPingAttempts] = useState(0);

  const [licenses, setLicenses] = useState([]);
  const [clientName, setClientName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [loading, setLoading] = useState(false);

  const [authToken, setAuthToken] = useState(localStorage.getItem('veto_token') || '');

  useEffect(() => {
    let interval;

    const checkServerHealth = async () => {
      try {
        // Ping the public health endpoint we built in Step 1
        const res = await fetch(`${SERVER_URL}/health`);
        if (res.ok) {
          setIsBackendAwake(true);
          clearInterval(interval);
        }
      } catch (err) {
        // Server is still cold/sleeping
        setPingAttempts(prev => prev + 1);
      }
    };

    // Run immediately on boot
    checkServerHealth();

    // Keep hammering the server every 4 seconds until it wakes up
    interval = setInterval(checkServerHealth, 4000);

    return () => clearInterval(interval);
  }, []);

  const authFetch = (url, options = {}) => {
    return fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        'Content-Type': 'application/json',
        'x-veto-admin-token': authToken // Attach the secret key
      }
    });
  };

 const fetchLicenses = async () => {
    if (!authToken || !isBackendAwake) return;
    try {
      const res = await authFetch(`${API_BASE}/licenses`);
      if (res.status === 401) {
        alert("Invalid Admin Token.");
        setAuthToken('');
        localStorage.removeItem('veto_token');
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) setLicenses(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (isBackendAwake && authToken) {
      fetchLicenses();
    }
  }, [authToken, isBackendAwake]);

const createLicense = async (e) => {
    e.preventDefault();
    if (!clientName || !projectName) return;
    setLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/licenses`, {
        method: 'POST',
        body: JSON.stringify({ clientName, projectName })
      });
      if (res.ok) {
        if (typeof pendo !== 'undefined') {
          pendo.track("license_created", {
            clientName: clientName,
            projectName: projectName,
            totalLicensesAfterCreation: licenses.length + 1
          });
        }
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

  const toggleSwitch = async (id, currentStatus) => {
    const reason = !currentStatus ? "Subscription active" : prompt("Enter revocation reason:", "Account suspended.");
    if (reason === null) return;

    try {
      const res = await authFetch(`${API_BASE}/licenses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !currentStatus, revocationReason: reason })
      });
      if (res.ok) {
        const license = licenses.find(l => l._id === id);
        if (typeof pendo !== 'undefined') {
          if (currentStatus) {
            pendo.track("kill_switch_activated", {
              licenseId: id,
              clientName: license?.clientName || 'Unknown',
              projectName: license?.projectName || 'Unknown',
              revocationReason: reason,
              previousStatus: "active"
            });
          } else {
            pendo.track("kill_switch_deactivated", {
              licenseId: id,
              clientName: license?.clientName || 'Unknown',
              projectName: license?.projectName || 'Unknown',
              previousRevocationReason: license?.revocationReason || 'Unknown'
            });
          }
        }
        fetchLicenses();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!isBackendAwake) {
    return (
      <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#0f172a', color: '#fff', textAlign: 'center', padding: '1rem' }}>
        <div style={{ maxWidth: '450px', background: '#1e293b', padding: '3rem', borderRadius: '12px', border: '1px solid #334155', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)' }}>
          <div style={{ color: '#38bdf8', animation: 'spin 2s linear infinite', display: 'inline-block', marginBottom: '1.5rem' }}>
            <Loader2 size={48} />
          </div>
          
          {/* Keyframe animation injected inline for the spinner */}
          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>

          <h1 style={{ fontSize: '1.6rem', margin: '0 0 0.75rem 0', color: '#f8fafc' }}>
            Waking Up Veto Matrix...
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.95rem', lineHeight: '1.5', margin: 0 }}>
            The backend server is currently spinning up from cold storage on Render's free tier. This typically takes up to 60 seconds. Please hold tight.
          </p>
          
          {pingAttempts > 2 && (
            <div style={{ marginTop: '1.5rem', fontSize: '0.8rem', color: '#64748b', background: '#0f172a', padding: '0.5rem', borderRadius: '6px', fontFamily: 'monospace' }}>
              Connection Handshakes Attempted: {pingAttempts}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!authToken) {
    return (
      <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#0f172a' }}>
        <form 
          onSubmit={(e) => {
            e.preventDefault();
            const tokenValue = e.target.elements.tokenInput.value.trim();
            localStorage.setItem('veto_token', tokenValue);
            setAuthToken(tokenValue);
            sessionStartTime = Date.now();
            if (typeof pendo !== 'undefined') {
              pendo.track("admin_authenticated", {
                auth_method: "token",
                session_start_time: new Date().toISOString()
              });
            }
          }}
          style={{ background: '#1e293b', padding: '2.5rem', borderRadius: '12px', width: '100%', maxWidth: '400px', border: '1px solid #334155', textAlign: 'center' }}
        >
          <div style={{ color: '#38bdf8', display: 'inline-block', marginBottom: '1rem' }}><Lock size={48} /></div>
          <h1 style={{ color: '#fff', fontSize: '1.5rem', margin: '0 0 0.5rem 0' }}>Veto Dashboard Lock</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '1.5rem' }}>Enter your VETO_ADMIN_SECRET token parameter to continue.</p>
          <input 
            type="password" 
            name="tokenInput"
            placeholder="Paste your admin secret token..." 
            style={{ width: '100%', padding: '0.75rem 1rem', background: '#0f172a', border: '1px solid #475569', borderRadius: '6px', color: '#fff', boxSizing: 'border-box', marginBottom: '1rem' }}
            required
          />
          <button type="submit" style={{ width: '100%', padding: '0.75rem', background: '#38bdf8', color: '#0f172a', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
            Unlock Dashboard
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', borderBottom: '1px solid #334155', paddingBottom: '1rem' }}>
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#38bdf8', margin: 0 }}>
          <Shield size={32} /> VETO // Management Panel
        </h1>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button onClick={() => {
            if (typeof pendo !== 'undefined') {
              pendo.track("admin_session_locked", {
                session_duration: sessionStartTime ? Math.round((Date.now() - sessionStartTime) / 1000) : null,
                licenses_count: licenses.length
              });
            }
            localStorage.removeItem('veto_token');
            setAuthToken('');
            setLicenses([]);
          }} style={{ background: '#334155', border: 'none', color: '#f8fafc', padding: '0.4rem 0.8rem', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}>
            Lock Panel
          </button>
          <button onClick={fetchLicenses} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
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

              {/* // packages/dashboard/src/App.jsx (Add this inside the lic.map loop) */}

{/* DOMAIN WHITELIST MANAGEMENT BLOCK */}
<div style={{ marginTop: '1rem', borderTop: '1px solid #334155', paddingTop: '0.75rem' }}>
  <div style={{ fontSize: '0.85rem', color: '#38bdf8', marginBottom: '0.5rem', fontWeight: 'bold' }}>🔒 ALLOWED DOMAINS WHITELIST:</div>
  
  {/* Current Whitelisted Tags */}
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
    {lic.allowedDomains && lic.allowedDomains.length > 0 ? (
      lic.allowedDomains.map((domain, index) => (
        <span key={index} style={{ background: '#334155', color: '#f8fafc', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          {domain}
          <button 
            onClick={async () => {
              const updatedList = lic.allowedDomains.filter(d => d !== domain);
              const res = await fetch(`http://localhost:5000/api/v1/admin/licenses/${lic._id}/whitelist`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ allowedDomains: updatedList })
              });
              if (res.ok && typeof pendo !== 'undefined') {
                pendo.track("domain_removed_from_whitelist", {
                  licenseId: lic._id,
                  clientName: lic.clientName,
                  projectName: lic.projectName,
                  removedDomain: domain,
                  totalDomainsAfterRemoval: updatedList.length
                });
              }
              fetchLicenses(); // Refresh UI state
            }}
            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 0, fontSize: '0.75rem', fontWeight: 'bold' }}
          >
            ×
          </button>
        </span>
      ))
    ) : (
      <span style={{ fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic' }}>Open Season (All Domains Allowed)</span>
    )}
  </div>

  {/* Inline Add Domain Action */}
  <form 
    onSubmit={async (e) => {
      e.preventDefault();
      const inputEl = e.target.elements[`domain-${lic._id}`];
      const newDomain = inputEl.value.trim();
      if (!newDomain) return;

      const currentList = lic.allowedDomains || [];
      if (!currentList.includes(newDomain.toLowerCase())) {
        const updatedList = [...currentList, newDomain];
        
        const res = await fetch(`http://localhost:5000/api/v1/admin/licenses/${lic._id}/whitelist`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ allowedDomains: updatedList })
        });
        
        if (res.ok) {
          if (typeof pendo !== 'undefined') {
            pendo.track("domain_added_to_whitelist", {
              licenseId: lic._id,
              clientName: lic.clientName,
              projectName: lic.projectName,
              addedDomain: newDomain,
              totalDomainsAfterAdd: updatedList.length
            });
          }
          inputEl.value = '';
          fetchLicenses(); // Refresh UI state
        }
      }
    }}
    style={{ display: 'flex', gap: '0.5rem' }}
  >
    <input 
      type="text" 
      name={`domain-${lic._id}`}
      placeholder="e.g. staging.client.com" 
      style={{ padding: '0.25rem 0.5rem', background: '#0f172a', border: '1px solid #475569', borderRadius: '4px', color: '#fff', fontSize: '0.75rem', flex: 1 }}
    />
    <button type="submit" style={{ padding: '0.25rem 0.75rem', background: '#38bdf8', color: '#0f172a', border: 'none', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold', cursor: 'pointer' }}>
      Add
    </button>
  </form>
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