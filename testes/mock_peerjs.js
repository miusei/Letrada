/* PeerJS de mentira para os testes: liga abas do mesmo navegador por um
   BroadcastChannel, para testar o modo online sem internet nem servidor. */

window.Peer=class{constructor(id){this.id=id||('g'+Math.random().toString(36).slice(2,7));this.h={};this.bc=new BroadcastChannel('mockpeer');
 this.bc.onmessage=e=>{const m=e.data;if(m.to!==this.id)return;
  if(m.k==='connect'){const c=new FakeConn(this,m.from);this.conns[m.from]=c;this.emit('connection',c);setTimeout(()=>{this.bc.postMessage({k:'opened',to:m.from,from:this.id});c.emit('open')},50)}
  else if(m.k==='opened'){this.conns[m.from]?.emit('open')}
  else if(m.k==='data'){this.conns[m.from]?.emit('data',m.d)}};
 this.conns={};setTimeout(()=>this.emit('open',this.id),30)}
 on(e,f){(this.h[e]=this.h[e]||[]).push(f)} emit(e,...a){(this.h[e]||[]).forEach(f=>f(...a))}
 connect(to){const c=new FakeConn(this,to);this.conns[to]=c;this.bc.postMessage({k:'connect',to,from:this.id});return c}
 destroy(){this.bc.close()}};
class FakeConn{constructor(p,peer){(window.__c=window.__c||[]).push(this);this.p=p;this.peer=peer;this.h={};this.open=false;this.on('open',()=>this.open=true)}
 on(e,f){(this.h[e]=this.h[e]||[]).push(f)} emit(e,...a){(this.h[e]||[]).forEach(f=>f(...a))}
 send(d){if(this.dead)return;this.p.bc.postMessage({k:'data',to:this.peer,from:this.p.id,d:JSON.parse(JSON.stringify(d))})} close(){}}
window.FakeConn=FakeConn;
