const { Readable } = require('node:stream');
const { XMLParser, XMLValidator } = require('fast-xml-parser');
const csv = require('csv-parser');

const normalizeSeverity = severity => {
  const s=String(severity ?? '').trim().toLowerCase();
  if (s.includes('critical') || s==='4' || s==='5') return 'Critical';
  if (s.includes('high') || s==='3') return 'High';
  if (s.includes('medium') || s.includes('moderate') || s==='2') return 'Medium';
  if (s.includes('low') || s==='1') return 'Low';
  return 'Low';
};
const asArray=v=>v==null?[]:Array.isArray(v)?v:[v];
const text=v=>v&&typeof v==='object'?(v['#text']??''):(v??'');
const normalize=(asset,vuln)=>{
 const title=String(vuln.title||vuln.name||'').trim(); if(!title)return null;
 const raw=vuln.cvss_score??vuln.cvss_base_score??vuln.cvss;
 const score=raw===''||raw==null?null:Number(raw);
 return {asset:{ip_address:String(asset.ip_address||asset.ip||asset.hostname||'Unknown').slice(0,255),hostname:String(asset.hostname||'Unknown Host').slice(0,255),os:String(asset.os||'').slice(0,255)},vulnerability:{title:title.slice(0,500),cve_id:vuln.cve_id?String(vuln.cve_id).slice(0,32):null,severity:vuln.severity?normalizeSeverity(vuln.severity):(score!==null&&score>=9?'Critical':score!==null&&score>=7?'High':score!==null&&score>=4?'Medium':'Low'),cvss_score:Number.isFinite(score)&&score>=0&&score<=10?score:null,description:String(vuln.description||'No description provided.').slice(0,20000),remediation_steps:String(vuln.remediation_steps||'').slice(0,20000)}};
};
const parseXML=buffer=>{
 const xml=buffer.toString('utf8'); if(XMLValidator.validate(xml)!==true)throw new Error('The uploaded XML file is malformed.');
 const data=new XMLParser({ignoreAttributes:false,attributeNamePrefix:'@_',processEntities:false}).parse(xml);
 const hosts=data?.NessusClientData_v2?.Report?.ReportHost||data?.report?.host||data?.NmapRun?.host||[],output=[];
 for(const host of asArray(hosts)){
  const tags=asArray(host?.HostProperties?.tag);
  const hostname=tags.find(t=>t['@_name']==='host-fqdn')?.['#text']||host?.hostnames?.hostname?.['@_name']||'Unknown Host';
  const os=tags.find(t=>t['@_name']==='operating-system')?.['#text']||host?.os?.osmatch?.['@_name']||'';
  const ip=host?.['@_ip']||host?.['@_name']||host?.address?.['@_addr']||hostname;
  for(const item of asArray(host?.ReportItem||host?.vulnerability||[])){
   const row=normalize({ip_address:ip,hostname,os},{title:item?.['@_pluginName']||item?.title||item?.name,cve_id:item?.cve,severity:item?.risk_factor||item?.['@_severity']||item?.severity,cvss_score:item?.cvss_base_score||item?.cvss,description:text(item?.description),remediation_steps:text(item?.solution||item?.remediation)});
   if(row)output.push(row);
  }
 }
 if(!output.length)throw new Error('No supported vulnerability records were found in this XML file. No sample findings were added.');
 return output;
};
const parseCSV=buffer=>new Promise((resolve,reject)=>{
 const results=[];
 Readable.from([buffer], { objectMode: false }).pipe(csv()).on('data',row=>{
  const v=Object.fromEntries(Object.entries(row).map(([k,value])=>[k.trim().toLowerCase(),value]));
  const item=normalize({ip_address:v.ip||v.ip_address||v.host||v.hostname,hostname:v.hostname||v.host,os:v.os},{title:v.title||v.vulnerability||v.name,cve_id:v.cve||v.cve_id,severity:v.severity||v.risk,cvss_score:v.cvss||v.cvss_score,description:v.description,remediation_steps:v.remediation||v.solution});
  if(item)results.push(item);
 }).on('end',()=>results.length?resolve(results):reject(new Error('No supported vulnerability records were found in this CSV file. No sample findings were added.'))).on('error',reject);
});
const parseBuffer=async(buffer,type)=>{
 if(!Buffer.isBuffer(buffer))throw new TypeError('A file buffer is required.');
 if(type==='xml')return parseXML(buffer);
 if(type==='csv')return parseCSV(buffer);
 throw new Error('Unsupported file format. Use XML or CSV.');
};
module.exports={parseBuffer,normalizeSeverity};
