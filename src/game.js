import { events } from './events.js';

export const VERSION = 2;
export const names = ['Lucía','Nora','Paula','Alex','Hugo','Leo','Mateo','Irene','Sara','Elena','Nicolás','Mario'];
const surnames = ['Serrano','Vega','Martín','Navarro','Molina','Campos','Iglesias','Rey','Romero'];
const places = ['Madrid','Valencia','Sevilla','Bilbao','Zaragoza','Vigo','Oviedo','Granada'];
const personalities = ['Curiosa','Reservada','Generosa','Competitiva','Práctica','Creativa'];
export const stats = {health:'Salud', happiness:'Felicidad', knowledge:'Conocimiento', charisma:'Carisma'};
export const jobs = [
  {name:'Asistente comercial',salary:18000,knowledge:0,diplomas:0},
  {name:'Técnico de operaciones',salary:28500,knowledge:48,diplomas:1},
  {name:'Analista financiero',salary:44000,knowledge:65,diplomas:2},
  {name:'Director de estrategia',salary:72000,knowledge:83,diplomas:2}
];
export const businesses = [
  {name:'Estudio creativo',cost:9000,revenue:17000,fixed:9500},
  {name:'Consultora digital',cost:25000,revenue:39000,fixed:26000},
  {name:'Red logística',cost:70000,revenue:104000,fixed:78500}
];
export const properties = [
  {name:'Estudio urbano',cost:65000,rent:4500},
  {name:'Piso familiar',cost:125000,rent:8100},
  {name:'Local comercial',cost:220000,rent:14500}
];

