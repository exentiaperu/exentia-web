'use strict';
const {store}=require('../commercial/storage');
const text=v=>String(v??'');
const amount=v=>Number.isFinite(Number(v))?Number(v):0;
function summarize(records,contracts,accepted,leads){
 const quotes=records.flatMap(q=>{
 if(!q.number||q.estado!=='Emitida')return [];
 return (q.kind==='group'?(q.data.members||[]):[q.data]).map(m=>({id:q.id,member:m.source||null,number:q.number,revision:q.revision||0,empresa:text(m.empresa),ruc:text(m.ruc),currency:m.currency==='USD'?'USD':'PEN',net:amount(m.net),accepted:accepted.includes(q.id),createdAt:q.createdAt}));
 });
 const latest=new Map();
 for(const q of quotes){const k=q.number+'|'+(q.ruc||q.member||q.empresa.toLowerCase());const prev=latest.get(k);if(!prev||q.revision>prev.revision)latest.set(k,q);}
 const cs=contracts.map(c=>({id:c.id,quoteId:c.quoteId,number:c.number,empresa:text(c.empresa),ruc:text(c.ruc),kind:c.kind,inicio:c.inicio,fin:c.fin,net:amount(c.net),currency:c.currency==='USD'?'USD':'PEN',state:c.state,signedAt:c.signedAt||null,days:c.days}));
 const active=cs.filter(c=>c.kind==='contract'&&['Vigente','Próximo a vencer'].includes(c.state));
 const clients=new Map();for(const c of active){const k=c.ruc||c.empresa.toLowerCase();if(!clients.has(k))clients.set(k,{empresa:c.empresa,ruc:c.ruc,contracts:[]});clients.get(k).contracts.push(c);}
 const linked=leads.map(l=>({id:l.id,quotes:[...latest.values()].filter(q=>l.ruc&&q.ruc===l.ruc||l.cotizacion&&(l.cotizacion===q.id||l.cotizacion===q.number)),contracts:cs.filter(c=>l.ruc&&c.ruc===l.ruc||l.contrato&&l.contrato===c.id)}));
 const channels=[...new Set(leads.map(l=>l.origen))].map(origen=>{const items=leads.filter(l=>l.origen===origen),won=items.filter(l=>l.etapa==='Ganado').length;const ids=new Set(items.map(l=>l.id));const matches=linked.filter(l=>ids.has(l.id));const proposals=new Set(matches.flatMap(l=>l.quotes.map(q=>q.id)));const acceptedProposals=new Set(matches.flatMap(l=>l.quotes.filter(q=>q.accepted).map(q=>q.id)));const signedContracts=new Set(matches.flatMap(l=>l.contracts.filter(c=>c.kind==='contract'&&c.signedAt).map(c=>c.id)));return {origen,total:items.length,won,rate:items.length?Math.round(won/items.length*1000)/10:0,proposals:proposals.size,acceptedProposals:acceptedProposals.size,signedContracts:signedContracts.size};});
 return {quotes:[...latest.values()],contracts:cs,clients:[...clients.values()],linked,channels,renewals:cs.filter(c=>c.state==='Próximo a vencer'||c.state==='Vencido'),pending:cs.filter(c=>c.state==='Pendiente de firma')};
}
async function integration(token,leads){const s=store(token);const [q,c,a]=await Promise.all([s.list(),s.contractIndex(),s.acceptedIds()]);return summarize(q,c,a,leads);}
module.exports={summarize,integration};
