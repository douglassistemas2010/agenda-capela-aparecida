import{c as u}from"./environment-CC93naM3.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=u("FileText",[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M10 9H8",key:"b1mrlr"}],["path",{d:"M16 13H8",key:"t4e002"}],["path",{d:"M16 17H8",key:"z1uh3a"}]]);async function y(r,n,e){var i;const o=await r.from(n).insert(e);if(((i=o.error)==null?void 0:i.code)!=="23505")return o;const{data:t,error:c}=await r.from(n).select(Object.keys(e).join(",")).eq("id",e.id).maybeSingle(),l=t&&Object.entries(e).every(([a,s])=>a==="amount"?Number(t[a])===Number(s):(t[a]??null)===(s??null));return{error:c||(l?null:{message:"Este envio já foi recebido com outros dados. Atualize a tela antes de fazer um novo lançamento."})}}export{m as F,y as i};