const roll = (rng, n) => Math.floor(rng() * n);
const pick = (rng, items) => items[roll(rng, items.length)];
const clamp = (n) => Math.max(0, Math.min(100,n));
function person(rng, id, role, age, relationship = 25) {
  return {id,role,age,name:pick(rng,names)+' '+pick(rng,surnames),personality:pick(rng,personalities),relationship};
}
export function newGame(rng = Math.random) {
  const age = 11 + roll(rng,2);
  const today = new Date();
  const birthday = [1+roll(rng,28),1+roll(rng,12)];
  const hadBirthday = today.getMonth()+1 > birthday[1] ||
    (today.getMonth()+1 === birthday[1] && today.getDate() >= birthday[0]);
  const family = [
    person(rng,'mother','Madre',32+roll(rng,13),75),
    person(rng,'father','Padre',32+roll(rng,14),75),
    person(rng,'grandmother','Abuela',60+roll(rng,15),65),
    person(rng,'grandfather','Abuelo',61+roll(rng,16),65)
  ];
  for (let count=roll(rng,3); count>0; count--) {
    family.push(person(rng,'sibling'+count,'Hermano/a',5+roll(rng,15),60));
  }
  const game = {
    version:VERSION,age,years:0,born:today.getFullYear()-age-(hadBirthday?0:1),
    birthday,place:pick(rng,places),
    name:pick(rng,names)+' '+pick(rng,surnames)+' '+pick(rng,surnames),
    cash:0,bank:0,health:72+roll(rng,21),happiness:58+roll(rng,28),
    knowledge:32+roll(rng,20),charisma:30+roll(rng,25),
    family, classmates:Array.from({length:5},(_,i)=>person(rng,'class'+i,'Compañero/a',age+roll(rng,2))),
    teacher:person(rng,'teacher','Tutora',28+roll(rng,21),40), coworkers:[], formerCoworkers:[], friends:[],
    actions:{},timeline:[],pending:[],seen:{},chain:[],schoolYears:0,qualifications:[],
    enrolled:true,job:null,company:null,assets:[],dead:false,
  };
  log(game,'Empiezas 1.º de ESO en '+game.place+'.');
  return game;
}
export function migrate(raw) {
  if (!raw || typeof raw.name !== 'string' || !Number.isInteger(raw.age)) throw new Error('Partida no válida');
  if (raw.version > VERSION) throw new Error('La partida pertenece a una versión más reciente');
  if (raw.version === VERSION) return {...raw, formerCoworkers:raw.formerCoworkers??[]};
  const {version, ...state} = raw;
  return {...newGame(()=>0.5), ...state, version:VERSION};
}
export function log(game,text) {
  game.timeline.unshift({age:game.age,text});
  game.timeline.length = Math.min(game.timeline.length,150);
}
export function change(game, key, amount) {
  game[key] = key === 'cash' ? game[key]+amount : clamp(game[key]+amount);
}
export function activity(game, key, limit, effects, label, cost=0) {
  if (game.dead || (game.actions[key] || 0)>=limit || (cost > 0 && game.cash<cost)) return false;
  game.actions[key]=(game.actions[key]||0)+1;
  game.cash-=cost;
  for (const [stat,value] of Object.entries(effects)) change(game,stat,value);
  log(game,label);
  return true;
}
export function relationship(game, target, type) {
  if (!target || target.dead || game.dead) return false;
  if (type === 'friend') {
    if (target.relationship<45 || game.friends.includes(target.id)) return false;
    game.friends.push(target.id);
    log(game,target.name+' ahora forma parte de tu círculo de amistades.');
    return true;
  }
  const outing = type === 'outing';
  if (!activity(game, target.id+type, outing?1:2, {happiness:outing?4:2,charisma:1},
    (outing?'Compartiste una actividad con ':'Hablaste con ')+target.name+'.', outing && game.age>=18?20:0)) return false;
  target.relationship=clamp(target.relationship+(outing?13:8));
  return true;
}
export function mortality(age) {
  if (age<70) return 0;
  if (age<78) return 0.02;
  if (age<=100) return 0.10;
  if (age<105) return 0.50;
  return 1;
}
export function settlement(game,rng) {
  if (game.age<18) return;
  const salary = game.job ? Math.round(jobs[game.job.index].salary*(1+0.16*game.job.level)) : 0;
  const housing = game.assets.reduce((sum,id)=>sum+properties[id].rent,0);
  let result = 0;
  if (game.company) {
    const company = game.company;
    const plan = businesses[company.index];
    const competition = pick(rng,['Baja','Media','Alta']);
    const demand = {Baja:1.14,Media:1,Alta:0.76}[competition];
    const staff = company.employees.filter(employee=>!employee.dead).length;
    const payroll = staff * 9600;
    const revenue = Math.round(plan.revenue * demand * (1+0.23*staff+0.09*company.investment));
    result = revenue-plan.fixed-payroll;
    company.last={competition,revenue,payroll,result};
  }
  const tax = Math.round(Math.max(0,salary+housing+result-12000)*0.20);
  const expenses = game.age<23 ? 4200 : 7800;
  const interest = Math.floor(game.bank*0.02);
  game.bank+=interest;
  game.cash+=salary+housing+result-tax-expenses;
  game.statement={salary,housing,result,tax,expenses,interest};
  if (game.job) game.job.tenure++;
}
export function schoolLabel(game) {
  if (game.schoolYears<4) return (game.schoolYears+1)+'.º de ESO';
  if (!game.enrolled) return 'Sin matrícula';
  if (game.schoolYears<6) return (game.schoolYears-3)+'.º de Bachillerato';
  if (game.schoolYears<10) return (game.schoolYears-5)+'.º de Grado';
  return 'Formación completada';
}
export function advance(game, rng=Math.random) {
  if (game.dead || game.pending.length) return false;
  settlement(game,rng);
  if (game.enrolled && game.schoolYears<10) {
    const minimum = game.schoolYears<4 ? 25 : game.schoolYears<6 ? 42 : 55;
    if (game.knowledge>=minimum) {
      game.schoolYears++;
      const degree = {4:'Graduado en ESO',6:'Bachillerato',10:'Grado universitario'}[game.schoolYears];
      if (degree) {
        game.enrolled=false;
        game.qualifications.push(degree);
        log(game,'Obtuviste el título de '+degree+'.');
      }
    } else log(game,'Repites curso. Necesitas más conocimiento para avanzar.');
  }
  game.age++;
  game.years++;
  game.actions={};
  for (const npc of [...game.family,...game.classmates,game.teacher,...game.coworkers,...game.formerCoworkers,...(game.company?.employees||[])]) {
    if (npc.dead) continue;
    npc.age++;
    if (mortality(npc.age)>0 && rng()<mortality(npc.age)) {
      npc.dead=true;
      log(game,npc.name+' falleció a los '+npc.age+' años.');
    } else if (rng()<0.3) npc.relationship=clamp(npc.relationship-2);
  }
  log(game,'Cumples '+game.age+' años.');
  if (mortality(game.age)>0 && rng()<mortality(game.age)) {
    game.dead=true;
    log(game,'Tu historia termina a los '+game.age+' años.');
    return true;
  }
  if (game.age>=70) change(game,'health',-2);
  const candidates = events.filter(([id,,,min,max])=>id!=='olimpiada' && game.age>=min && game.age<=max &&
    (game.seen[id]===undefined || game.years-game.seen[id]>=8));
  const queued = game.chain.filter(id=>events.some(event=>event[0]===id && game.age>=event[3] && game.age<=event[4]));
  game.chain=[];
  game.pending=[...new Set(queued)].slice(0,5);
  const count = roll(rng,6);
  while (game.pending.length<count && candidates.length) {
    game.pending.push(candidates.splice(roll(rng,candidates.length),1)[0][0]);
  }
  return true;
}
export function resolve(game,index) {
  const event=events.find(item=>item[0]===game.pending[0]);
  if (game.dead || !event || ![0,1].includes(index)) return false;
  const [label,key,amount]=event[5+index];
  if (key==='cash' && amount<0 && game.cash < -amount) return false;
  change(game,key,amount);
  game.seen[event[0]]=game.years;
  game.pending.shift();
  if (index===0 && event[7]) game.chain.push(event[7]);
  log(game,event[1]+' · '+label+'.');
  return true;
}
export function applyJob(game,index,rng=Math.random) {
  const job=jobs[index];
  if (game.dead || game.age<18 || !job || game.job?.index===index ||
    game.knowledge<job.knowledge || game.qualifications.length<job.diplomas) return false;
  game.job={index,tenure:0,level:0};
  game.formerCoworkers.push(...game.coworkers);
  game.coworkers=Array.from({length:3},(_,i)=>person(rng,'worker'+game.formerCoworkers.length+'-'+i,'Colega',22+roll(rng,36)));
  log(game,'Nuevo empleo como '+job.name.toLowerCase()+'.');
  return true;
}
export function promote(game) {
  if (game.dead || !game.job || game.job.level>=3 || game.job.tenure<2*(game.job.level+1) || game.charisma<40+10*game.job.level) return false;
  game.job.level++;
  log(game,'Conseguiste un ascenso.');
  return true;
}
export function transfer(game, direction, amount) {
  if (game.dead || game.age<18 || !Number.isSafeInteger(amount) || amount<=0) return false;
  if (!['deposit','withdraw'].includes(direction)) return false;
  const [from,to] = direction==='deposit'?['cash','bank']:['bank','cash'];
  if (game[from]<amount) return false;
  game[from]-=amount;
  game[to]+=amount;
  return true;
}
export function startCompany(game,index) {
  const plan=businesses[index];
  if (!plan || game.dead || game.age<18 || game.company || game.cash<plan.cost) return false;
  game.cash-=plan.cost;
  game.company={index,employees:[],investment:0,last:null};
  log(game,'Fundaste una empresa de tipo '+plan.name.toLowerCase()+'.');
  return true;
}
export function hire(game,rng=Math.random) {
  if (game.dead || !game.company || game.company.employees.filter(employee=>!employee.dead).length>=8 || game.cash<2000) return false;
  const staff=game.company.employees;
  staff.push(person(rng,'employee'+staff.length,'Empleado/a',21+roll(rng,36),40));
  game.cash-=2000;
  log(game,'Incorporaste a '+staff.at(-1).name+' a tu empresa.');
  return true;
}
export function buyProperty(game,index) {
  const asset=properties[index];
  if (!asset || game.dead || game.age<18 || game.cash<asset.cost || game.assets.includes(index)) return false;
  game.cash-=asset.cost;
  game.assets.push(index);
  log(game,'Compraste un inmueble: '+asset.name.toLowerCase()+'.');
  return true;
}
export function wealth(game) {
  return game.cash+game.bank+game.assets.reduce((sum,id)=>sum+properties[id].cost,0)+(game.company ? businesses[game.company.index].cost+game.company.investment*2500 : 0);
}
