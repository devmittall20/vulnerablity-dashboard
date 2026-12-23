const calculateRiskScore=(cvssScore,criticality='Medium',exposure='Internal')=>{
 const base=cvssScore!==null&&cvssScore!==undefined&&Number.isFinite(Number(cvssScore))?Math.max(0,Math.min(10,Number(cvssScore))):5;
 const criticalityMultiplier=({Critical:1.5,High:1.2,Medium:1,Low:0.8})[criticality]||1;
 return Math.min(Number((base*criticalityMultiplier*(exposure==='External'?1.2:1)).toFixed(2)),10);
};
const getSeverityFromCVSS=score=>{if(score==null||!Number.isFinite(Number(score)))return 'Low';const n=Number(score);if(n>=9)return 'Critical';if(n>=7)return 'High';if(n>=4)return 'Medium';return 'Low';};
const generateTags=description=>{const d=String(description||'').toLowerCase(),tags=[];if(d.includes('sql injection')||d.includes('cross-site scripting')||d.includes('xss'))tags.push('OWASP-Top10');if(d.includes('password')||d.includes('authentication')||d.includes('credential'))tags.push('ISO-27001');return tags.length?[...new Set(tags)].join(', '):null;};
module.exports={calculateRiskScore,getSeverityFromCVSS,generateTags};
