import test from 'node:test';
import assert from 'node:assert/strict';
import * as life from '../src/game.js';

const rng = () => 0.1;
const quiet = () => 0;
const fresh = () => life.newGame(rng);

test('inicio, límites de actividad, reinicio anual y migración',()=>{
  const game=fresh();
  assert.equal(game.age,11);
  assert.equal(game.cash,0);
  assert.equal(life.schoolLabel(game),'1.º de ESO');
  assert.equal(life.activity(game,'study',1,{knowledge:8},'Estudias'),true);
  assert.equal(life.activity(game,'study',1,{knowledge:8},'Estudias'),false);
  assert.equal(life.advance(game,quiet),true);
  assert.equal(game.age,12);
  assert.deepEqual(game.actions,{});
  assert.equal(life.migrate({...game,version:1}).version,life.VERSION);
  assert.throws(()=>life.migrate({...game,version:999}));
});

test('la matrícula permite completar las tres etapas y sus títulos',()=>{
  const game=fresh();
  game.knowledge=100;
  for(let year=0;year<10;year++) {
    if (!game.enrolled) game.enrolled=true;
    life.advance(game,quiet);
  }
  assert.equal(game.schoolYears,10);
  assert.equal(game.qualifications.length,3);
  assert.equal(game.enrolled,false);
});

test('relaciones, amistad y evolución por año',()=>{
  const game=fresh();
  const person=game.classmates[0];
  assert.equal(life.relationship(game,person,'friend'),false);
  assert.equal(life.relationship(game,person,'talk'),true);
  assert.equal(life.relationship(game,person,'outing'),true);
  assert.equal(life.relationship(game,person,'friend'),true);
  assert.equal(life.relationship(game,person,'friend'),false);
  const age=person.age;
  life.advance(game,quiet);
  assert.equal(person.age,age+1);
});

test('decisiones, eventos encadenados y rango máximo cada año',()=>{
  const game=fresh();
  game.pending=['tutor'];
  assert.equal(life.advance(game,quiet),false);
  assert.equal(life.resolve(game,0),true);
  assert.equal(life.advance(game,quiet),true);
  assert.deepEqual(game.pending,['olimpiada']);
  assert.equal(life.resolve(game,1),true);
  life.advance(game,()=>0.99);
  assert.ok(game.pending.length<=5);
  assert.equal(game.pending.includes('tutor'),false);
});

test('economía, compras, contratación y ascenso',()=>{
  const game=fresh();
  assert.equal(life.applyJob(game,0,rng),false);
  game.age=22;
  game.cash=100000;
  game.charisma=70;
  assert.equal(life.applyJob(game,0,rng),true);
  assert.equal(life.transfer(game,'deposit',1000),true);
  assert.equal(life.transfer(game,'withdraw',500),true);
  assert.equal(life.transfer(game,'withdraw',501),false);
  assert.equal(life.transfer(game,'deposit',1.5),false);
  assert.equal(life.buyProperty(game,0),true);
  assert.equal(life.buyProperty(game,0),false);
  assert.equal(life.startCompany(game,0),true);
  assert.equal(life.hire(game,rng),true);
  assert.equal(life.promote(game),false);
  life.advance(game,quiet);
  life.advance(game,quiet);
  assert.equal(life.promote(game),true);
  assert.equal(game.statement.housing,4500);
  assert.ok(game.statement.tax>0);
  assert.equal(game.company.last.payroll,9600);
  assert.ok(game.bank>500);
  assert.ok(life.wealth(game)>game.cash);
});

test('franjas exactas de mortalidad y final a los 105',()=>{
  assert.deepEqual([69,70,77,78,100,101,104,105].map(life.mortality),[0,.02,.02,.1,.1,.5,.5,1]);
  const game=fresh();
  game.age=104;
  assert.equal(life.advance(game,()=>0.999),true);
  assert.equal(game.dead,true);
  assert.equal(life.advance(game,quiet),false);
});
