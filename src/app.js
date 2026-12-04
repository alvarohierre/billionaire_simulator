import * as life from './game.js';
import { events } from './events.js';

const root = document.querySelector('#app');
const settingsButton = document.querySelector('#game-settings');
const settingsKey = 'deckvoria.billionaire.settings';
const key = 'deckvoria.billionaire.save';
const navItems = {Vida:'◉',Estudios:'▤',Clase:'□',Familia:'⌂',Social:'◇',Ocio:'✦',Trabajo:'▣',Dinero:'€',Negocios:'▦',Propiedades:'▥'};
const money = new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0});
const fmt = amount => money.format(amount);
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
let game;
let page='Vida';
let notice='';
let storageFailure=false;
const handlers = [];
const preferences = {theme:'light', textSize:'normal', reduceMotion:false};
try {
  const saved = JSON.parse(localStorage.getItem(settingsKey));
  if (saved?.theme === 'dark') preferences.theme = 'dark';
  if (saved?.textSize === 'large') preferences.textSize = 'large';
  if (saved?.reduceMotion === true) preferences.reduceMotion = true;
} catch {
  // Default preferences also work when browser storage is unavailable.
}
function applyPreferences() {
  const { dataset } = document.documentElement;
  dataset.theme = preferences.theme;
  dataset.textSize = preferences.textSize;
  dataset.reduceMotion = String(preferences.reduceMotion);
}
applyPreferences();
try {
  const saved = localStorage.getItem(key);
  game = saved ? life.migrate(JSON.parse(saved)) : life.newGame();
} catch (error) {
  game = life.newGame();
  storageFailure = true;
  notice = 'No se pudo cargar el guardado. Puedes jugar en esta sesión.';
}
function save() {
  if (storageFailure) return;
  try {
    localStorage.setItem(key,JSON.stringify(game));
  } catch {
    storageFailure=true;
    notice='El guardado automático no está disponible en este navegador.';
  }
}
function button(label, fn, options={}) {
  const id=handlers.push({fn, message:options.message})-1;
  return `<button type="button" class="${options.primary?'button primary':'button'}" data-action="${id}" ${options.disabled?'disabled':''}>${escape(label)}</button>`;
}
const card = (title, body, actions='', heading='h3') => `<article class="card"><${heading}>${escape(title)}</${heading}>${body}${actions?'<div class="actions">'+actions+'</div>':''}</article>`;
const text = value => '<p>'+escape(value)+'</p>';
function activity(key,limit,effects,label,cost=0) {
  const remaining=limit-(game.actions[key]||0);
  return button(label+' · '+remaining+'/'+limit,()=>life.activity(game,key,limit,effects,label+'.',cost),{disabled:game.dead||remaining<=0||(cost>0&&game.cash<cost)});
}
function ageGate(message) {
  return game.age<18 ? card('Disponible a los 18 años',text(message)) : null;
}
function personCard(person, canFriend=false) {
  const actions = [
    button('Hablar',()=>life.relationship(game,person,'talk'),{disabled:game.dead||person.dead||(game.actions[person.id+'talk']||0)>=2}),
    button(game.age<18?'Pasar el recreo':'Quedar',()=>life.relationship(game,person,'outing'),{disabled:game.dead||person.dead||Boolean(game.actions[person.id+'outing'])||(game.age>=18&&game.cash<20)})
  ];
  if (canFriend && !game.friends.includes(person.id)) {
    actions.push(button('Hacer amistad',()=>life.relationship(game,person,'friend'),{disabled:game.dead||person.dead||person.relationship<45,message:'Necesitas una relación de al menos 45 para hacer amistad.'}));
  }
  return card(person.name,text(`${person.role} · ${person.age} años · ${person.personality}`)+
    (person.dead ? text('Falleció') : `<label class="meter-label">Relación <strong>${person.relationship}%</strong></label><progress aria-label="Relación con ${escape(person.name)}" value="${person.relationship}" max="100"></progress>`),person.dead?'':actions.join(''));
}
function timeline() {
  if (!game.timeline.length) return text('Las decisiones de tu partida aparecerán aquí.');
  return '<ol class="timeline">'+game.timeline.map(({age,text})=>`<li><span>${age} años</span><p>${escape(text)}</p></li>`).join('')+'</ol>';
}
const views = {
  Ajustes: () => card('Apariencia', `<div class="settings">
    <div class="setting-row">
      <label for="setting-theme">Tema</label>
      <select id="setting-theme">
        <option value="light" ${preferences.theme==='light'?'selected':''}>Claro</option>
        <option value="dark" ${preferences.theme==='dark'?'selected':''}>Oscuro</option>
      </select>
    </div>
    <div class="setting-row">
      <label for="setting-text">Tamaño del texto</label>
      <select id="setting-text">
        <option value="normal" ${preferences.textSize==='normal'?'selected':''}>Normal</option>
        <option value="large" ${preferences.textSize==='large'?'selected':''}>Grande</option>
      </select>
    </div>
    <label class="setting-row" for="setting-motion">
      Reducir animaciones
      <input type="checkbox" id="setting-motion" ${preferences.reduceMotion?'checked':''}>
    </label>
  </div>`),
  Vida: () => `<div class="section-title"><h2>Tu historia</h2><span>${game.years} ${game.years===1?'año jugado':'años jugados'}</span></div>`+timeline(),
  Estudios: () => card(life.schoolLabel(game),text(game.qualifications.join(' · ')||'Aún no tienes titulaciones.')+
     text('Cada año puedes estudiar dos veces. Para aprobar ESO, Bachillerato y Grado necesitas 25, 42 y 55 de conocimiento, respectivamente.'),
     (game.enrolled ? activity('study',2,{knowledge:8,happiness:-2},'Estudiar') : '')+
     (!game.enrolled&&game.schoolYears<10 ? button('Matricularte',()=>{
        game.enrolled=true;
        life.log(game,'Te matriculaste en '+life.schoolLabel(game)+'.');
        return true;
     },{disabled:game.dead}) : '')),
  Clase: () => game.enrolled ? [game.teacher,...game.classmates].map(person=>personCard(person,true)).join('') : text('Vuelve a matricularte en Estudios para acceder a tu clase.'),
  Familia: () => game.family.map(person=>personCard(person)).join(''),
  Social: () => {
    const people=[...game.classmates,game.teacher,...game.coworkers,...game.formerCoworkers,...(game.company?.employees||[])];
    return '<div class="section-title"><h2>Amistades y contactos</h2></div>'+
      (game.friends.length ? people.filter(person=>game.friends.includes(person.id)).map(person=>personCard(person)).join('') : text('Habla con alguien de tu clase o trabajo hasta llegar a 45 de relación para hacer amistad.'))+
      people.filter(person=>!game.friends.includes(person.id)&&(game.enrolled||!game.classmates.includes(person)&&person!==game.teacher)).map(person=>personCard(person,true)).join('');
  },
  Ocio: () => card('Tiempo libre',text('Cada actividad tiene un límite anual.'),
    activity('walk',2,{health:6,happiness:3},'Salir a caminar')+
    activity('library',2,{knowledge:4,happiness:3},'Ir a la biblioteca')+
    activity('rest',1,{happiness:7,health:3},'Descansar')+
    (game.age<18 ? activity('chores',2,{happiness:-2},'Ayudar en casa',-15) : '')),
  Trabajo: () => ageGate('A partir de esa edad podrás solicitar un empleo.') ||
    (game.job ? card('Tu empleo',text(`${life.jobs[game.job.index].name} · Nivel ${game.job.level+1} · Antigüedad: ${game.job.tenure} años`),
      button('Pedir ascenso',()=>life.promote(game),{disabled:game.dead||game.job.level>=3,message:`Necesitas ${2*(game.job.level+1)} años en el puesto y ${40+10*game.job.level} de carisma.`})) : '')+
    life.jobs.map((job,index)=>card(job.name,text(`${fmt(job.salary)} al año · Conocimiento: ${job.knowledge} · Titulaciones: ${job.diplomas}`),
      button('Solicitar empleo',()=>life.applyJob(game,index),{disabled:game.dead||game.job?.index===index||game.knowledge<job.knowledge||game.qualifications.length<job.diplomas}))).join('')+
    game.coworkers.map(person=>personCard(person,true)).join(''),
  Dinero: () => ageGate(`Tienes ${fmt(game.cash)} en efectivo. Podrás abrir una cuenta bancaria a los 18 años.`) ||
    card('Cuenta de ahorro',text(`Saldo: ${fmt(game.bank)} · Interés anual: 2 %`)+(game.dead?'':'<label for="amount">Importe en euros</label><input id="amount" type="number" min="1" step="1" inputmode="numeric">'),
      button('Ingresar',()=>life.transfer(game,'deposit',Number(document.querySelector('#amount').value)),{disabled:game.dead,message:'Introduce un importe entero que tengas en efectivo.'})+
      button('Retirar',()=>life.transfer(game,'withdraw',Number(document.querySelector('#amount').value)),{disabled:game.dead,message:'Introduce un importe entero que tengas en la cuenta.'}))+
    (game.statement?card('Último balance anual',`<dl class="statement">${[['Salario','salary'],['Alquileres','housing'],['Resultado empresarial','result'],['Impuestos','tax'],['Gastos','expenses'],['Interés bancario','interest']].map(([label,key])=>`<div><dt>${label}</dt><dd>${fmt(game.statement[key])}</dd></div>`).join('')}</dl>`):''),
  Negocios: () => ageGate('Podrás fundar una empresa cuando seas mayor de edad.') || (game.company
    ? card(life.businesses[game.company.index].name,text(`${game.company.employees.filter(employee=>!employee.dead).length} empleados · Nivel de inversión: ${game.company.investment}`)+
      (game.company.last?text(`Competencia: ${game.company.last.competition.toLowerCase()} · Ingresos: ${fmt(game.company.last.revenue)} · Resultado: ${fmt(game.company.last.result)}`):text('El primer balance llegará al finalizar el año.')),
        button('Contratar · 2.000 €',()=>life.hire(game),{disabled:game.dead||game.cash<2000||game.company.employees.filter(employee=>!employee.dead).length>=8})+
        button('Invertir · 2.500 €',()=>{
          game.cash-=2500;
          game.company.investment++;
          life.log(game,'Invertiste en la empresa.');
          return true;
        },{disabled:game.dead||game.cash<2500||game.company.investment>=10}))+
      game.company.employees.map(person=>personCard(person,true)).join('')
    : life.businesses.map((item,index)=>card(item.name,text(`${fmt(item.cost)} de inversión inicial · ${fmt(item.fixed)} de costes fijos anuales`),
      button('Fundar empresa',()=>life.startCompany(game,index),{disabled:game.dead||game.cash<item.cost}))).join('')),
  Propiedades: () => ageGate('A partir de esa edad podrás comprar y alquilar inmuebles.') ||
    life.properties.map((item,index)=>card(item.name,text(`${fmt(item.cost)} de compra · ${fmt(item.rent)} de alquiler anual`),
      button(game.assets.includes(index)?'En propiedad':'Comprar',()=>life.buyProperty(game,index),{disabled:game.dead||game.cash<item.cost||game.assets.includes(index)}))).join('')
};
function currentEvent() {
  const event=events.find(item=>item[0]===game.pending[0]);
  if (!event) return '';
  const choices=[0,1].map(index=>{
    const [label,stat,value]=event[5+index];
    return button(label,()=>life.resolve(game,index),{primary:index===0,disabled:stat==='cash'&&value<0&&game.cash<-value});
  }).join('');
  return '<div class="event">'+card(event[1],text(event[2]),choices,'h2')+'</div>';
}
function render() {
  handlers.length=0;
  const inSettings=page==='Ajustes';
  if (inSettings) settingsButton.setAttribute('aria-current','page');
  else settingsButton.removeAttribute('aria-current');
  const tabs=Object.entries(navItems).map(([item,icon])=>`<button type="button" data-page="${item}" ${page===item?'aria-current="page"':''}><span aria-hidden="true">${icon}</span>${item}</button>`).join('');
  const totals=[['Edad',game.age+' años'],['Efectivo',fmt(game.cash)],['Patrimonio',fmt(life.wealth(game))]].map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`).join('');
  const meters=Object.entries(life.stats).map(([id,label])=>`<div class="stat"><label class="meter-label" for="stat-${id}">${label}<strong>${game[id]}%</strong></label><progress id="stat-${id}" value="${game[id]}" max="100"></progress></div>`).join('');
  const date=`${game.birthday[0]}/${game.birthday[1]}/${game.born}`;
  root.innerHTML=`<main class="shell">
    <section class="hero" aria-label="Personaje">
      <div class="identity"><div class="avatar" aria-hidden="true">${escape(game.name.split(' ').slice(0,2).map(part=>part[0]).join(''))}</div>
      <div><h1>${escape(game.name)}</h1><p>${escape(game.place)} · Nacimiento ${escape(date)}</p></div></div>
      <div class="totals">${totals}</div>
    </section>
    <div class="layout"><aside class="sidebar">
      <div class="panel"><h2>Estado</h2><div class="stats">${meters}</div></div>
      <nav class="panel navigation" aria-label="Menús del juego">${tabs}</nav>
    </aside>
    <section class="main-panel" id="game-panel" aria-label="${page}">
      <div class="toolbar"><h2 tabindex="-1">${page}</h2>${game.dead||inSettings?'':button('Cumplir un año',()=>life.advance(game),{primary:true,disabled:game.pending.length>0})}</div>
      <p class="notice" role="status">${escape(notice)}</p>
      ${inSettings?'':game.dead?card('Fin de la partida',text(`Tu historia terminó a los ${game.age} años con un patrimonio de ${fmt(life.wealth(game))}.`)):currentEvent()}
      <div class="view">${views[page]()}</div>
    </section></div>
    <footer><span>${storageFailure?'Guardado no disponible':'Guardado automático'}</span>${button('Nueva partida',()=>{
      if (!window.confirm('¿Quieres empezar otra partida? Se reemplazará la actual.')) return null;
      game=life.newGame();
      page='Vida';
      storageFailure=false;
      return true;
    })}</footer>
  </main>`;
}
function openPage(nextPage) {
  page=nextPage;
  notice='';
  render();
  const focusTarget=page==='Ajustes'?'.toolbar h2':'[aria-current="page"]';
  root.querySelector(focusTarget)?.focus();
}
settingsButton.addEventListener('click',()=>openPage('Ajustes'));
root.addEventListener('change',event=>{
  const {id,value,checked}=event.target;
  if (id==='setting-theme') preferences.theme=value==='dark'?'dark':'light';
  else if (id==='setting-text') preferences.textSize=value==='large'?'large':'normal';
  else if (id==='setting-motion') preferences.reduceMotion=checked;
  else return;
  applyPreferences();
  try {
    localStorage.setItem(settingsKey,JSON.stringify(preferences));
  } catch {
    root.querySelector('.notice').textContent='El navegador no pudo guardar los ajustes.';
  }
});
root.addEventListener('click',event=>{
  const target=event.target.closest('button');
  if (!target || target.disabled) return;
  if (target.dataset.page) {
    openPage(target.dataset.page);
    return;
  }
  const action=handlers[Number(target.dataset.action)];
  if (!action) return;
  const result=action.fn();
  if (result===null) return;
  notice=result ? '' : action.message||'Esta acción no está disponible.';
  if (result) save();
  const actionId=target.dataset.action;
  render();
  const next=root.querySelector(`[data-action="${actionId}"]`);
  if (next && !next.disabled && next.textContent===target.textContent) next.focus();
});
save();
render();
