import {scryptSync,randomBytes,timingSafeEqual} from 'node:crypto';
import jwt from 'jsonwebtoken';
export function hash(p){const s=randomBytes(16).toString('hex');return s+':'+scryptSync(p,s,64).toString('hex');}
export function verify(p,h){const [s,d]=h.split(':');return timingSafeEqual(Buffer.from(d,'hex'),scryptSync(p,s,64));}
function secret(){if((process.env.JWT_SECRET||'').length<32)throw Error('JWT secret too short');return process.env.JWT_SECRET;}
export const sign=id=>jwt.sign({},secret(),{subject:String(id),issuer:'teamspace',expiresIn:'1h',algorithm:'HS256'});
export const identity=t=>Number(jwt.verify(t,secret(),{issuer:'teamspace',algorithms:['HS256']}).sub);
export function auth(req,res,next){try{req.uid=identity(req.headers.authorization?.split(' ')[1]);next();}catch{res.status(401).json({error:'Sign in required'});}}
