import React,{useContext,useEffect,useState} from 'react';
import axios from 'axios';
import {Server,ShieldAlert,Activity,Search} from 'lucide-react';
import {AuthContext} from './AuthContext';

const Assets=()=>{
 const {token}=useContext(AuthContext);
 const [assets,setAssets]=useState([]);
 const [loading,setLoading]=useState(true);
 const [query,setQuery]=useState('');
 useEffect(()=>{axios.get('/api/assets',{headers:{Authorization:`Bearer ${token}`}}).then(r=>setAssets(r.data)).catch(()=>setAssets([])).finally(()=>setLoading(false));},[token]);
 const filtered=assets.filter(a=>[a.hostname,a.ip_address,a.os||''].join(' ').toLowerCase().includes(query.toLowerCase()));
 return <main className="main-content">
  <header style={{marginBottom:'2rem'}}><div style={{display:'flex',alignItems:'center',gap:'.7rem'}}><Server color="var(--primary)"/><h1>Asset Inventory</h1></div><p style={{color:'var(--text-muted)',marginTop:'.5rem'}}>Infrastructure assets discovered through imported scan reports.</p></header>
  <div className="card" style={{marginBottom:'1.2rem'}}><div style={{display:'flex',alignItems:'center',gap:'.7rem'}}><Search size={17}/><input className="input-field" style={{margin:0}} placeholder="Search hostname, IP, or OS..." value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
  {loading?<p>Loading assets…</p>:filtered.length===0?<div className="card"><h3>No assets found</h3><p style={{color:'var(--text-muted)',marginTop:'.5rem'}}>Import a supported scan report to populate the inventory.</p></div>:
  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))',gap:'1rem'}}>{filtered.map(a=><article className="card" key={a.id}>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'.6rem'}}><strong>{a.hostname}</strong><span className="badge badge-tag">{a.criticality}</span></div>
   <p style={{color:'var(--text-muted)',marginTop:'.35rem'}}>{a.ip_address} · {a.os||'OS unknown'}</p>
   <div style={{display:'flex',gap:'1rem',marginTop:'1.2rem',flexWrap:'wrap'}}><span><Activity size={14} style={{display:'inline'}}/> {a.open_findings} open</span><span><ShieldAlert size={14} style={{display:'inline'}}/> {a.critical_findings} critical</span></div>
   <div style={{marginTop:'.9rem',fontSize:'.85rem',color:'var(--text-muted)'}}>Total findings: {a.total_findings} · Aggregate risk: {a.aggregate_risk}</div>
  </article>)}</div>}
 </main>;
};
export default Assets;
