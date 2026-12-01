import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../src/game.js';

const root = {
  innerHTML:'',
  addEventListener(type, handler) {
    assert.equal(type,'click');
    this.click=handler;
  },
  querySelector() { return null; }
};
let saved;
let confirmReset=false;
let amount='500';
Object.defineProperties(globalThis,{
  document:{value:{querySelector:selector=>selector==='#app'?root:{value:amount}}},
  localStorage:{value:{getItem:()=>saved,setItem:(_,value)=>{saved=value;}}},
  window:{value:{confirm:()=>confirmReset}}
});
const state=()=>JSON.parse(saved);
function click(dataset, disabled=false) {
  root.click({target:{closest:()=>({dataset, disabled})}});
}
function press(label, index=0, expectedDisabled=false) {
  const buttons=[...root.innerHTML.matchAll(/<button type="button" class="[^"]+" data-action="(\d+)"\s*(disabled)?>([^<]*)<\/button>/g)];
  const button=buttons.filter(([, , , title])=>title.startsWith(label))[index];
  assert.ok(button,'Falta el botón '+label);
  assert.equal(Boolean(button[2]),expectedDisabled,label);
  click({action:button[1]},Boolean(button[2]));
}
const page=name=>click({page:name});

test('la interfaz recorre los diez menús y guarda el progreso',async()=>{
  saved=JSON.stringify(newGame(()=>0.1));
  await import('../src/app.js');
  const menuNames=['Vida','Estudios','Clase','Familia','Social','Ocio','Trabajo','Dinero','Negocios','Propiedades'];
  for (const name of menuNames) {
    page(name);
    assert.ok(root.innerHTML.includes('aria-label="'+name+'"'));
  }
  page('Estudios');
  const initialKnowledge=state().knowledge;
  press('Estudiar');
  press('Estudiar');
  press('Estudiar',0,true);
  assert.equal(state().knowledge,initialKnowledge+16);
  page('Clase');
  press('Hablar');
  press('Pasar el recreo');
  press('Hacer amistad');
  assert.equal(state().friends.length,1);
  page('Ocio');
  press('Ayudar en casa');
  assert.equal(state().cash,15);
  press('Cumplir un año');
  assert.equal(state().age,12);
  press('Nueva partida');
  assert.equal(state().age,12);
  confirmReset=true;
  press('Nueva partida');
  assert.equal(state().years,0);
});

test('los controles de la vida adulta actualizan la partida',async()=>{
  const game=newGame(()=>0.1);
  game.age=23;
  game.cash=100000;
  game.pending=['reembolso'];
  saved=JSON.stringify(game);
  await import('../src/app.js?adult');
  press('Cumplir un año',0,true);
  press('Reclamar el reembolso');
  assert.equal(state().cash,100180);
  page('Trabajo');
  press('Solicitar empleo');
  assert.equal(state().job.index,0);
  page('Dinero');
  press('Ingresar');
  amount='100';
  press('Retirar');
  assert.equal(state().bank,400);
  page('Propiedades');
  press('Comprar');
  assert.deepEqual(state().assets,[0]);
  page('Negocios');
  press('Fundar empresa');
  press('Contratar');
  press('Invertir');
  assert.equal(state().company.employees.length,1);
  assert.equal(state().company.investment,1);
});
