import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from '../src/game.js';

const root = {
  innerHTML:'',
  addEventListener(type, handler) {
    this[type]=handler;
  },
  querySelector() { return null; }
};
const settings = {
  attrs:new Map(),
  addEventListener(type, handler) { this[type]=handler; },
  setAttribute(name,value) { this.attrs.set(name,value); },
  removeAttribute(name) { this.attrs.delete(name); }
};
const dataset = {};
const gameKey = 'deckvoria.billionaire.save';
const settingsKey = 'deckvoria.billionaire.settings';
const storage = new Map();
let confirmReset=false;
let amount='500';
Object.defineProperties(globalThis,{
  document:{value:{
    documentElement:{dataset},
    querySelector(selector) {
      if (selector==='#app') return root;
      if (selector==='#game-settings') return settings;
      return {value:amount};
    }
  }},
  localStorage:{value:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)}},
  window:{value:{confirm:()=>confirmReset}}
});
const state=()=>JSON.parse(storage.get(gameKey));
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
  storage.set(gameKey,JSON.stringify(newGame(()=>0.1)));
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
  storage.set(gameKey,JSON.stringify(game));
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

test('Ajustes aplica y restaura preferencias independientemente del progreso',async()=>{
  storage.delete(settingsKey);
  const original=state();
  await import('../src/app.js?settings');
  assert.equal(dataset.theme,'light');
  settings.click();
  assert.equal(settings.attrs.get('aria-current'),'page');
  assert.match(root.innerHTML,/aria-label="Ajustes"/);
  assert.match(root.innerHTML,/<option value="light" selected>Claro/);

  root.change({target:{id:'setting-theme',value:'dark'}});
  root.change({target:{id:'setting-text',value:'large'}});
  root.change({target:{id:'setting-motion',checked:true}});
  assert.deepEqual(dataset,{theme:'dark',textSize:'large',reduceMotion:'true'});
  assert.deepEqual(state(),original);

  await import('../src/app.js?reload');
  settings.click();
  assert.match(root.innerHTML,/<option value="dark" selected>Oscuro/);
  assert.match(root.innerHTML,/<option value="large" selected>Grande/);
  assert.match(root.innerHTML,/id="setting-motion" checked/);
  root.change({target:{id:'setting-theme',value:'light'}});
  assert.equal(dataset.theme,'light');
  page('Vida');
  assert.equal(settings.attrs.has('aria-current'),false);
});
