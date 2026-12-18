import React,{useContext,useEffect,useMemo,useState} from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {AuthContext} from './AuthContext';
import {ClipboardCheck,Clock3,AlertTriangle,CalendarClock,Search,ArrowUpRight} from 'lucide-react';

const CLOSED=new Set(['Resolved','Verified','Risk Accepted']);
const SLA_DAYS={Critical:1,High:7,Medium:30,Low:90};
const addDays=(date,days)=>{const d=new Date(date);d.setDate(d.getDate()+days);return d;};
const dateInput=d=>{const x=new Date(d);return Number.isNaN(x.getTime())?'':x.toISOString().slice(0,10);};
const daysLeft=d=>Math.ceil((new Date(d).setHours(23,59,59,999)-Date.now())/86400000);
const RemediationCenter=()=>{
 const {token}=useContext(AuthContext);
 const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[query,setQuery]=useState(''),[filter,setFilter]=useState('Active'),[busy,setBusy]=useState('');
 const headers={Authorization:`Bearer ${token}`};
 const load=()=>axios.get('/api/vulnerabilities',{headers}).then(r=>setItems(r.data)).catch(()=>toast.error('Unable to load remediation queue')).finally(()=>setLoading(false));
 useEffect(()=>{load();},[token]);
 const active=useMemo(()=>items.filter(v=>!CLOSED.has(v.status)),[items]);
 const enriched=useMemo(()=>active.map(v=>({...v,deadlineState:!v.due_date?'Unscheduled':daysLeft(v.due_date)<0?'Overdue':daysLeft(v.due_date)<=3?'Due soon':'On track'})).filter(v=>{
  const text=[v.vulnerability?.title,v.vulnerability?.cve_id,v.asset?.hostname,v.asset?.ip_address].join(' ').toLowerCase();
  const q=text.includes(query.toLowerCase());
  return q&&(filter==='Active'||v.deadlineState===filter);
 }).sort((a,b)=>b.risk_score-a.risk_score),[active,query,filter]);
 const overdue=active.filter(v=>v.due_date&&daysLeft(v.due_date)<0).length;
 const unscheduled=active.filter(v=>!v.due_date).length;
 const setSla=async v=>{
  const days=SLA_DAYS[v.vulnerability?.severity]||30;
  const deadline=dateInput(addDays(new Date(),days));
  setBusy(v.id);
  try{await axios.put(`/api/vulnerabilities/${v.id}`,{due_date:deadline},{headers});toast.success(`SLA deadline set: ${deadline}`);await load();}
  catch{toast.error('Could not set remediation deadline');}
  finally{setBusy('');}
 };
 const setStatus=async(v,status)=>{
  setBusy(v.id);
  try{await axios.put(`/api/vulnerabilities/${v.id}`,{status},{headers});toast.success('Remediation status updated');await load();}
  catch{toast.error('Could not update status');}
  finally{setBusy('');}
 };
 const setDeadline=async(v,value)=>{
  if(!value)return;
  setBusy(v.id);
  try{await axios.put(`/api/vulnerabilities/${v.id}`,{due_date:value},{headers});toast.success('Deadline saved');await load();}
  catch{toast.error('Could not save deadline');}
  finally{setBusy('');}
 };
 const pill=(state)=>({display:'inline-flex',padding:'.25rem .55rem',borderRadius:'999px',fontSize:'.75rem',fontWeight:700,background:state==='Overdue'?'rgba(239,68,68,.15)':state==='Due soon'?'rgba(245,158,11,.15)':state==='On track'?'rgba(16,185,129,.13)':'rgba(148,163,184,.13)',color:state==='Overdue'?'#fca5a5':state==='Due soon'?'#fcd34d':state==='On track'?'#6ee7b7':'var(--text-muted)'});
 return <main className="main-content">
  <header style={{marginBottom:'1.5rem'}}><div style={{display:'flex',alignItems:'center',gap:'.7rem'}}><ClipboardCheck color="var(--primary)"/><h1>Remediation Command Center</h1></div><p style={{color:'var(--text-muted)',marginTop:'.5rem'}}>Turn vulnerability findings into accountable, time-bound remediation work.</p></header>
  <section style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:'1rem',marginBottom:'1.2rem'}}>
   {[{label:'Active findings',value:active.length,icon:AlertTriangle},{label:'Overdue',value:overdue,icon:Clock3},{label:'No SLA deadline',value:unscheduled,icon:CalendarClock},{label:'SLA policy',value:'1 / 7 / 30 / 90 days',icon:ClipboardCheck}].map(x=><article className="card" key={x.label}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><span style={{color:'var(--text-muted)',fontSize:'.78rem',textTransform:'uppercase'}}>{x.label}</span><x.icon size={17} color="var(--primary)"/></div><strong style={{fontSize:x.label==='SLA policy'?'1.1rem':'2rem',display:'block',marginTop:'.7rem'}}>{x.value}</strong></article>)}
  </section>
  <section className="card" style={{marginBottom:'1.2rem'}}><h3 style={{marginBottom:'.5rem'}}>Transparent remediation policy</h3><p style={{color:'var(--text-muted)',fontSize:'.88rem'}}>Suggested target windows: Critical 1 day, High 7 days, Medium 30 days, Low 90 days. These are configurable project defaults, not an external compliance certification. Set a deadline explicitly for each finding.</p></section>
  <section className="card" style={{padding:'1rem',marginBottom:'1rem'}}><div style={{display:'flex',gap:'.7rem',flexWrap:'wrap',alignItems:'center'}}><Search size={17}/><input className="input-field" style={{flex:'1 1 220px',margin:0}} placeholder="Search CVE, vulnerability, host, IP..." value={query} onChange={e=>setQuery(e.target.value)}/><select className="input-field" style={{width:'180px',margin:0}} value={filter} onChange={e=>setFilter(e.target.value)}><option>Active</option><option>Overdue</option><option>Due soon</option><option>On track</option><option>Unscheduled</option></select></div></section>
  {loading?<p>Loading remediation queue…</p>:enriched.length===0?<section className="card"><h3>No matching remediation work</h3><p style={{color:'var(--text-muted)',marginTop:'.4rem'}}>Import authorized scan results or change the filter to view findings.</p></section>:
  <section style={{display:'grid',gap:'.85rem'}}>{enriched.map(v=><article className="card" key={v.id}>
   <div style={{display:'flex',justifyContent:'space-between',gap:'1rem',flexWrap:'wrap'}}><div style={{minWidth:0,flex:'1 1 300px'}}><div style={{display:'flex',gap:'.5rem',alignItems:'center',flexWrap:'wrap'}}><span style={pill(v.deadlineState)}>{v.deadlineState}</span><span style={{fontSize:'.75rem',color:'var(--text-muted)'}}>{v.vulnerability?.severity} · Risk {Number(v.risk_score).toFixed(1)}/10</span></div><h3 style={{marginTop:'.6rem',overflowWrap:'anywhere'}}>{v.vulnerability?.title}</h3><p style={{fontSize:'.85rem',color:'var(--text-muted)',marginTop:'.25rem'}}>{v.asset?.hostname} · {v.asset?.ip_address} · {v.vulnerability?.cve_id||'No CVE reference'}</p></div>
   <div style={{display:'flex',flexDirection:'column',gap:'.45rem',minWidth:'170px'}}><label style={{fontSize:'.75rem',color:'var(--text-muted)'}}>Remediation deadline</label><input type="date" className="input-field" style={{margin:0}} value={v.due_date?dateInput(v.due_date):''} onChange={e=>setDeadline(v,e.target.value)} disabled={busy===v.id}/>{!v.due_date&&<button className="btn btn-secondary" onClick={()=>setSla(v)} disabled={busy===v.id}>Set suggested SLA</button>}</div></div>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'.75rem',marginTop:'1rem',paddingTop:'.8rem',borderTop:'1px solid var(--border-color)',flexWrap:'wrap'}}><span style={{fontSize:'.82rem',color:'var(--text-muted)'}}>Assigned: {v.user?.name||'Unassigned'} · Status: {v.status}</span><div style={{display:'flex',gap:'.5rem',alignItems:'center'}}><select className="input-field" style={{width:'155px',margin:0}} value={v.status} onChange={e=>setStatus(v,e.target.value)} disabled={busy===v.id}><option>Open</option><option>Assigned</option><option>In Progress</option><option>Resolved</option><option>Verified</option><option>Risk Accepted</option></select><a href="/vulnerabilities" style={{display:'inline-flex',alignItems:'center',gap:'.25rem',fontSize:'.8rem',color:'var(--primary)',textDecoration:'none'}}>Details <ArrowUpRight size={14}/></a></div></div>
  </article>)}</section>}
 </main>;
};
export default RemediationCenter;
