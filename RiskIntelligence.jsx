import React,{useContext,useEffect,useMemo,useState} from 'react';
import axios from 'axios';
import {BrainCircuit,TrendingUp} from 'lucide-react';
import {AuthContext} from './AuthContext';
const RiskIntelligence=()=>{
 const {token}=useContext(AuthContext);const [items,setItems]=useState([]);const [loading,setLoading]=useState(true);
 useEffect(()=>{axios.get('/api/vulnerabilities',{headers:{Authorization:`Bearer ${token}`}}).then(r=>setItems(r.data)).catch(()=>setItems([])).finally(()=>setLoading(false));},[token]);
 const ranked=useMemo(()=>items.filter(v=>!['Resolved','Verified','Risk Accepted'].includes(v.status)).sort((a,b)=>b.risk_score-a.risk_score).slice(0,15),[items]);
 const factors=v=>[v.asset?.exposure==='External'?'Internet-facing asset':'Internal asset',`${v.asset?.criticality||'Medium'} asset criticality`,v.vulnerability?.cvss_score==null?'CVSS score unavailable':`CVSS ${v.vulnerability.cvss_score}`];
 return <main className="main-content"><header style={{marginBottom:'2rem'}}><div style={{display:'flex',alignItems:'center',gap:'.7rem'}}><BrainCircuit color="var(--primary)"/><h1>Risk Intelligence</h1></div><p style={{color:'var(--text-muted)',marginTop:'.5rem'}}>Explainable prioritization using CVSS, asset criticality, and exposure. Scores are decision support, not a certified risk rating.</p></header>
 <div className="card" style={{marginBottom:'1.2rem',display:'flex',alignItems:'center',gap:'.8rem'}}><TrendingUp color="var(--primary)"/><div><strong>Prioritization model</strong><p style={{color:'var(--text-muted)',fontSize:'.88rem',marginTop:'.25rem'}}>Base CVSS × asset criticality factor × external exposure factor, capped at 10.</p></div></div>
 {loading?<p>Calculating priorities…</p>:ranked.length===0?<div className="card">No active findings are available yet.</div>:<div style={{display:'grid',gap:'.9rem'}}>{ranked.map((v,i)=><article className="card" key={v.id}><div style={{display:'flex',justifyContent:'space-between',gap:'1rem',alignItems:'flex-start'}}><div><div style={{color:'var(--text-muted)',fontSize:'.75rem'}}>PRIORITY {i+1}</div><h3 style={{marginTop:'.3rem'}}>{v.vulnerability?.title}</h3><p style={{color:'var(--text-muted)',marginTop:'.3rem'}}>{v.asset?.hostname} · {v.asset?.ip_address} · {v.vulnerability?.cve_id||'No CVE'}</p></div><div style={{textAlign:'right'}}><strong style={{fontSize:'1.5rem'}}>{Number(v.risk_score).toFixed(2)}</strong><div style={{color:'var(--text-muted)',fontSize:'.75rem'}}>Risk score / 10</div></div></div><div style={{display:'flex',gap:'.5rem',flexWrap:'wrap',marginTop:'1rem'}}>{factors(v).map(x=><span className="badge badge-tag" key={x}>{x}</span>)}</div></article>)}</div>}
 </main>;
};
export default RiskIntelligence;
