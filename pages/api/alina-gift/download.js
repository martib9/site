import crypto from 'node:crypto';
import wallet from '../../../public/alina-gift-wallet.enc.json';
import pdf from '../../../public/alina-gift-pdf.enc.json';

const files = {
 wallet: { encrypted: wallet, filename: 'Alina-Wizz-Gift.pkpass', mime: 'application/vnd.apple.pkpass' },
 pdf: { encrypted: pdf, filename: 'Alina-Wizz-Gift.pdf', mime: 'application/pdf' }
};
export const config = { api: { bodyParser: { sizeLimit: '2kb' }, responseLimit: false } };
export default function download(req,res) {
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('Pragma','no-cache');
 res.setHeader('Expires','0');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
 if(req.method!=='POST'&&req.method!=='GET'){res.setHeader('Allow','GET, POST');return res.status(405).end();}
 const { key, kind } = (req.method==='GET'?req.query:req.body) || {};
 if(typeof key!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(key)||typeof kind!=='string'||!Object.hasOwn(files,kind))return res.status(403).end();
 const file=files[kind];
 let rawKey;
 try{
  rawKey=Buffer.from(key,'base64url');
  if(rawKey.length!==32)return res.status(403).end();
  const iv=Buffer.from(file.encrypted.iv,'base64url');
  const encrypted=Buffer.from(file.encrypted.ciphertext,'base64url');
  const decipher=crypto.createDecipheriv('aes-256-gcm',rawKey,iv);
  decipher.setAuthTag(encrypted.subarray(encrypted.length-16));
  const content=Buffer.concat([decipher.update(encrypted.subarray(0,encrypted.length-16)),decipher.final()]);
  res.setHeader('Content-Type',file.mime);
  res.setHeader('Content-Disposition',(req.method==='GET'?'inline':'attachment')+'; filename="'+file.filename+'"');
  res.setHeader('Content-Length',String(content.length));
  return res.status(200).end(content);
 }catch(_){return res.status(403).end();}
 finally{if(rawKey)rawKey.fill(0);}
}
