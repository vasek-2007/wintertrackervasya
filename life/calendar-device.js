const keyName = 'vdvasina-life.calendar-reader';
export const readersPath = 'data/calendar-readers.json';
export const snapshotPath = 'data/calendar.enc.json';

export function savedReader() {
  try {
    const saved = JSON.parse(localStorage.getItem(keyName));
    return saved?.id && saved?.privateKey && saved?.publicKey ? saved : null;
  } catch {
    return null;
  }
}

export async function connectReader(register) {
  let reader = savedReader();
  if (!reader) {
    const keys = await crypto.subtle.generateKey(
      {name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},
      true,['encrypt','decrypt']
    );
    reader = {id:crypto.randomUUID(),publicKey:await crypto.subtle.exportKey('jwk',keys.publicKey),
      privateKey:await crypto.subtle.exportKey('jwk',keys.privateKey)};
    localStorage.setItem(keyName,JSON.stringify(reader));
  }
  // The registration contains only the public half of the device key.
  await register({id:reader.id,key:reader.publicKey});
}

export async function disconnectReader(unregister) {
  const reader = savedReader();
  if (!reader) return;
  await unregister(reader.id);
  localStorage.removeItem(keyName);
}

const decode = value => Uint8Array.from(atob(value), c=>c.charCodeAt(0));

async function readSnapshot(read,path,kind,field) {
  const reader = savedReader();
  if (!reader) return {status:'not_connected',[field]:[]};
  try {
    const {data:snapshot} = await read(path);
    const wrapped = snapshot.keys?.find(k=>k.id===reader.id);
    if (snapshot.version!==1 || !wrapped) return {status:'waiting',[field]:[]};
    const privateKey = await crypto.subtle.importKey('jwk',reader.privateKey,{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt']);
    const bytes = await crypto.subtle.decrypt({name:'RSA-OAEP'},privateKey,decode(wrapped.key));
    const key = await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
    const plaintext = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(snapshot.iv),
      additionalData:new TextEncoder().encode('vdvasina-life/'+kind+'/v1')},key,decode(snapshot.ciphertext));
    const value = JSON.parse(new TextDecoder().decode(plaintext));
    if (!Array.isArray(value[field]) || !Number.isFinite(Date.parse(value.updated))) throw new Error('Invalid calendar');
    const stale = Date.now()-Date.parse(value.updated)>(kind==='finance'?48:3)*60*60*1000;
    return {status:stale?'stale':'connected',[field]:value[field],updated:value.updated,url:value.url};
  } catch (error) {
    return {status:error.status===404?'waiting':'error',[field]:[]};
  }
}

export function readCalendar(read) {
  return readSnapshot(read,snapshotPath,'calendar','events');
}

export function readFinance(read) {
  return readSnapshot(read,'data/finance.enc.json','finance','rows');
}
