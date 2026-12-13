import{c as k}from"./index-DNEAdxl-.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=k("Banknote",[["rect",{width:"20",height:"12",x:"2",y:"6",rx:"2",key:"9lu3g6"}],["circle",{cx:"12",cy:"12",r:"2",key:"1c9p78"}],["path",{d:"M6 12h.01M18 12h.01",key:"113zkx"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=k("Landmark",[["line",{x1:"3",x2:"21",y1:"22",y2:"22",key:"j8o0r"}],["line",{x1:"6",x2:"6",y1:"18",y2:"11",key:"10tf0k"}],["line",{x1:"10",x2:"10",y1:"18",y2:"11",key:"54lgf6"}],["line",{x1:"14",x2:"14",y1:"18",y2:"11",key:"380y"}],["line",{x1:"18",x2:"18",y1:"18",y2:"11",key:"1kevvc"}],["polygon",{points:"12 2 20 7 4 7",key:"jkujk7"}]]);function x(o,r,u,i=700){if(!o||!r.length)return()=>{};let t=null;const l=()=>{clearTimeout(t),t=setTimeout(u,i)};let e=null;try{e=o.channel("ao-vivo-"+r.join("-")+"-"+Math.random().toString(36).slice(2,8)),r.forEach(c=>e.on("postgres_changes",{event:"*",schema:"public",table:c},l)),e.subscribe()}catch{e=null}const n=()=>document.visibilityState==="visible"&&l();return document.addEventListener("visibilitychange",n),window.addEventListener("focus",n),()=>{clearTimeout(t),document.removeEventListener("visibilitychange",n),window.removeEventListener("focus",n),e&&o.removeChannel(e)}}async function p(o,r,u="*",i="id",t=1e3,l=e=>e){var c;const e=[];let n=null;for(let y=0;;y+=t){let s=l(o.from(r).select(u)).order(i);const a=["id","contribution_id"].includes(i)&&typeof s.gt=="function";a&&n!==null&&(s=s.gt(i,n));const{data:f,error:h}=await s.range(a?0:y,(a?0:y)+t-1);if(h)return{data:null,error:h};if(e.push(...f),f.length<t)return{data:e,error:null};if(a){const d=(c=f.at(-1))==null?void 0:c[i];if(d==null||d===n)return{data:null,error:{message:"Não foi possível concluir a leitura de todos os registros."}};n=d}}}export{v as B,g as L,p as f,x as s};
