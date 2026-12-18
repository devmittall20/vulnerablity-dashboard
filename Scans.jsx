import React,{useContext,useEffect,useState} from 'react';
import axios from 'axios';
import {History,FileCheck2} from 'lucide-react';
import {AuthContext} from './AuthContext';
const Scans=()=>{
 const {token}=useContext(AuthContext);const [scans,setScans]=useState([]);const [loading,setLoading]=useState(true);
 useEffect(()=>{axios.get('/api/scans',{headers:{Authorization:`Bearer ${token}`}}).then(r=>setScans(r.data)).catch(()=>setScans([])).finally(()=>setLoading(false));},[token]);
 return <main className="main-content"><header style={{marginBottom:'2rem'}}><div style={{display:'flex',alignItems:'center',gap:'.7rem'}}><History color="var(--primary)"/><h1>Scan History</h1></div><p style={{color:'var(--text-muted)',marginTop:'.5rem'}}>Recent report imports and finding counts.</p></header>
 {loading?<p>Loading scan history…</p>:scans.length===0?<div className="card"><h3>No scan imports yet</h3><p style={{color:'var(--text-muted)',marginTop:'.5rem'}}>Authorized analysts can import a supported report to begin tracking findings.</p></div>:
 <div className="card" style={{overflowX:'auto'}}><table><thead><tr><th>Scanner</th><th>Imported by</th><th>Imported</th><th>Findings</th></tr></thead><tbody>{scans.map(s=><tr key={s.id}><td><FileCheck2 size={15} style={{display:'inline',marginRight:'.5rem'}}/>{s.scanner_name}</td><td>{s.user?.name||'Unknown'}</td><td>{new Date(s.scan_date).toLocaleString()}</td><td>{s._count?.vulnerabilities??0}</td></tr>)}</tbody></table></div>}
 </main>;
};
export default Scans;
