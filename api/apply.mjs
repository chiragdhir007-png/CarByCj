import { randomUUID } from 'node:crypto';

const origins = new Set(['https://carsbycj.ca', 'https://www.carsbycj.ca', 'https://carbycj.vercel.app']);
const consentText = "I agree to the Privacy Policy. I confirm the information provided is accurate. Submitting this form is not a credit application and no credit check is done. I consent to being contacted by phone, text and email about my request. I can withdraw consent at any time. Message & data rates may apply.";
const choices = {
  vehicle_type: ['car','truck','suv','van'],
  province: ['ON','QC'],
  credit_rating: ['excellent','good','fair','rebuilding','none_or_unsure'],
  housing_status: ['rent','own','family'],
  income_source: ['employed','self_employed','contract','retired','disability','student','not_working','other']
};

function normalize(body) {
  const data = body?.lead;
  if (data?.consent !== true || body.consent?.granted !== true ||
      body.consent.text !== consentText || data.company_website) return;
  const lead = {};
  for (const [key, options] of Object.entries(choices)) {
    if (!options.includes(data[key])) return;
    lead[key] = data[key];
  }
  const fields = ['city','full_name','email','phone'];
  if (['employed','self_employed','contract'].includes(data.income_source)) {
    fields.push('employer_name','job_title');
  }
  for (const key of fields) {
    const value = data[key];
    if (typeof value !== 'string' || !value.trim() || value.length > (key === 'city' ? 80 : 120) ||
        /[\x00-\x1f]/.test(value)) return;
    lead[key] = value.trim();
  }
  if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(lead.email) || !/^[2-9]\d{2}[2-9]\d{6}$/.test(lead.phone) ||
      !/\S+\s+\S+/.test(lead.full_name)) return;
  const limits = {age:[18,100], monthly_budget:[150,800], monthly_income:[0,999999],
    address_years:[0,20], address_months:[0,11], income_years:[0,20], income_months:[0,11]};
  if (data.housing_status !== 'family') limits.housing_payment = [0,999999];
  for (const [key,[min,max]] of Object.entries(limits)) {
    if (!Number.isInteger(data[key]) || data[key] < min || data[key] > max) return;
    lead[key] = data[key];
  }
  if (lead.monthly_budget % 25) return;
  return {lead, consent:{granted:true, text:consentText}, receivedAt:new Date().toISOString()};
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  const fail = status => res.status(status).json({saved:false});
  if (req.method !== 'POST') return fail(405);
  if (!origins.has(req.headers.origin) || req.headers['sec-fetch-site'] === 'cross-site') return fail(403);
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return fail(415);
  if (Number(req.headers['content-length']) > 16384) return fail(413);
  let record;
  try { record = normalize(req.body); } catch { return fail(400); }
  if (!record) return fail(422);
  if (!process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_ENV !== 'production') return fail(503);
  const id = randomUUID();
  const path = 'leads/' + record.receivedAt.replace(/:/g,'-') + '-' + id + '.json';
  try {
    const {put} = await import('@vercel/blob');
    await put(path, JSON.stringify(record,null,2), {
      access:'private', contentType:'application/json', addRandomSuffix:false
    });
  } catch {
    console.error('Private lead storage failed');
    return fail(503);
  }
  // An alert failure must never turn a saved lead into a failed submission.
  const topic = process.env.NTFY_TOPIC;
  if (topic && /^[a-f0-9]{30}$/.test(topic)) {
    try {
      const response = await fetch('https://ntfy.sh/', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        redirect: 'error',
        signal: AbortSignal.timeout(3500),
        body: JSON.stringify({
          topic,
          title: 'Cars by CJ',
          message: 'New financing inquiry saved. Check your private Vercel storage.'
        })
      });
      if (!response.ok) console.warn('Push notification failed', response.status);
    } catch {
      console.warn('Push notification unavailable');
    }
  }
  return res.status(201).json({saved:true});
}
