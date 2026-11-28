import test from 'node:test';
import assert from 'node:assert/strict';
import {parseParishionerPages} from '../src/parishioner-pdf.js';
const page = (code='001') => ({width:842,height:595,items:[
 {x:100,y:80,text:'RELATÓRIO DE DIZIMISTAS BAIRRO UNIAO'},
 {x:45,y:160,text:code},{x:79,y:160,text:'Pessoa Teste 02/01/1980'},
 {x:399,y:160,text:'44 99999-9999 Rua Teste, 123'},
 {x:663,y:160,text:'Palotina'},{x:759,y:160,text:'01/10/2026'},
 {x:45,y:540,text:'Total Geral: 1'}]});
test('PDF padrão separa células agrupadas e preserva primeira/última linha',()=>{
 const r=parseParishionerPages([page()]);
 assert.equal(r.rows.length,1);assert.deepEqual(r.rows[0].errors,[]);
 assert.equal(r.rows[0].record.name,'Pessoa Teste');
 assert.equal(r.rows[0].record.birthday,'1980-01-02');
 assert.equal(r.rows[0].record.phone,'44 99999-9999');
 assert.equal(r.rows[0].record.address,'Rua Teste, 123');
});
test('PDF rejeita layout, duplicados, total divergente e páginas ilegíveis',()=>{
 assert.throws(()=>parseParishionerPages([{...page(),width:595}]),/Layout/);
 assert.throws(()=>parseParishionerPages([page(),page()]),/repetido/);
 const p=page();p.items.at(-1).text='Total Geral: 2';
 assert.throws(()=>parseParishionerPages([p]),/Total/);
 assert.throws(()=>parseParishionerPages([{...page(),items:page().items.filter(i=>i.x!==45)}]),/sem cadastros/);
});
test('PDF informa ausências sem inventar DDD ou data',()=>{
 const p=page();p.items[2].text='Pessoa Teste';p.items.push({x:278,y:160,text:'00/00/0000'});p.items[3].text='9999-9999';
 const r=parseParishionerPages([p]);
 assert.equal(r.warnings.length,2);assert.equal(r.rows[0].record.phone,'');
 assert.equal(r.rows[0].record.birthday,'');assert.match(r.rows[0].record.notes,/9999-9999/);
});
