import React,{useContext,useEffect,useMemo,useState} from 'react';
import axios from 'axios';
import {AuthContext} from './AuthContext';
import {History,Search,ShieldCheck,ArrowRight} from 'lucide-react';
import toast from 'react-hot-toast';
const AuditTimeline=()=>{
 const {token}=useContext(AuthContext);const [events,setEvents]=useState([]),[loading,setLoading]=useState(true),[query,setQuery]=useState('');
 useEffect(()=>{axios.get('/api/audit',{headers:{Authorization:`Bearer ${token}`}}).then(r=>setEvents(r.data)).catch(()=>toast.error('Unable to load audit history')).finally(()=>setLoading(false));},[token]);
 const filtered=useMemo(()=>events.filter(e=>[e.actor,e.asset?.hostname,e.asset?.ip_address,e.vulnerability?.title,e.vulnerability?.cve_id,e.old_status,e.new_status].join(' ').toLowerCase().includes(query.toLowerCase())),[events,query]);
 return <main className="main-content">
  <header style={{marginBottom:'1.5rem'}}><div style={{display:'flex',alignItems:'center',gap:'.7rem'}}><History color="var(--primary)"/><h1>Evidence & Audit Timeline</h1></div><p style={{color:'var(--text-muted)',marginTop:'.5rem'}}>Trace who changed remediation status, when it changed, and which finding was affected.</p></header>
  <section className="card" style={{display:'flex',alignItems:'center',gap:'.7rem',marginBottom:'1rem'}}><ShieldCheck color="var(--primary)"/><div><strong>Accountability record</strong><p style={{color:'var(--text-muted)',fontSize:'.85rem',marginTop:'.2rem'}}>Latest 200 recorded remediation status changes. This is an application audit trail, not a tamper-proof or externally certified log.</p></div></section>
  <section className="card" style={{padding:'1rem',marginBottom:'1rem',display:'flex',alignItems:'center',gap:'.7rem'}}><Search size={17}/><input className="input-field" style={{margin:0}} placeholder="Search actor, CVE, host, status..." value={query} onChange={e=>setQuery(e.target.value)}/></section>
  {loading?<p>Loading audit events…</p>:filtered.length===0?<section className="card"><h3>No audit events found</h3><p style={{color:'var(--text-muted)',marginTop:'.4rem'}}>Status changes will appear here as the team manages findings.</p></section>:
   <section style={{display:'grid',gap:'.75rem'}}>{filtered.map(e=><article className="card" key={e.id} style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) auto',gap:'1rem',alignItems:'center'}}>
    <div><div style={{display:'flex',gap:'.5rem',alignItems:'center',flexWrap:'wrap'}}><strong>{e.actor}</strong><span style={{color:'var(--text-muted)',fontSize:'.8rem'}}>changed remediation status</span></div><h3 style={{marginTop:'.5rem'}}>{e.vulnerability?.title||'Finding'}</h3><p style={{fontSize:'.83rem',color:'var(--text-muted)',marginTop:'.25rem'}}>{e.asset?.hostname||'Unknown asset'} · {e.asset?.ip_address||'No IP'} · {e.vulnerability?.cve_id||'No CVE'}</p><div style={{display:'flex',alignItems:'center',gap:'.55rem',marginTop:'.7rem',flexWrap:'wrap'}}><span className="badge badge-tag">{e.old_status}</span><ArrowRight size={14} color="var(--text-muted)"/><span className="badge badge-tag">{e.new_status}</span></div>{e.notes&&<p style={{fontSize:'.82rem',marginTop:'.6rem',color:'var(--text-muted)'}}>{e.notes}</p>}</div>
    <time style={{fontSize:'.78rem',color:'var(--text-muted)',textAlign:'right',whiteSpace:'nowrap'}}>{new Date(e.created_at).toLocaleString()}</time>
   </article>)}</section>}
 </main>;
};
export default AuditTimeline;
