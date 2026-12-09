import { makeJwt } from '../src/admin/traffic.mjs';
import fs from 'node:fs'; import crypto from 'node:crypto'; import assert from 'node:assert';
const p = process.env.SA_KEY_PATH;
let sa;
if (p && fs.existsSync(p)) sa = JSON.parse(fs.readFileSync(p, 'utf8'));
else { const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }); sa = { client_email: 't@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }; }
const jwt = await makeJwt(sa, 'scope-a', 1000);
const [h, c, s] = jwt.split('.');
const claim = JSON.parse(Buffer.from(c, 'base64url').toString());
assert.equal(claim.iss, sa.client_email); assert.equal(claim.exp, 4600); assert.equal(claim.aud, 'https://oauth2.googleapis.com/token');
const pub = crypto.createPublicKey(sa.private_key);
assert.ok(crypto.verify('sha256', Buffer.from(`${h}.${c}`), pub, Buffer.from(s, 'base64url')));
console.log('JWT 시험 통과');
