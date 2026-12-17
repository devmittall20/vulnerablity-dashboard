const { Readable } = require('node:stream');
const { XMLParser, XMLValidator } = require('fast-xml-parser');
const csv = require('csv-parser');

const normalizeSeverity = severity => {
  const s = String(severity ?? '').trim().toLowerCase();
  if (s.includes('critical') || s === '4' || s === '5') return 'Critical';
  if (s.includes('high') || s === '3') return 'High';
  if (s.includes('medium') || s.includes('moderate') || s === '2') return 'Medium';
  if (s.includes('low') || s === '1') return 'Low';
  return 'Low';
};
const asArray = value => value == null ? [] : Array.isArray(value) ? value : [value];
const text = value => value && typeof value === 'object' ? (value['#text'] ?? '') : (value ?? '');
const firstValue = (...values) => values.find(value => value !== undefined && value !== null && String(value).trim() !== '');
const normalize = (asset, vuln) => {
  const title = String(firstValue(vuln.title, vuln.name) || '').trim();
  if (!title) return null;
  const raw = firstValue(vuln.cvss_score, vuln.cvss_base_score, vuln.cvss);
  const score = raw === undefined ? null : Number(raw);
  return {
    asset: {
      ip_address: String(firstValue(asset.ip_address, asset.ip, asset.hostname, 'Unknown')).slice(0, 255),
      hostname: String(firstValue(asset.hostname, 'Unknown Host')).slice(0, 255),
      os: String(asset.os || '').slice(0, 255)
    },
    vulnerability: {
      title: title.slice(0, 500),
      cve_id: vuln.cve_id ? String(vuln.cve_id).slice(0, 32) : null,
      severity: vuln.severity ? normalizeSeverity(vuln.severity) : (score !== null && score >= 9 ? 'Critical' : score !== null && score >= 7 ? 'High' : score !== null && score >= 4 ? 'Medium' : 'Low'),
      cvss_score: Number.isFinite(score) && score >= 0 && score <= 10 ? score : null,
      description: String(vuln.description || 'No description provided.').slice(0, 20000),
      remediation_steps: String(vuln.remediation_steps || '').slice(0, 20000)
    }
  };
};
const parseXML = buffer => {
  const xml = buffer.toString('utf8');
  if (XMLValidator.validate(xml) !== true) throw new Error('The uploaded XML file is malformed.');
  const data = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', processEntities: false }).parse(xml);
  const hosts = data?.NessusClientData_v2?.Report?.ReportHost || data?.report?.host || data?.NmapRun?.host || [];
  const output = [];
  for (const host of asArray(hosts)) {
    const tags = asArray(host?.HostProperties?.tag);
    const hostname = tags.find(tag => tag['@_name'] === 'host-fqdn')?.['#text'] || host?.hostnames?.hostname?.['@_name'] || 'Unknown Host';
    const os = tags.find(tag => tag['@_name'] === 'operating-system')?.['#text'] || host?.os?.osmatch?.['@_name'] || '';
    const ip = host?.['@_ip'] || host?.['@_name'] || host?.address?.['@_addr'] || hostname;
    for (const item of asArray(host?.ReportItem || host?.vulnerability || [])) {
      const row = normalize(
        { ip_address: ip, hostname, os },
        {
          title: item?.['@_pluginName'] || item?.title || item?.name,
          cve_id: item?.cve,
          severity: item?.risk_factor || item?.['@_severity'] || item?.severity,
          cvss_score: firstValue(item?.cvss_base_score, item?.cvss),
          description: text(item?.description),
          remediation_steps: text(item?.solution || item?.remediation)
        }
      );
      if (row) output.push(row);
    }
  }
  if (!output.length) throw new Error('No supported vulnerability records were found in this XML file. No sample findings were added.');
  return output;
};
const normalizeHeader = header => header.trim().toLowerCase().replace(/[\\s-]+/g, '_').replace(/[^a-z0-9_]/g, '');
const parseCSV = buffer => new Promise((resolve, reject) => {
  const results = [];
  Readable.from([buffer], { objectMode: false }).pipe(csv()).on('data', row => {
    const v = Object.fromEntries(Object.entries(row).map(([key, value]) => [normalizeHeader(key), value]));
    const item = normalize(
      { ip_address: firstValue(v.ip, v.ip_address, v.host_ip, v.host, v.hostname), hostname: firstValue(v.hostname, v.host_name, v.host), os: firstValue(v.os, v.operating_system, v.os_name) },
      {
        title: firstValue(v.title, v.vulnerability, v.vulnerability_title, v.name),
        cve_id: firstValue(v.cve, v.cve_id),
        severity: firstValue(v.severity, v.risk, v.risk_factor),
        cvss_score: firstValue(v.cvss, v.cvss_score, v.cvss_base_score),
        description: v.description,
        remediation_steps: firstValue(v.remediation, v.remediation_steps, v.solution)
      }
    );
    if (item) results.push(item);
  }).on('end', () => results.length ? resolve(results) : reject(new Error('No supported vulnerability records were found in this CSV file. No sample findings were added.'))).on('error', reject);
});
const parseBuffer = async (buffer, type) => {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('A file buffer is required.');
  if (type === 'xml') return parseXML(buffer);
  if (type === 'csv') return parseCSV(buffer);
  throw new Error('Unsupported file format. Use XML or CSV.');
};
module.exports = { parseBuffer, normalizeSeverity };
