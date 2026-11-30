import express from 'express';
import helmet from 'helmet';
import {pool} from './db.js';
import {hash,verify,sign,auth} from './security.js';
export const app=express();
app.use(helmet());app.use(express.json({limit:'64kb'}));
app.get('/health',(_,res)=>res.json({status:'ok'}));
const attempts=new Map();
function limit(req,res,next){const now=Date.now();for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);const v=attempts.get(req.ip)||{n:0,until:now+60000};if(++v.n>20||attempts.size>10000)return res.sendStatus(429);attempts.set(req.ip,v);next();}
for(const action of ['register','login'])app.post('/auth/'+action,limit,async(req,res)=>{
 const {email,password}=req.body||{};
 if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<12||password.length>128)return res.status(400).json({error:'Valid email and 12–128 character password required'});
 const e=email.toLowerCase();let u;
 if(action==='register'){u=(await pool.query('INSERT INTO users(email,password) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id,email',[e,hash(password)])).rows[0];if(!u)return res.status(409).json({error:'Account exists'});}
 else{u=(await pool.query('SELECT * FROM users WHERE email=$1',[e])).rows[0];if(!u||!verify(password,u.password))return res.status(401).json({error:'Invalid credentials'});}
 res.json({token:sign(u.id),email:u.email,id:u.id});
});
app.use('/workspaces',auth);
app.get('/workspaces',async(req,res)=>res.json((await pool.query('SELECT w.*,m.role FROM workspaces w JOIN members m ON w.id=m.workspace_id WHERE m.user_id=$1 ORDER BY w.id',[req.uid])).rows));
app.post('/workspaces',async(req,res)=>{
 const name=req.body?.name;if(typeof name!=='string'||!name.trim()||name.length>100)return res.sendStatus(400);
 const db=await pool.connect();try{await db.query('BEGIN');const w=(await db.query('INSERT INTO workspaces(name) VALUES($1) RETURNING *',[name.trim()])).rows[0];await db.query("INSERT INTO members VALUES($1,$2,'owner')",[w.id,req.uid]);await db.query('COMMIT');res.status(201).json({...w,role:'owner'});}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
});
app.use('/workspaces/:wid',async(req,res,next)=>{const id=Number(req.params.wid);if(!Number.isSafeInteger(id)||id<1)return res.sendStatus(400);const m=(await pool.query('SELECT role FROM members WHERE workspace_id=$1 AND user_id=$2',[id,req.uid])).rows[0];if(!m)return res.sendStatus(403);req.wid=id;req.role=m.role;next();});
const owner=(req,res,next)=>req.role==='owner'?next():res.sendStatus(403);
const writer=(req,res,next)=>req.role!=='viewer'?next():res.sendStatus(403);
const notify=req=>req.app.get('io')?.to('workspace:'+req.wid).emit('changed',req.wid);
app.get('/workspaces/:wid/members',async(req,res)=>res.json((await pool.query('SELECT u.id,u.email,m.role FROM members m JOIN users u ON u.id=m.user_id WHERE m.workspace_id=$1 ORDER BY u.email',[req.wid])).rows));
app.post('/workspaces/:wid/members',owner,async(req,res)=>{const {email,role}=req.body||{};if(typeof email!=='string'||!['member','viewer'].includes(role))return res.sendStatus(400);const u=(await pool.query('SELECT id FROM users WHERE email=$1',[email.toLowerCase()])).rows[0];if(!u)return res.status(404).json({error:'User must register first'});const r=await pool.query("INSERT INTO members VALUES($1,$2,$3) ON CONFLICT(workspace_id,user_id) DO UPDATE SET role=EXCLUDED.role WHERE members.role<>'owner' RETURNING *",[req.wid,u.id,role]);if(!r.rowCount)return res.sendStatus(409);notify(req);res.json(r.rows[0]);});
app.get('/workspaces/:wid/tasks',async(req,res)=>res.json((await pool.query('SELECT * FROM tasks WHERE workspace_id=$1 ORDER BY id',[req.wid])).rows));
function valid(p){return p&&typeof p.title==='string'&&p.title.trim()&&p.title.length<=150&&typeof p.description==='string'&&p.description.length<=3000&&['todo','progress','review','done'].includes(p.status)&&['low','medium','high'].includes(p.priority)&&(p.assignee_id===null||Number.isSafeInteger(p.assignee_id))&&(p.due_date===null||typeof p.due_date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.due_date));}
app.post('/workspaces/:wid/tasks',writer,async(req,res)=>{const p=req.body;if(!valid(p))return res.sendStatus(400);const r=await pool.query('INSERT INTO tasks(workspace_id,title,description,status,priority,assignee_id,due_date) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *',[req.wid,p.title,p.description,p.status,p.priority,p.assignee_id,p.due_date]);notify(req);res.status(201).json(r.rows[0]);});
app.put('/workspaces/:wid/tasks/:id',writer,async(req,res)=>{const p=req.body;if(!valid(p))return res.sendStatus(400);const r=await pool.query('UPDATE tasks SET title=$1,description=$2,status=$3,priority=$4,assignee_id=$5,due_date=$6 WHERE workspace_id=$7 AND id=$8 RETURNING *',[p.title,p.description,p.status,p.priority,p.assignee_id,p.due_date,req.wid,req.params.id]);if(!r.rowCount)return res.sendStatus(404);notify(req);res.json(r.rows[0]);});
app.patch('/workspaces/:wid/tasks/:id/status',writer,async(req,res)=>{if(!['todo','progress','review','done'].includes(req.body?.status))return res.sendStatus(400);const r=await pool.query('UPDATE tasks SET status=$1 WHERE workspace_id=$2 AND id=$3 RETURNING *',[req.body.status,req.wid,req.params.id]);if(!r.rowCount)return res.sendStatus(404);notify(req);res.json(r.rows[0]);});
app.delete('/workspaces/:wid/tasks/:id',writer,async(req,res)=>{const r=await pool.query('DELETE FROM tasks WHERE workspace_id=$1 AND id=$2',[req.wid,req.params.id]);if(!r.rowCount)return res.sendStatus(404);notify(req);res.json({ok:true});});
app.use((e,req,res,next)=>{if(['23503','22007','22008','22P02'].includes(e.code)||e.status===400)return res.status(400).json({error:'Invalid data'});console.error(e.message);res.status(500).json({error:'Server error'});});
