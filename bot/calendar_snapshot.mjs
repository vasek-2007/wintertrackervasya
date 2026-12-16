/** Encrypt a minimal calendar snapshot for the registered browsers. */
import {createPublicKey, publicEncrypt, constants, randomBytes, createCipheriv} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const LOCAL = 'Europe/Moscow';
const dateKey = new Intl.DateTimeFormat('sv-SE',{timeZone:LOCAL,dateStyle:'short'});
const timeLabel = new Intl.DateTimeFormat('ru-RU',{timeZone:LOCAL,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});

function nextDay(iso) {
  const date = new Date(iso+'T12:00Z');
  date.setUTCDate(date.getUTCDate()+1);
  return date.toISOString().slice(0,10);
}

function asSiteEvent(event) {
  if (event.status==='cancelled'||event.my_response_status==='declined') return null;
  const allDay = Boolean(event.start_date && event.end_date);
  const a = allDay ? new Date(event.start_date+'T00:00Z') : new Date(event.start);
  const b = allDay ? new Date(event.end_date+'T00:00Z') : new Date(event.end);
  if (!Number.isFinite(+a) || !Number.isFinite(+b) || b<a) return null;
  const first = allDay ? event.start_date : dateKey.format(a);
  const last = allDay ? new Date(+b-1).toISOString().slice(0,10) : dateKey.format(new Date(Math.max(+a,+b-1)));
  const days = [];
  for (let day=first;day<=last && days.length<31;day=nextDay(day)) days.push(day);
  if (!days.length) return null;
  const title = String(event.summary||event.display_title||'Событие').slice(0,200);
  return {title,days,time:allDay?'':timeLabel.format(a),minutes:allDay?180:Math.min(480,Math.round((b-a)/60000)),
    free:event.transparency==='transparent',important:allDay||/экзамен|перел[её]т|трениров|зач[её]т/i.test(title)};
}

function seal(readers, payload, kind) {
  if (!Array.isArray(readers)||readers.length<1||readers.length>8) {
    throw new Error('No registered calendar readers or invalid events');
  }
  const aes=randomBytes(32);
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',aes,iv);
  cipher.setAAD(Buffer.from('vdvasina-life/'+kind+'/v1'));
  const bytes=Buffer.concat([cipher.update(JSON.stringify(payload),'utf8'),cipher.final(),cipher.getAuthTag()]);
  const keys=readers.map(reader=>{
    if (!/^[\da-f-]{36}$/i.test(reader.id)||reader.key?.kty!=='RSA'||reader.key.d) throw new Error('Invalid reader');
    const key=createPublicKey({key:reader.key,format:'jwk'});
    if (key.asymmetricKeyDetails.modulusLength<2048) throw new Error('Invalid RSA key length');
    return {id:reader.id,key:publicEncrypt({key,oaepHash:'sha256',padding:constants.RSA_PKCS1_OAEP_PADDING},aes).toString('base64')};
  });
  return {version:1,iv:iv.toString('base64'),ciphertext:bytes.toString('base64'),keys};
}

export function encryptCalendar(readers, events, now = new Date()) {
  return seal(readers,{updated:now.toISOString(),events:events.map(asSiteEvent).filter(Boolean)},'calendar');
}

export function encryptFinance(readers, rows, url, now = new Date()) {
  if(!Array.isArray(rows)||!rows.every(row=>typeof row.label==='string'&&Number.isFinite(row.value))) {
    throw new Error('Invalid finance summary');
  }
  return seal(readers,{updated:now.toISOString(),rows,url},'finance');
}

if (typeof process !== 'undefined' && process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  let input='';
  for await (const chunk of process.stdin) input+=chunk;
  const {readers,events}=JSON.parse(input);
  process.stdout.write(JSON.stringify(encryptCalendar(readers,events))+'\n');
}
