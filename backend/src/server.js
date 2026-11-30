import {createServer} from 'node:http';
import {Server} from 'socket.io';
import {app} from './app.js';
import {identity} from './security.js';
import {pool} from './db.js';
const server=createServer(app),io=new Server(server);app.set('io',io);
io.use((socket,next)=>{try{socket.uid=identity(socket.handshake.auth.token);next();}catch{next(Error('Unauthorized'));}});
io.on('connection',socket=>{const timer=setTimeout(()=>socket.disconnect(true),3600000);socket.on('disconnect',()=>clearTimeout(timer));socket.on('subscribe',async(id,ack)=>{try{if(!Number.isSafeInteger(id))throw Error();const r=await pool.query('SELECT 1 FROM members WHERE workspace_id=$1 AND user_id=$2',[id,socket.uid]);if(!r.rowCount)throw Error();for(const room of socket.rooms)if(room!==socket.id)await socket.leave(room);await socket.join('workspace:'+id);if(typeof ack==='function')ack(true);}catch{if(typeof ack==='function')ack(false);}});});
server.listen(8000,'0.0.0.0');
