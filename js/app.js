// IDEB/SAEB update v0.8.8 — Proficiências integradas + comparativo 2023-2025
(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const store = window.PortalStore;
  const state = { user: null, schools: [], transport: [], visits: [], management: [], profiles: [], sectors: [], classReports: [], classItems: [], teacherMappings: [], activeClassReportId: null, aulasModuleReady: true, idebResults: [], idebComposition: [], idebModuleReady: true };
  const roleLabels = { admin:'Administrador', gerencia:'Gerência Regional', coordenacao:'Coordenação', tecnico:'Técnico da GRE', visualizacao:'Visualização', escola:'Escola' };
  const titles = { dashboard:'Apresentação', transporte:'Gerência Regional • Transporte', ensino:'Ensino e Aprendizagem', visitas:'Ensino e Aprendizagem • Visitas', ideb:'Ensino e Aprendizagem • IDEB das Escolas', gestao:'Gestão e Inspeção • Acompanhamento Escolar', administracao:'Administração', prestacao:'Prestação de Contas', escolas:'Escolas', usuarios:'Usuários e Permissões', aulas:'Gestão e Inspeção • Acompanhamento de Aulas' };
  let transportCalendarDate = new Date();
  let driverCalendarDate = new Date();
  let driverTransport = [];
  let driverAccessKey = '';
  const transportMonthNames = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }
  function esc(v=''){ return String(v).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c])); }
  function fmtDate(v){ if(!v) return '—'; const [y,m,d]=String(v).slice(0,10).split('-'); return `${d}/${m}/${y}`; }
  function formData(form){ return Object.fromEntries(new FormData(form).entries()); }
  function setText(selector, value){ const el=$(selector); if(el) el.textContent=value; }
  function isExecutive(){ return ['admin','gerencia'].includes(state.user?.role); }
  function isManager(){ return ['admin','gerencia','coordenacao'].includes(state.user?.role); }
  function canManageTransport(){ return ['admin','gerencia'].includes(state.user?.role); }
  function canEditTransport(){ return canManageTransport(); }
  function canChangeTransportStatus(){ return canManageTransport(); }
  function canManageAulas(){ return ['admin','gerencia','coordenacao'].includes(state.user?.role); }
  function canManageIdeb(){ return ['admin','gerencia','coordenacao'].includes(state.user?.role); }
  function isReadOnly(){ return state.user?.role === 'visualizacao'; }
  function canWriteOperational(){ return ['admin','gerencia','coordenacao','tecnico'].includes(state.user?.role); }

  async function loadData(){
    try {
      const [schools, transport, visits, management] = await Promise.all(['schools','transport','visits','management'].map(store.list));
      Object.assign(state,{schools,transport,visits,management});
      if (isExecutive()) state.profiles=await store.listProfiles(); else state.profiles=[];
      if (isManager()) state.sectors=await store.listSectors(); else state.sectors=[];
      try{
        const [idebResults,idebComposition]=await Promise.all([store.listIdebResults(),store.listIdebComposition()]);
        state.idebResults=idebResults;
        state.idebComposition=idebComposition;
        state.idebModuleReady=true;
      }catch(idebErr){
        console.warn('Módulo IDEB ainda não inicializado:',idebErr);
        state.idebResults=[]; state.idebComposition=[]; state.idebModuleReady=false;
      }
      try{
        state.classReports=await store.listClassReports();
        if(!state.activeClassReportId && state.classReports.length) state.activeClassReportId=state.classReports[0].id;
        if(state.activeClassReportId && !state.classReports.some(r=>r.id===state.activeClassReportId)) state.activeClassReportId=state.classReports[0]?.id||null;
        state.classItems=state.activeClassReportId ? await store.listClassItems(state.activeClassReportId) : [];
        state.aulasModuleReady=true;
      }catch(aulasErr){
        console.warn('Módulo de aulas ainda não inicializado:', aulasErr);
        state.classReports=[]; state.classItems=[]; state.activeClassReportId=null; state.aulasModuleReady=false;
      }
      renderAll();
    } catch(err){
      console.error(err);
      toast('Não foi possível carregar as informações. Tente novamente em instantes.');
    }
  }

  function setUser(user){
    state.user = user;
    const label = roleLabels[user.role] || user.role;
    setText('#userMiniName', user.name || 'Usuário');
    setText('#userMiniRole', label);
    setText('#userAvatar', (user.name || 'U').trim()[0].toUpperCase());
    $$('.admin-only').forEach(el => el.classList.toggle('hidden', !isExecutive()));
    const schoolBtn=$('#newSchoolBtn'); if(schoolBtn) schoolBtn.classList.toggle('hidden', !isManager());
    const transportBtn=$('#newTransportBtn'); if(transportBtn) transportBtn.classList.toggle('hidden', !canManageTransport());
    const aulasBtn=$('#newAulasReportBtn'); if(aulasBtn) aulasBtn.classList.toggle('hidden', !canManageAulas());
    const idebBtn=$('#editIdebCompositionBtn'); if(idebBtn) idebBtn.classList.toggle('hidden', !canManageIdeb());
    const visitBtn=$('#newVisitBtn'); if(visitBtn) visitBtn.classList.toggle('hidden', !canWriteOperational());
    const managementBtn=$('#newManagementBtn'); if(managementBtn) managementBtn.classList.toggle('hidden', !canWriteOperational());
    setText('#dashboardUserName', user.name || 'Usuário');
    setText('#dashboardUserRole', label);
    setText('#dashboardAvatar', (user.name || 'U').trim()[0].toUpperCase());
  }

  function isDriverAccess(){
    return new URLSearchParams(location.search).has('acesso');
  }

  async function boot(){
    const config = await store.init();
    updateConnectionUi(config);

    if(isDriverAccess()){
      await showDriverAccess();
      return;
    }

    const user = await store.currentSession();
    if (user) await showApp(user); else showLogin();
  }

  function updateConnectionUi(config){ return; }

  function showLogin(){ $('#loginView')?.classList.remove('hidden'); $('#appView')?.classList.add('hidden'); }
  async function showApp(user){ $('#loginView')?.classList.add('hidden'); $('#appView')?.classList.remove('hidden'); setUser(user); await loadData(); navigate('dashboard'); }

  function driverVehicleClass(vehicle){ return vehicle==='S10'?'s10':vehicle==='Logan'?'logan':'polo'; }
  function driverFmtTime(v){ return String(v||'').slice(0,5)||'—'; }

  async function showDriverAccess(){
    $('#loginView')?.classList.add('hidden');
    $('#appView')?.classList.add('hidden');
    $('#driverView')?.classList.remove('hidden');
    driverAccessKey=new URLSearchParams(location.search).get('acesso')||'';
    await loadDriverTransport();
  }

  async function loadDriverTransport(){
    const area=$('#driverCalendarArea'), upcoming=$('#driverUpcoming'), error=$('#driverAccessError'), refresh=$('#driverRefreshBtn');
    try{
      if(refresh){refresh.disabled=true;refresh.textContent='↻ Atualizando...';}
      error?.classList.add('hidden');
      driverTransport=await store.listPublicTransport(driverAccessKey);
      area?.classList.remove('hidden');
      upcoming?.classList.remove('hidden');
      setText('#driverUpdatedAt',`Atualizado em ${new Date().toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}`);
      renderDriverCalendar();
      renderDriverUpcoming();
    }catch(err){
      console.error(err);
      driverTransport=[];
      area?.classList.add('hidden');
      upcoming?.classList.add('hidden');
      error?.classList.remove('hidden');
      setText('#driverUpdatedAt','');
    }finally{
      if(refresh){refresh.disabled=false;refresh.textContent='↻ Atualizar';}
    }
  }

  function renderDriverCalendar(){
    const grid=$('#driverCalendar'), month=$('#driverMonthLabel'), toolbar=$('#driverMonthToolbarLabel');
    if(!grid)return;
    const y=driverCalendarDate.getFullYear(),m=driverCalendarDate.getMonth();
    const label=`${transportMonthNames[m]} de ${y}`;
    if(month)month.textContent=label;
    if(toolbar)toolbar.textContent=label;
    const first=new Date(y,m,1),last=new Date(y,m+1,0),cells=[];
    for(let i=0;i<first.getDay();i++)cells.push('<div class="calendar-day outside"></div>');

    for(let d=1;d<=last.getDate();d++){
      const key=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const events=driverTransport.filter(x=>String(x.data||'').slice(0,10)===key&&x.status!=='Cancelado').sort((a,b)=>String(a.hora_saida||'').localeCompare(String(b.hora_saida||'')));
      const shown=events.slice(0,3).map(x=>`<div class="calendar-event ${driverVehicleClass(x.veiculo)}">${esc(x.veiculo)} • ${esc(x.destino||x.escola_nome||'Destino')}</div>`).join('');
      const more=events.length>3?`<div class="calendar-more">+${events.length-3} agendamento(s)</div>`:'';
      const today=new Date(),isToday=today.getFullYear()===y&&today.getMonth()===m&&today.getDate()===d;
      cells.push(`<button type="button" class="calendar-day driver-calendar-day ${events.length?'has-events':''} ${isToday?'today':''}" data-driver-date="${key}"><span class="calendar-number">${d}</span><div class="calendar-events">${shown}${more}</div></button>`);
    }
    grid.innerHTML=cells.join('');
  }

  function renderDriverUpcoming(){
    const el=$('#driverUpcomingList');if(!el)return;
    const now=new Date();now.setHours(0,0,0,0);
    const todayKey=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const rows=[...driverTransport].filter(x=>x.status!=='Cancelado'&&String(x.data||'').slice(0,10)>=todayKey).sort((a,b)=>`${a.data||''}${a.hora_saida||''}`.localeCompare(`${b.data||''}${b.hora_saida||''}`)).slice(0,8);
    el.innerHTML=rows.length?rows.map(x=>`<button class="driver-upcoming-item" type="button" data-driver-date="${esc(String(x.data||'').slice(0,10))}"><div class="driver-upcoming-date"><strong>${esc(fmtDate(x.data))}</strong><span>${esc(driverFmtTime(x.hora_saida))}</span></div><div class="driver-upcoming-main"><strong>${esc(x.destino||x.escola_nome||'Destino')}</strong><span>${esc(x.finalidade||'Deslocamento')}</span></div><span class="vehicle-chip ${driverVehicleClass(x.veiculo)}">${esc(x.veiculo||'—')}</span></button>`).join(''):'<div class="calendar-empty-day">Nenhum deslocamento futuro registrado.</div>';
  }

  function openDriverDay(key){
    const list=driverTransport.filter(x=>x.status!=='Cancelado'&&String(x.data||'').slice(0,10)===key).sort((a,b)=>String(a.hora_saida||'').localeCompare(String(b.hora_saida||'')));
    const [y,m,d]=key.split('-').map(Number);
    setText('#driverModalTitle',`${String(d).padStart(2,'0')} de ${transportMonthNames[m-1]} de ${y}`);
    const body=$('#driverModalBody');if(!body)return;
    body.innerHTML=list.length?`<div class="day-bookings">${list.map(x=>`<article class="day-booking driver-day-booking"><div class="day-booking-head"><div><p class="eyebrow">${esc(x.status||'Confirmado')}</p><h3>${esc(x.finalidade||'Deslocamento')}</h3></div><span class="vehicle-chip ${driverVehicleClass(x.veiculo)}">${esc(x.veiculo||'—')}</span></div><div class="booking-detail-grid"><div class="booking-detail"><small>Escola / destino</small><strong>${esc(x.escola_nome||x.destino||'—')}</strong></div><div class="booking-detail"><small>Destino</small><strong>${esc(x.destino||'—')}</strong></div><div class="booking-detail"><small>Responsável</small><strong>${esc(x.responsavel||'—')}</strong></div><div class="booking-detail"><small>Quem irá</small><strong>${esc(x.participantes||'—')}</strong></div><div class="booking-detail"><small>Saída</small><strong>${esc(driverFmtTime(x.hora_saida))}</strong></div><div class="booking-detail"><small>Retorno previsto</small><strong>${esc(driverFmtTime(x.previsao_retorno))}</strong></div></div></article>`).join('')}</div>`:'<div class="calendar-empty-day">Nenhum transporte agendado para esta data.</div>';
    $('#driverModal')?.classList.remove('hidden');
  }

  function closeDriverModal(){ $('#driverModal')?.classList.add('hidden'); }

  function navigate(view){
    if(view==='usuarios' && !isExecutive()){ toast('Apenas Gerência e Administrador podem gerenciar usuários.'); return; }
    $$('.view').forEach(v => v.classList.remove('active-view'));
    $$('.nav-item').forEach(v => v.classList.remove('active'));
    document.getElementById(view)?.classList.add('active-view');
    $(`.nav-item[data-view="${view}"]`)?.classList.add('active');
    setText('#pageTitle', titles[view] || 'Portal 8ª GRE');
    $('.sidebar')?.classList.remove('open');
  }

  function renderAll(){ renderStats(); renderDashboardLists(); renderSchools(); renderTransport(); renderVisits(); renderManagement(); renderUsers(); renderAulas(); renderIdeb(); renderSaebProficiency(); }
  function renderStats(){
    setText('#statTransport', state.transport.filter(x=>x.status!=='Cancelado').length);
    setText('#statVisits', state.visits.length);
    setText('#statSchools', state.schools.filter(s=>s.ativo !== false).length);
    setText('#statInterventions', state.management.filter(m => !['Concluída','Concluido','Concluído'].includes(m.status)).length);
  }
  function renderDashboardLists(){
    const trans = [...state.transport].filter(x=>x.status!=='Cancelado').sort((a,b)=>`${a.data||''}${a.hora_saida||''}`.localeCompare(`${b.data||''}${b.hora_saida||''}`)).slice(0,4);
    const transEl=$('#dashboardTransportList');
    if(transEl) transEl.innerHTML = trans.length ? trans.map(x=>`<div class="activity-item"><span class="activity-dot"></span><div><strong>${esc(fmtDate(x.data))} • ${esc(x.veiculo || '')}</strong><small>${esc(x.destino || x.escola_nome || 'Destino não informado')} — ${esc(x.responsavel || '')}</small></div></div>`).join('') : 'Nenhum agendamento cadastrado.';
    const visits = state.visits.slice(0,4);
    const visitEl=$('#dashboardVisitList');
    if(visitEl) visitEl.innerHTML = visits.length ? visits.map(x=>`<div class="activity-item"><span class="activity-dot" style="background:var(--green)"></span><div><strong>${esc(x.escola_nome || schoolName(x.escola_id))}</strong><small>${esc(fmtDate(x.data))} — ${esc(x.tecnico || '')}</small></div></div>`).join('') : 'Nenhuma visita cadastrada.';
  }
  function schoolName(id){ return state.schools.find(s=>s.id===id)?.nome || 'Escola não informada'; }
  function sectorName(id){ return state.sectors.find(s=>s.id===id)?.nome || '—'; }
  function schoolOptions(selected=''){ return `<option value="">Selecione</option>` + state.schools.filter(s=>s.ativo!==false).map(s=>`<option value="${esc(s.id)}" ${s.id===selected?'selected':''}>${esc(s.nome)} — ${esc(s.municipio||'')}</option>`).join(''); }
  function sectorOptions(selected=''){ return `<option value="">Sem setor vinculado</option>` + state.sectors.map(s=>`<option value="${esc(s.id)}" ${s.id===selected?'selected':''}>${esc(s.nome)}</option>`).join(''); }



  function idebCompositionMap(){
    return new Map(state.idebComposition.map(x=>[x.resultado_id,x.incluida!==false]));
  }

  function idebIncluded(row){
    const map=idebCompositionMap();
    return map.has(row.id) ? map.get(row.id) : true;
  }

  function idebRows(stage=null,year=null){
    return state.idebResults.filter(r=>(!stage||r.etapa===stage)&&(!year||Number(r.ano)===Number(year)));
  }

  function idebYears(stage){
    return [...new Set(idebRows(stage).map(r=>Number(r.ano)))].sort((a,b)=>b-a);
  }

  function idebPrevious(row){
    return state.idebResults
      .filter(r=>r.escola_nome===row.escola_nome && r.etapa===row.etapa && Number(r.ano)<Number(row.ano))
      .sort((a,b)=>Number(b.ano)-Number(a.ano))[0] || null;
  }

  function fmtIdeb(v){
    const n=Number(v);
    return Number.isFinite(n)?n.toFixed(1).replace('.',','):'—';
  }

  function fmtSigned(v){
    const n=Number(v);
    if(!Number.isFinite(n)) return '—';
    return `${n>0?'+':''}${n.toFixed(1).replace('.',',')}`;
  }

  function idebEvolutionClass(v){
    if(v===null || v===undefined || !Number.isFinite(Number(v))) return 'neutral';
    return Number(v)>0.05?'up':Number(v)<-0.05?'down':'stable';
  }

  function idebAverage(rows){
    const vals=rows.map(r=>Number(r.ideb)).filter(Number.isFinite);
    return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null;
  }

  function idebRegionalSeries(stage){
    const years=[...new Set(idebRows(stage).map(r=>Number(r.ano)))].sort((a,b)=>a-b);
    return years.map(ano=>{
      const rows=idebRows(stage,ano).filter(idebIncluded);
      return {ano,valor:idebAverage(rows),n:rows.length};
    }).filter(x=>x.valor!==null);
  }

  function idebLineSvg(points,opts={}){
    if(!points.length) return '<div class="empty-block">Sem histórico para exibir.</div>';
    const W=680,H=250,padL=44,padR=24,padT=22,padB=42;
    const vals=points.map(p=>Number(p.valor));
    let min=Math.min(...vals),max=Math.max(...vals);
    min=Math.max(0,Math.floor((min-.5)*2)/2);
    max=Math.min(10,Math.ceil((max+.5)*2)/2);
    if(max-min<1){min=Math.max(0,min-.5);max=Math.min(10,max+.5);}
    const x=i=>points.length===1?W/2:padL+i*(W-padL-padR)/(points.length-1);
    const y=v=>padT+(max-v)*(H-padT-padB)/(max-min||1);
    const poly=points.map((p,i)=>`${x(i)},${y(p.valor)}`).join(' ');
    const grids=Array.from({length:5},(_,i)=>{
      const val=min+(max-min)*i/4;
      return `<line x1="${padL}" y1="${y(val)}" x2="${W-padR}" y2="${y(val)}" class="ideb-grid-line"/><text x="${padL-8}" y="${y(val)+4}" text-anchor="end" class="ideb-axis-text">${val.toFixed(1).replace('.',',')}</text>`;
    }).join('');
    const labels=points.map((p,i)=>`<text x="${x(i)}" y="${H-14}" text-anchor="middle" class="ideb-axis-text">${p.ano}</text>`).join('');
    const dots=points.map((p,i)=>`<g><circle cx="${x(i)}" cy="${y(p.valor)}" r="5" class="ideb-chart-dot"/><text x="${x(i)}" y="${y(p.valor)-10}" text-anchor="middle" class="ideb-chart-value">${fmtIdeb(p.valor)}</text></g>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="ideb-svg" role="img" aria-label="${esc(opts.label||'Evolução do IDEB')}">${grids}<polyline points="${poly}" class="ideb-chart-line"/>${dots}${labels}</svg>`;
  }

  function syncIdebFilters(){
    const stage=$('#idebStageFilter')?.value||'Ensino Médio';
    const years=idebYears(stage);
    const yearEl=$('#idebYearFilter');
    if(!yearEl) return;
    const current=Number(yearEl.value)||years[0];
    yearEl.innerHTML=years.map(y=>`<option value="${y}">${y}</option>`).join('');
    yearEl.value=years.includes(current)?String(current):String(years[0]||2025);
  }



  function canonicalIdebSchoolName(name=''){
    const normalized=String(name||'')
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toUpperCase()
      .replace(/\s+/g,' ')
      .trim();

    if(
      normalized.includes('CETI LUIZ UBIRACI DE CARVALHO') ||
      normalized.includes('CETI LUIZ UBIARCI DE CARVALHO')
    ){
      return 'CETI Luiz Ubiarci de Carvalho';
    }
    return String(name||'');
  }

  function normalizeIdebGoalName(v=''){
    let s=String(v||'')
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g,' ')
      .replace(/\bESCOLA\b/g,' ')
      .replace(/\s+/g,' ')
      .trim();

    // O relatório recebido registra "Ubiarci"; a planilha de metas trouxe "Ubiraci".
    s=s.replace(/\bUBIRACI\b/g,'UBIARCI');

    // A EFADE VII aparece com nomenclaturas diferentes nas bases.
    if(s.includes('DONA JANDIRA') || s.includes('EFADE VII')) return 'EFADE VII DONA JANDIRA';
    return s;
  }

  const IDEB_GOALS_2025 = new Map([
    ['CETI ARMANDO BURLAMAQUI',4.78],
    ['CETI COSTA ALVARENGA',5.37],
    ['CETI DESEMBARGADOR PEDRO SA',5.97],
    ['CETI DOM EDILBERTO DINKELBORG',5.37],
    ['CETI DR JOSE DE MOURA FE',5.28],
    ['CETI DR JOSE GUSMAO',5.35],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO II',4.93],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO III',4.92],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO IV',4.60],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO V',5.06],
    ['CETI FARMACEUTICO JOAO CARVALHO',4.99],
    ['CETI FRANCIVAL RODRIGUES DO NASCIMENTO',5.14],
    ['CETI JOAO DE SOUSA MOURA',4.82],
    ['CETI LUIZ UBIARCI DE CARVALHO',5.29],
    ['CETI MIGUEL MARINHO',5.23],
    ['CETI ORLANDO CARVALHO',4.76],
    ['CETI PROFESSOR BALDUINO BARBOSA DE DEUS',5.04],
    ['CETI ROCHA NETO',5.56],
    ['CETI SAO JOAO BATISTA',5.35],
    ['CETI SAO SEBASTIAO',5.28],
    ['CETI WILSON NUNES MARTINS FILHO',5.47],
    ['CETI CLEMENTINO MARTINS',5.37],
    ['EFADE VII DONA JANDIRA',5.13],
    ['CETI SEVERO MARIA EULALIO',5.11]
  ]);

  const IDEB_GRE_GOAL_2025=5.30;

  function idebGoalForSchool(name){
    return IDEB_GOALS_2025.get(normalizeIdebGoalName(name)) ?? null;
  }

  function fmtIdebGoal(v){
    const n=Number(v);
    return Number.isFinite(n)?n.toFixed(2).replace('.',','):'—';
  }

  function fmtPercent(v){
    const n=Number(v);
    return Number.isFinite(n)?`${n.toFixed(1).replace('.',',')}%`:'—';
  }

  function idebGoalStatus(percent){
    if(!Number.isFinite(percent)) return ['Sem meta','neutral'];
    if(percent>=100) return ['Meta atingida','reached'];
    if(percent>=95) return ['Muito próximo','near'];
    return ['Abaixo da meta','below'];
  }

  function openIdebGoals2025(){
    const rows=idebRows('Ensino Médio',2025)
      .map(r=>{
        const goal=idebGoalForSchool(r.escola_nome);
        const actual=Number(r.ideb);
        const percent=goal&&Number.isFinite(actual)?(actual/goal)*100:null;
        return {...r,_goal:goal,_percent:percent};
      })
      .filter(r=>r._goal!==null && idebIncluded(r))
      .sort((a,b)=>String(a.escola_nome).localeCompare(String(b.escola_nome),'pt-BR'));

    // A nota da 8ª GRE é a média aritmética simples dos IDEBs 2025
    // de TODAS as escolas selecionadas na composição da GRE.
    const greRows=idebRows('Ensino Médio',2025).filter(idebIncluded);
    const greActual=idebAverage(greRows);
    const grePercent=greActual===null?null:(greActual/IDEB_GRE_GOAL_2025)*100;
    const reached=rows.filter(r=>Number.isFinite(r._percent)&&r._percent>=100).length;
    const averagePercent=rows.length
      ? rows.reduce((sum,r)=>sum+(Number.isFinite(r._percent)?r._percent:0),0)/rows.length
      : null;

    const rowsHtml=rows.map(r=>{
      const [label,cls]=idebGoalStatus(r._percent);
      return `<tr>
        <td class="school-cell"><strong>${esc(canonicalIdebSchoolName(r.escola_nome))}</strong><small>${esc(r.municipio||'')}</small></td>
        <td class="goal-number">${fmtIdebGoal(r._goal)}</td>
        <td class="goal-number"><strong>${fmtIdeb(r.ideb)}</strong></td>
        <td>
          <div class="goal-percent-wrap">
            <strong>${fmtPercent(r._percent)}</strong>
            <div class="goal-progress"><i style="width:${Math.min(100,Math.max(0,r._percent||0))}%"></i></div>
          </div>
        </td>
        <td><span class="goal-status ${cls}">${label}</span></td>
      </tr>`;
    }).join('');

    const greStatus=idebGoalStatus(grePercent);

    openModal(
      'Meta IDEB 2025',
      'Ensino Médio • 8ª GRE',
      `<div class="ideb-goals-modal ideb-goals-wide">
        <div class="ideb-goal-summary">
          <article><small>Meta da 8ª GRE</small><strong>${fmtIdebGoal(IDEB_GRE_GOAL_2025)}</strong><span>2025</span></article>
          <article><small>IDEB da 8ª GRE</small><strong>${greActual===null?'—':fmtIdeb(greActual)}</strong><span>Média aritmética das escolas selecionadas</span></article>
          <article><small>Percentual atingido</small><strong>${fmtPercent(grePercent)}</strong><span>${greStatus[0]}</span></article>
          <article><small>Escolas que atingiram a meta</small><strong>${reached}/${rows.length}</strong><span>${fmtPercent(averagePercent)} de cumprimento médio</span></article>
        </div>

        <div class="ideb-goal-note">
          <strong>Como é calculado?</strong>
          <span>Percentual atingido = IDEB 2025 ÷ Meta 2025 × 100. Valores iguais ou superiores a 100% indicam que a meta foi alcançada.</span>
        </div>

        <div class="table-wrap ideb-goal-table-wrap">
          <table class="ideb-goal-table">
            <thead>
              <tr><th>Escola</th><th>Meta 2025</th><th>IDEB 2025</th><th>% da meta atingida</th><th>Situação</th></tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="gre-goal-row">
                <td><strong>8ª GRE</strong><small>Média aritmética das escolas selecionadas</small></td>
                <td class="goal-number"><strong>${fmtIdebGoal(IDEB_GRE_GOAL_2025)}</strong></td>
                <td class="goal-number"><strong>${greActual===null?'—':fmtIdeb(greActual)}</strong></td>
                <td>
                  <div class="goal-percent-wrap">
                    <strong>${fmtPercent(grePercent)}</strong>
                    <div class="goal-progress"><i style="width:${Math.min(100,Math.max(0,grePercent||0))}%"></i></div>
                  </div>
                </td>
                <td><span class="goal-status ${greStatus[1]}">${greStatus[0]}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="hint">A linha da 8ª GRE usa a mesma composição de escolas selecionadas no módulo IDEB para 2025.</p>
        <div class="modal-actions"><button type="button" data-close class="btn primary">Fechar</button></div>
      </div>`
    );
    const goalsModal=document.querySelector('.modal-card:has(.ideb-goals-wide)');
    if(goalsModal) goalsModal.classList.add('ideb-goals-modal-card');
  }

  function renderIdeb(){
    const table=$('#idebTable');
    if(!table) return;

    const manageBtn=$('#editIdebCompositionBtn');
    if(manageBtn) manageBtn.classList.toggle('hidden',!canManageIdeb());

    if(!state.idebModuleReady){
      $('#idebNotice').innerHTML='<strong>Módulo temporariamente indisponível.</strong><span>Procure a administração do Portal 8ª GRE.</span>';
      table.innerHTML='';
      return;
    }

    syncIdebFilters();

    const stage=$('#idebStageFilter')?.value||'Ensino Médio';
    const year=Number($('#idebYearFilter')?.value)||idebYears(stage)[0]||2025;
    const sort=$('#idebSort')?.value||'ideb_desc';
    const q=($('#idebSearch')?.value||'').trim().toLocaleLowerCase('pt-BR');

    const allRows=idebRows(stage,year);
    const included=allRows.filter(idebIncluded);
    const avg=included.length
      ? included.reduce((sum,r)=>sum+Number(r.ideb||0),0)/included.length
      : null;
    const sortedIncluded=[...included].sort((a,b)=>Number(b.ideb)-Number(a.ideb));
    const maxRow=sortedIncluded[0]||null;
    const minRow=sortedIncluded.at(-1)||null;

    const series=idebRegionalSeries(stage);
    const seriesIndex=series.findIndex(x=>x.ano===year);
    const currentPoint=series[seriesIndex]||null;
    const previousPoint=seriesIndex>0?series[seriesIndex-1]:null;
    const greEvolution=currentPoint&&previousPoint?currentPoint.valor-previousPoint.valor:null;

    setText('#idebKpiAverage',avg===null?'—':fmtIdeb(avg));
    setText('#idebKpiAverageNote',`${stage} • ${year}`);
    setText('#idebKpiSchools',included.length);
    setText('#idebKpiSchoolsNote',`${allRows.length} escola(s) com resultado`);
    setText('#idebKpiMax',maxRow?fmtIdeb(maxRow.ideb):'—');
    setText('#idebKpiMaxSchool',maxRow?canonicalIdebSchoolName(maxRow.escola_nome):'—');
    setText('#idebKpiMin',minRow?fmtIdeb(minRow.ideb):'—');
    setText('#idebKpiMinSchool',minRow?canonicalIdebSchoolName(minRow.escola_nome):'—');
    setText('#idebKpiEvolution',greEvolution===null?'—':fmtSigned(greEvolution));
    setText('#idebKpiEvolutionNote',previousPoint?`${previousPoint.ano} → ${year}`:'Sem edição anterior consolidada');

    const chart=$('#idebGreChart');
    if(chart) chart.innerHTML=idebLineSvg(series,{label:`Média IDEB da 8ª GRE - ${stage}`});

    const schoolEvolution=included.map(r=>{
      const prev=idebPrevious(r);
      return {r,prev,evol:prev?Number(r.ideb)-Number(prev.ideb):null};
    });
    const advances=schoolEvolution.filter(x=>x.evol!==null&&x.evol>.05).length;
    const drops=schoolEvolution.filter(x=>x.evol!==null&&x.evol<-.05).length;
    const stable=schoolEvolution.filter(x=>x.evol!==null&&Math.abs(x.evol)<=.05).length;
    const avgLearning=idebAverage(included.filter(r=>r.aprendizado!==null).map(r=>({ideb:r.aprendizado})));
    const avgFlow=idebAverage(included.filter(r=>r.fluxo!==null).map(r=>({ideb:r.fluxo})));

    const analysis=$('#idebAnalysis');
    if(analysis){
      analysis.innerHTML=included.length?`
        <p>Na edição <strong>${year}</strong>, a média simples das <strong>${included.length}</strong> escolas selecionadas em <strong>${esc(stage)}</strong> é <strong>${fmtIdeb(avg)}</strong>.</p>
        ${previousPoint?`<p>Em relação a <strong>${previousPoint.ano}</strong>, a média regional ${greEvolution>0?'aumentou':greEvolution<0?'diminuiu':'permaneceu estável'} em <strong>${fmtSigned(greEvolution)}</strong> ponto(s).</p>`:''}
        <div class="ideb-analysis-badges">
          <span class="up">↑ ${advances} avançaram</span>
          <span class="stable">→ ${stable} mantiveram</span>
          <span class="down">↓ ${drops} recuaram</span>
        </div>
        ${year===2025&&avgLearning!==null?`<p>Nos componentes de 2025, o aprendizado médio é <strong>${avgLearning.toFixed(2).replace('.',',')}</strong> e o fluxo médio é <strong>${avgFlow.toFixed(2).replace('.',',')}</strong>.</p>`:''}
        <p class="hint">A composição utilizada no cálculo pode ser ajustada para cada edição.</p>
      `:'<div class="empty-block">Nenhuma escola selecionada para esta edição.</div>';
    }

    let display=allRows
      .filter(idebIncluded)
      .filter(r=>!q||[r.escola_nome,r.municipio].some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(q)));
    display=display.map(r=>{
      const prev=idebPrevious(r);
      return {...r,_prev:prev,_evol:prev?Number(r.ideb)-Number(prev.ideb):null};
    }).sort((a,b)=>{
      if(sort==='ideb_asc') return Number(a.ideb)-Number(b.ideb);
      if(sort==='evol_desc') return (b._evol??-99)-(a._evol??-99);
      if(sort==='evol_asc') return (a._evol??99)-(b._evol??99);
      if(sort==='school_asc') return String(a.escola_nome).localeCompare(String(b.escola_nome),'pt-BR');
      return Number(b.ideb)-Number(a.ideb);
    });

    setText('#idebResultCount',`${display.length} escola${display.length===1?'':'s'} selecionada${display.length===1?'':'s'}`);
    $('#idebEmpty')?.classList.toggle('hidden',display.length>0);

    table.innerHTML=display.map(r=>{
      const includedNow=idebIncluded(r);
      const cls=idebEvolutionClass(r._evol);
      return `<tr class="${includedNow?'':'ideb-row-excluded'}">
        <td class="school-cell"><strong>${esc(canonicalIdebSchoolName(r.escola_nome))}</strong></td>
        <td>${esc(r.municipio||'—')}</td>
        <td><strong class="ideb-score">${fmtIdeb(r.ideb)}</strong></td>
        <td>${r._prev?`${r._prev.ano}: ${fmtIdeb(r._prev.ideb)}`:'—'}</td>
        <td><span class="ideb-evol ${cls}">${r._evol===null?'—':fmtSigned(r._evol)}</span></td>
        <td>${r.aprendizado!==null&&r.aprendizado!==undefined?Number(r.aprendizado).toFixed(2).replace('.',','):'—'}</td>
        <td>${r.fluxo!==null&&r.fluxo!==undefined?Number(r.fluxo).toFixed(2).replace('.',','):'—'}</td>
        <td><span class="ideb-gre-status ${includedNow?'included':'excluded'}">${includedNow?'Considerada':'Fora do cálculo'}</span></td>
        <td><button class="action-btn" type="button" data-ideb-school="${esc(r.id)}">Analisar</button></td>
      </tr>`;
    }).join('');
  }

  function openIdebSchool(rowId){
    const row=state.idebResults.find(r=>r.id===rowId);
    if(!row) return;
    const hist=state.idebResults
      .filter(r=>r.escola_nome===row.escola_nome&&r.etapa===row.etapa)
      .sort((a,b)=>Number(a.ano)-Number(b.ano));
    const current=hist.find(r=>Number(r.ano)===2025)||hist.at(-1);
    const points=hist.map(r=>({ano:Number(r.ano),valor:Number(r.ideb)}));
    const first=hist[0],last=hist.at(-1),accum=first&&last?Number(last.ideb)-Number(first.ideb):null;

    openModal(
      row.escola_nome,
      `${row.etapa} • Evolução do IDEB`,
      `<div class="ideb-school-modal">
        <div class="ideb-school-summary">
          <div><small>Último IDEB</small><strong>${fmtIdeb(last?.ideb)}</strong><span>${last?.ano||''}</span></div>
          <div><small>Evolução acumulada</small><strong class="${idebEvolutionClass(accum)}">${accum===null?'—':fmtSigned(accum)}</strong><span>${first?.ano||''} → ${last?.ano||''}</span></div>
          <div><small>Município</small><strong class="text-value">${esc(row.municipio||'—')}</strong><span>${esc(row.etapa)}</span></div>
        </div>
        <div class="ideb-modal-chart">${idebLineSvg(points,{label:`Evolução do IDEB - ${canonicalIdebSchoolName(row.escola_nome)}`})}</div>
        ${current&&Number(current.ano)===2025?`
          <div class="ideb-component-grid">
            <div><small>Aprendizado 2025</small><strong>${Number(current.aprendizado).toFixed(2).replace('.',',')}</strong></div>
            <div><small>Fluxo 2025</small><strong>${Number(current.fluxo).toFixed(2).replace('.',',')}</strong></div>
            <div><small>Português</small><strong>${Number(current.portugues).toFixed(2).replace('.',',')}</strong></div>
            <div><small>Matemática</small><strong>${Number(current.matematica).toFixed(2).replace('.',',')}</strong></div>
          </div>
        `:''}
        <div class="table-wrap"><table class="mini-history-table"><thead><tr><th>Edição</th><th>IDEB</th><th>GRE</th></tr></thead><tbody>
          ${[...hist].reverse().map(r=>`<tr><td>${r.ano}</td><td><strong>${fmtIdeb(r.ideb)}</strong></td><td>${idebIncluded(r)?'Considerada':'Fora do cálculo'}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="hint">Fonte: relatórios IDEB/INEP enviados à 8ª GRE.</p>
        <div class="modal-actions"><button type="button" data-close class="btn primary">Fechar</button></div>
      </div>`
    );
  }

  function openIdebComposition(){
    if(!canManageIdeb()){ toast('Seu perfil possui acesso somente para consulta.'); return; }
    const stage=$('#idebStageFilter')?.value||'Ensino Médio';
    const year=Number($('#idebYearFilter')?.value)||2025;
    const rows=idebRows(stage,year).sort((a,b)=>String(a.escola_nome).localeCompare(String(b.escola_nome),'pt-BR'));

    openModal(
      'Definir escolas da GRE',
      `${stage} • IDEB ${year}`,
      `<div class="ideb-composition">
        <p>Marque somente as escolas que pertenciam à <strong>8ª GRE</strong> no período da avaliação desta edição. Essa seleção será usada na média e nos indicadores regionais.</p>
        <div class="ideb-composition-actions">
          <button id="idebSelectAll" type="button" class="btn secondary small">Selecionar todas</button>
          <button id="idebClearAll" type="button" class="btn secondary small">Limpar seleção</button>
          <strong id="idebCompositionCount"></strong>
        </div>
        <div class="ideb-composition-list">
          ${rows.map(r=>`<label class="ideb-check-row"><input type="checkbox" data-ideb-composition="${esc(r.id)}" ${idebIncluded(r)?'checked':''}><span><strong>${esc(canonicalIdebSchoolName(r.escola_nome))}</strong><small>${esc(r.municipio||'')} • IDEB ${fmtIdeb(r.ideb)}</small></span></label>`).join('')}
        </div>
        <div class="modal-actions">
          <button type="button" data-close class="btn secondary">Cancelar</button>
          <button id="saveIdebCompositionBtn" type="button" class="btn ideb-btn">Salvar composição da GRE</button>
        </div>
      </div>`
    );
    updateIdebCompositionCount();
  }

  function updateIdebCompositionCount(){
    const checks=$$('[data-ideb-composition]');
    const selected=checks.filter(c=>c.checked).length;
    setText('#idebCompositionCount',`${selected} de ${checks.length} selecionadas`);
  }

  async function saveIdebComposition(){
    const checks=$$('[data-ideb-composition]');
    if(!checks.length) return;
    const btn=$('#saveIdebCompositionBtn');
    try{
      if(btn){btn.disabled=true;btn.textContent='Salvando...';}
      const items=checks.map(c=>({resultado_id:c.dataset.idebComposition,incluida:c.checked}));
      const saved=await store.saveIdebComposition(items);
      const map=new Map(saved.map(x=>[x.resultado_id,x]));
      state.idebComposition=state.idebComposition.filter(x=>!map.has(x.resultado_id));
      state.idebComposition.push(...saved);
      closeModal();
      renderIdeb();
      toast('Composição da GRE atualizada.');
    }catch(err){
      console.error(err);
      toast('Não foi possível salvar a composição.');
    }finally{
      if(btn&&document.body.contains(btn)){btn.disabled=false;btn.textContent='Salvar composição da GRE';}
    }
  }


  // =========================================================
  // PROFICIÊNCIA SAEB — MATEMÁTICA E LÍNGUA PORTUGUESA
  // Dados históricos transcritos dos relatórios IDEB/SAEB enviados à 8ª GRE.
  // Em 2025, os valores do banco IDEB prevalecem sobre a série estática.
  // =========================================================
  const SAEB_YEARS=[2017,2019,2021,2023,2025];
  const SAEB_HISTORY=new Map([
    ['CETI ARMANDO BURLAMAQUI',{matematica:{2023:262.48,2025:271.83},portugues:{2023:271.19,2025:256.62}}],
    ['CETI CLEMENTINO MARTINS',{matematica:{2017:263.67,2019:260.63,2023:265.84,2025:311.37},portugues:{2017:252.24,2023:264.5,2025:289.49}}],
    ['CETI COSTA ALVARENGA',{matematica:{2019:242.47,2023:259.14,2025:270.56},portugues:{2023:247.74,2025:266.79}}],
    ['CETI DESEMBARGADOR PEDRO SA',{matematica:{2017:316.37,2019:292.99,2023:303.89,2025:334.48},portugues:{2017:308.30,2023:290.78,2025:290.27}}],
    ['CETI DOM EDILBERTO DINKELBORG',{matematica:{2017:259.93,2019:251.57,2023:255.94,2025:339.17},portugues:{2017:247.63,2019:243.66,2023:258.9,2025:294.67}}],
    ['CETI DR JOSE DE MOURA FE',{matematica:{2017:239.71,2019:255.90,2023:254.44,2025:267.33},portugues:{2017:232.57,2019:260.09,2023:242.89,2025:286.26}}],
    ['CETI DR JOSE GUSMAO',{matematica:{2017:248.21,2019:251.31,2023:265.08,2025:295.66},portugues:{2017:232.88,2023:245.53,2025:284.35}}],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO II',{matematica:{2019:255.72,2025:256.75},portugues:{2019:237.78,2025:248.72}}],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO III',{matematica:{2017:261.41,2019:249.31,2023:253.05,2025:268.24},portugues:{2017:227.72,2019:228.21,2023:233.50,2025:247.81}}],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO IV',{matematica:{2017:264.86,2019:247.85,2023:249.27,2025:251.43},portugues:{2017:246.63,2019:238.57,2023:228.46,2025:248.02}}],
    ['CETI FAMILIA AGRICOLA DOM EDILBERTO V',{matematica:{2019:253.92,2023:259.80,2025:284.20},portugues:{2019:234.60,2023:225.85,2025:253.98}}],
    ['CETI FARMACEUTICO JOAO CARVALHO',{matematica:{2019:267.64,2025:280.08},portugues:{2019:258.05,2025:281.75}}],
    ['CETI FRANCIVAL RODRIGUES DO NASCIMENTO',{matematica:{2017:258.72,2019:177.24,2021:252.05,2023:253.74,2025:261.19},portugues:{2019:198.47,2023:245.78,2025:265.54}}],
    ['CETI JOAO DE SOUSA MOURA',{matematica:{2017:238.36,2019:269.37,2021:267.15,2023:269.03,2025:295.62},portugues:{2019:261.91,2023:271.7,2025:310.52}}],
    ['CETI LUIZ UBIARCI DE CARVALHO',{matematica:{2017:249.29,2019:225.09,2023:248.24,2025:261.70},portugues:{2017:249.29,2019:230.66,2023:246.1,2025:265.04}}],
    ['CETI MIGUEL MARINHO',{matematica:{2017:243.62,2019:259.08,2023:272.67,2025:291.48},portugues:{2019:281.08,2023:267.9,2025:303.25}}],
    ['CETI ORLANDO CARVALHO',{matematica:{2017:249.88,2019:260.61,2023:265.11,2025:345.81},portugues:{2023:269.2,2025:295.82}}],
    ['CETI PROFESSOR BALDUINO BARBOSA DE DEUS',{matematica:{2019:248.21,2023:281.91,2025:294.09},portugues:{2019:262.25,2023:281.2,2025:271.25}}],
    ['CETI ROCHA NETO',{matematica:{2017:277.00,2019:292.51,2021:273.01,2023:286.75,2025:291.71},portugues:{2023:276.98,2025:292.27}}],
    ['CETI SAO JOAO BATISTA',{matematica:{2017:264.17,2019:265.39,2023:261.20,2025:272.16},portugues:{2017:249.38,2019:250.18,2023:258.1,2025:266.96}}],
    ['CETI SAO SEBASTIAO',{matematica:{2017:283.29,2019:300.88,2021:305.11,2023:310.74,2025:345.39},portugues:{2021:312.76,2023:295.45,2025:314.99}}],
    ['CETI SEVERO MARIA EULALIO',{matematica:{2019:271.40,2023:266.62,2025:271.22},portugues:{2019:261.90,2023:265.7,2025:268.01}}],
    ['CETI WILSON NUNES MARTINS FILHO',{matematica:{2017:224.17,2019:285.07,2023:288.89,2025:339.54},portugues:{2023:274.05,2025:319.39}}],
    ['EFADE VII DONA JANDIRA',{matematica:{2019:241.06,2025:261.06},portugues:{2019:249.23,2025:252.29}}]
  ]);


  const SAEB_APPROX_VALUES=new Set([
    'CETI CLEMENTINO MARTINS|portugues|2023',
    'CETI DOM EDILBERTO DINKELBORG|portugues|2023',
    'CETI JOAO DE SOUSA MOURA|portugues|2023',
    'CETI LUIZ UBIARCI DE CARVALHO|portugues|2023',
    'CETI MIGUEL MARINHO|portugues|2023',
    'CETI ORLANDO CARVALHO|portugues|2023',
    'CETI PROFESSOR BALDUINO BARBOSA DE DEUS|portugues|2023',
    'CETI SAO JOAO BATISTA|portugues|2023',
    'CETI SEVERO MARIA EULALIO|portugues|2023'
  ]);

  function saebKey(name=''){ return normalizeIdebGoalName(name); }
  function saebSubjectLabel(subject){ return subject==='portugues'?'Língua Portuguesa':'Matemática'; }
  function fmtSaeb(v){ const n=Number(v); return Number.isFinite(n)?n.toFixed(2).replace('.',','):'—'; }

  function saebApprox(name,subject,year){
    return SAEB_APPROX_VALUES.has(`${saebKey(name)}|${subject}|${Number(year)}`);
  }
  function fmtSaebEntry(name,subject,year,value){
    const base=fmtSaeb(value);
    return base==='—'?base:`${saebApprox(name,subject,year)?'≈ ':''}${base}`;
  }
  function fmtSignedSaeb(v){
    const n=Number(v);
    return Number.isFinite(n)?`${n>0?'+':''}${n.toFixed(2).replace('.',',')}`:'—';
  }


  function saebIdebRow(name,year){
    const key=saebKey(name);
    return state.idebResults.find(r=>r.etapa==='Ensino Médio'&&Number(r.ano)===Number(year)&&saebKey(r.escola_nome)===key)||null;
  }

  function saebSelected(name,year){
    const row=saebIdebRow(name,year)||saebIdebRow(name,2025);
    return row?idebIncluded(row):true;
  }

  function saebValue(name,subject,year){
    if(Number(year)===2025){
      const row=saebIdebRow(name,2025);
      const n=Number(row?.[subject]);
      if(Number.isFinite(n)) return n;
    }
    const item=SAEB_HISTORY.get(saebKey(name));
    const n=Number(item?.[subject]?.[Number(year)]);
    return Number.isFinite(n)?n:null;
  }

  function saebSelectedSchools(){
    const rows=idebRows('Ensino Médio',2025).filter(idebIncluded);
    const map=new Map(rows.map(r=>[saebKey(r.escola_nome),canonicalIdebSchoolName(r.escola_nome)]));
    SAEB_HISTORY.forEach((_,key)=>{ if(!map.has(key)) map.set(key,key); });
    return [...map.entries()]
      .filter(([key,name])=>saebSelected(name,2025))
      .map(([key,name])=>({key,name}))
      .sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  }

  function saebRows(subject,year){
    return saebSelectedSchools().map(s=>({
      ...s,
      value:saebValue(s.name,subject,year)
    })).filter(r=>Number.isFinite(r.value)&&saebSelected(r.name,year));
  }

  function saebGreSeries(subject){
    return SAEB_YEARS.map(year=>{
      const rows=saebRows(subject,year);
      if(!rows.length) return null;
      return {ano:year,valor:rows.reduce((sum,r)=>sum+r.value,0)/rows.length,n:rows.length};
    }).filter(Boolean);
  }

  function saebPreviousValue(name,subject,year=2025){
    const years=SAEB_YEARS.filter(y=>y<year).sort((a,b)=>b-a);
    for(const y of years){
      const v=saebValue(name,subject,y);
      if(Number.isFinite(v)) return {ano:y,valor:v};
    }
    return null;
  }

  function saebLineSvg(points,label='Evolução da proficiência'){
    if(!points.length) return '<div class="empty-block">Sem histórico suficiente para exibir.</div>';
    const W=720,H=270,padL=58,padR=26,padT=26,padB=44;
    const vals=points.map(p=>Number(p.valor));
    let min=Math.floor((Math.min(...vals)-15)/10)*10;
    let max=Math.ceil((Math.max(...vals)+15)/10)*10;
    if(max-min<40){min-=10;max+=10;}
    const x=i=>points.length===1?W/2:padL+i*(W-padL-padR)/(points.length-1);
    const y=v=>padT+(max-v)*(H-padT-padB)/(max-min||1);
    const poly=points.map((p,i)=>`${x(i)},${y(p.valor)}`).join(' ');
    const grids=Array.from({length:5},(_,i)=>{
      const val=min+(max-min)*i/4;
      return `<line x1="${padL}" y1="${y(val)}" x2="${W-padR}" y2="${y(val)}" class="saeb-grid-line"/><text x="${padL-9}" y="${y(val)+4}" text-anchor="end" class="saeb-axis-text">${val.toFixed(0)}</text>`;
    }).join('');
    const labels=points.map((p,i)=>`<text x="${x(i)}" y="${H-15}" text-anchor="middle" class="saeb-axis-text">${p.ano}</text>`).join('');
    const dots=points.map((p,i)=>`<g><circle cx="${x(i)}" cy="${y(p.valor)}" r="5" class="saeb-chart-dot"/><text x="${x(i)}" y="${y(p.valor)-11}" text-anchor="middle" class="saeb-chart-value">${fmtSaeb(p.valor)}</text><text x="${x(i)}" y="${y(p.valor)+20}" text-anchor="middle" class="saeb-chart-count">${p.n?`${p.n} esc.`:''}</text></g>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="saeb-svg" role="img" aria-label="${esc(label)}">${grids}<polyline points="${poly}" class="saeb-chart-line"/>${dots}${labels}</svg>`;
  }

  function syncSaebSchoolFilter(){
    const el=$('#saebSchoolFilter'); if(!el) return;
    const cur=el.value;
    const schools=saebSelectedSchools();
    el.innerHTML='<option value="">Todas as escolas selecionadas</option>'+schools.map(s=>`<option value="${esc(s.key)}">${esc(s.name)}</option>`).join('');
    if(schools.some(s=>s.key===cur)) el.value=cur;
  }


  function saebComparableGrowth(subject,fromYear=2023,toYear=2025){
    const rows=saebSelectedSchools().map(s=>{
      const from=saebValue(s.name,subject,fromYear);
      const to=saebValue(s.name,subject,toYear);
      return {...s,from,to};
    }).filter(r=>
      Number.isFinite(r.from)&&Number.isFinite(r.to)&&
      saebSelected(r.name,fromYear)&&saebSelected(r.name,toYear)
    );
    if(!rows.length) return {rows:[],from:null,to:null,delta:null,pct:null,n:0};
    const from=rows.reduce((sum,r)=>sum+r.from,0)/rows.length;
    const to=rows.reduce((sum,r)=>sum+r.to,0)/rows.length;
    return {rows,from,to,delta:to-from,pct:from?((to/from)-1)*100:null,n:rows.length};
  }

  function saebCompareSvg(math,lp){
    if(!math.n&&!lp.n) return '<div class="empty-block">Sem dados comparáveis para 2023 e 2025.</div>';
    const data=[
      {label:'Matemática',from:math.from,to:math.to},
      {label:'Língua Portuguesa',from:lp.from,to:lp.to}
    ].filter(x=>Number.isFinite(x.from)&&Number.isFinite(x.to));
    const vals=data.flatMap(x=>[x.from,x.to]);
    const W=720,H=270,padL=65,padR=32,padT=28,padB=52;
    let min=Math.floor((Math.min(...vals)-12)/10)*10;
    let max=Math.ceil((Math.max(...vals)+12)/10)*10;
    if(max-min<40){min-=10;max+=10;}
    const x1=190,x2=560;
    const y=v=>padT+(max-v)*(H-padT-padB)/(max-min||1);
    const grids=Array.from({length:5},(_,i)=>{
      const val=min+(max-min)*i/4;
      return `<line x1="${padL}" y1="${y(val)}" x2="${W-padR}" y2="${y(val)}" class="saeb-grid-line"/><text x="${padL-9}" y="${y(val)+4}" text-anchor="end" class="saeb-axis-text">${val.toFixed(0)}</text>`;
    }).join('');
    const colors=['#276ea3','#168153'];
    const series=data.map((d,i)=>{
      const c=colors[i];
      return `<g>
        <line x1="${x1}" y1="${y(d.from)}" x2="${x2}" y2="${y(d.to)}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="${x1}" cy="${y(d.from)}" r="6" fill="#fff" stroke="${c}" stroke-width="4"/>
        <circle cx="${x2}" cy="${y(d.to)}" r="6" fill="#fff" stroke="${c}" stroke-width="4"/>
        <text x="${x1}" y="${y(d.from)-12}" text-anchor="middle" fill="${c}" font-size="12" font-weight="800">${fmtSaeb(d.from)}</text>
        <text x="${x2}" y="${y(d.to)-12}" text-anchor="middle" fill="${c}" font-size="12" font-weight="800">${fmtSaeb(d.to)}</text>
        <text x="${x2+22}" y="${y(d.to)+4}" fill="${c}" font-size="11" font-weight="800">${esc(d.label)}</text>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="saeb-svg" role="img" aria-label="Comparativo de proficiência da 8ª GRE entre 2023 e 2025">${grids}${series}<text x="${x1}" y="${H-18}" text-anchor="middle" class="saeb-axis-text">2023</text><text x="${x2}" y="${H-18}" text-anchor="middle" class="saeb-axis-text">2025</text></svg>`;
  }

  function syncSaebSubjectButtons(){
    const subject=$('#saebSubjectFilter')?.value||'matematica';
    $$('[data-saeb-subject]').forEach(btn=>btn.classList.toggle('active',btn.dataset.saebSubject===subject));
  }

  function renderSaebGrowthComparison(){
    const math=saebComparableGrowth('matematica',2023,2025);
    const lp=saebComparableGrowth('portugues',2023,2025);

    setText('#saebGrowthMath2023',fmtSaeb(math.from));
    setText('#saebGrowthMath2025',fmtSaeb(math.to));
    setText('#saebGrowthMathDelta',math.delta===null?'—':`${fmtSignedSaeb(math.delta)} pts`);
    setText('#saebGrowthMathText',math.n?`${math.n} escola(s) comparáveis • ${math.pct>=0?'+':''}${math.pct.toFixed(1).replace('.',',')}%`:'Sem grupo comparável');

    setText('#saebGrowthLp2023',fmtSaeb(lp.from));
    setText('#saebGrowthLp2025',fmtSaeb(lp.to));
    setText('#saebGrowthLpDelta',lp.delta===null?'—':`${fmtSignedSaeb(lp.delta)} pts`);
    setText('#saebGrowthLpText',lp.n?`${lp.n} escola(s) comparáveis • ${lp.pct>=0?'+':''}${lp.pct.toFixed(1).replace('.',',')}%`:'Sem grupo comparável');

    const chart=$('#saebDisciplineCompareChart');
    if(chart) chart.innerHTML=saebCompareSvg(math,lp);

    const summary=$('#saebGrowthSummary');
    if(summary){
      summary.innerHTML=`
        <p>Entre <strong>2023</strong> e <strong>2025</strong>, considerando o mesmo grupo de escolas com resultado nas duas edições:</p>
        <div class="saeb-analysis-badges">
          <span class="${math.delta>=0?'up':'down'}">Matemática ${fmtSignedSaeb(math.delta)} pts</span>
          <span class="${lp.delta>=0?'up':'down'}">Língua Portuguesa ${fmtSignedSaeb(lp.delta)} pts</span>
        </div>
        <p><strong>Matemática:</strong> ${fmtSaeb(math.from)} → ${fmtSaeb(math.to)} (${math.n} escola(s)).</p>
        <p><strong>Língua Portuguesa:</strong> ${fmtSaeb(lp.from)} → ${fmtSaeb(lp.to)} (${lp.n} escola(s)).</p>
        <p class="hint">O uso do mesmo grupo nos dois anos evita que a entrada ou saída de escolas distorça o crescimento da GRE.</p>`;
    }

    const tbody=$('#saebDisciplineCompareTable');
    if(tbody){
      const schools=saebSelectedSchools().map(s=>{
        const m23=saebValue(s.name,'matematica',2023),m25=saebValue(s.name,'matematica',2025);
        const p23=saebValue(s.name,'portugues',2023),p25=saebValue(s.name,'portugues',2025);
        return {...s,m23,m25,p23,p25,
          dm:Number.isFinite(m23)&&Number.isFinite(m25)?m25-m23:null,
          dp:Number.isFinite(p23)&&Number.isFinite(p25)?p25-p23:null
        };
      }).filter(r=>saebSelected(r.name,2025)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
      setText('#saebCompareCount',`${schools.length} escola${schools.length===1?'':'s'} selecionada${schools.length===1?'':'s'}`);
      tbody.innerHTML=schools.map(r=>{
        const cm=r.dm===null?'neutral':r.dm>.05?'up':r.dm<-.05?'down':'stable';
        const cp=r.dp===null?'neutral':r.dp>.05?'up':r.dp<-.05?'down':'stable';
        return `<tr>
          <td class="school-cell"><strong>${esc(r.name)}</strong></td>
          <td>${fmtSaebEntry(r.name,'matematica',2023,r.m23)}</td>
          <td>${fmtSaebEntry(r.name,'matematica',2025,r.m25)}</td>
          <td><span class="ideb-evol ${cm}">${fmtSignedSaeb(r.dm)}</span></td>
          <td>${fmtSaebEntry(r.name,'portugues',2023,r.p23)}</td>
          <td>${fmtSaebEntry(r.name,'portugues',2025,r.p25)}</td>
          <td><span class="ideb-evol ${cp}">${fmtSignedSaeb(r.dp)}</span></td>
        </tr>`;
      }).join('');
    }
  }

  function setIdebInternalTab(tab='overview'){
    const saeb=tab==='saeb';
    $('#idebOverviewPanel')?.classList.toggle('hidden',saeb);
    $('#idebSaebPanel')?.classList.toggle('hidden',!saeb);
    $('#idebOverviewTab')?.classList.toggle('active',!saeb);
    $('#idebSaebTab')?.classList.toggle('active',saeb);
    if(saeb) renderSaebProficiency();
  }

  function renderSaebProficiency(){
    const table=$('#saebTable'); if(!table) return;
    syncSaebSubjectButtons();
    renderSaebGrowthComparison();
    if(!state.idebModuleReady){
      table.innerHTML='';
      $('#saebAnalysis').innerHTML='<div class="empty-block">O módulo IDEB precisa estar disponível para definir a composição das escolas.</div>';
      return;
    }

    syncSaebSchoolFilter();
    const subject=$('#saebSubjectFilter')?.value||'matematica';
    const year=Number($('#saebYearFilter')?.value)||2025;
    const schoolKey=$('#saebSchoolFilter')?.value||'';
    const sort=$('#saebSort')?.value||'score_desc';
    const q=($('#saebSearch')?.value||'').trim().toLocaleLowerCase('pt-BR');
    const subjectLabel=saebSubjectLabel(subject);

    const yearRows=saebRows(subject,year);
    const avg=yearRows.length?yearRows.reduce((s,r)=>s+r.value,0)/yearRows.length:null;
    const ordered=[...yearRows].sort((a,b)=>b.value-a.value);
    const maxRow=ordered[0]||null,minRow=ordered.at(-1)||null;
    const series=saebGreSeries(subject);
    const pos=series.findIndex(p=>p.ano===year);
    const current=pos>=0?series[pos]:null;
    const prev=pos>0?series[pos-1]:null;
    const evol=current&&prev?current.valor-prev.valor:null;

    setText('#saebKpiAverage',avg===null?'—':fmtSaeb(avg));
    setText('#saebKpiAverageNote',`${subjectLabel} • ${year}`);
    setText('#saebKpiSchools',yearRows.length);
    setText('#saebKpiSchoolsNote','com resultado disponível');
    setText('#saebKpiMax',maxRow?fmtSaeb(maxRow.value):'—');
    setText('#saebKpiMaxSchool',maxRow?maxRow.name:'—');
    setText('#saebKpiMin',minRow?fmtSaeb(minRow.value):'—');
    setText('#saebKpiMinSchool',minRow?minRow.name:'—');
    setText('#saebKpiEvolution',evol===null?'—':`${evol>0?'+':''}${evol.toFixed(2).replace('.',',')}`);
    setText('#saebKpiEvolutionNote',prev?`${prev.ano} → ${year}`:'Sem edição anterior comparável');
    setText('#saebChartTitle',`Média de ${subjectLabel} por edição`);
    const chart=$('#saebGreChart'); if(chart) chart.innerHTML=saebLineSvg(series,`Média da 8ª GRE em ${subjectLabel}`);

    const analysis=$('#saebAnalysis');
    if(analysis){
      const comparison=prev&&current?current.valor-prev.valor:null;
      analysis.innerHTML=yearRows.length?`
        <p>Na edição <strong>${year}</strong>, a média simples da 8ª GRE em <strong>${subjectLabel}</strong> é <strong>${fmtSaeb(avg)}</strong>, considerando <strong>${yearRows.length}</strong> escola(s) selecionada(s) com resultado disponível.</p>
        ${comparison!==null?`<p>Em relação a <strong>${prev.ano}</strong>, a média ${comparison>0?'aumentou':comparison<0?'diminuiu':'permaneceu estável'} em <strong>${comparison>0?'+':''}${comparison.toFixed(2).replace('.',',')}</strong> ponto(s).</p>`:''}
        <p>Maior resultado da edição: <strong>${maxRow?`${maxRow.name} (${fmtSaeb(maxRow.value)})`:'—'}</strong>.</p>
        <p>Menor resultado da edição: <strong>${minRow?`${minRow.name} (${fmtSaeb(minRow.value)})`:'—'}</strong>.</p>
        <p class="hint">A quantidade de escolas pode variar entre edições porque alguns relatórios não apresentam resultado em todos os anos.</p>
      `:'<div class="empty-block">Nenhuma escola selecionada possui resultado nesta edição.</div>';
    }

    let rows=saebSelectedSchools().map(s=>{
      const values=Object.fromEntries(SAEB_YEARS.map(y=>[y,saebValue(s.name,subject,y)]));
      const previous=saebPreviousValue(s.name,subject,2025);
      const latest=values[2025];
      const evolution=Number.isFinite(latest)&&previous?latest-previous.valor:null;
      return {...s,values,previous,evolution,score:values[year]};
    }).filter(r=>!schoolKey||r.key===schoolKey)
      .filter(r=>!q||r.name.toLocaleLowerCase('pt-BR').includes(q));

    rows.sort((a,b)=>{
      if(sort==='score_asc') return (a.score??9999)-(b.score??9999);
      if(sort==='evol_desc') return (b.evolution??-9999)-(a.evolution??-9999);
      if(sort==='evol_asc') return (a.evolution??9999)-(b.evolution??9999);
      if(sort==='school_asc') return a.name.localeCompare(b.name,'pt-BR');
      return (b.score??-9999)-(a.score??-9999);
    });

    setText('#saebResultCount',`${rows.length} escola${rows.length===1?'':'s'}`);
    $('#saebEmpty')?.classList.toggle('hidden',rows.length>0);
    table.innerHTML=rows.map(r=>{
      const cls=r.evolution===null?'neutral':r.evolution>0.05?'up':r.evolution<-.05?'down':'stable';
      return `<tr>
        <td class="school-cell"><strong>${esc(r.name)}</strong></td>
        ${SAEB_YEARS.map(y=>`<td class="saeb-score-cell ${y===year?'current':''}">${fmtSaebEntry(r.name,subject,y,r.values[y])}</td>`).join('')}
        <td><span class="ideb-evol ${cls}">${r.evolution===null?'—':`${r.evolution>0?'+':''}${r.evolution.toFixed(2).replace('.',',')}`}</span>${r.previous?`<small class="saeb-prev-note">desde ${r.previous.ano}</small>`:''}</td>
        <td><button class="action-btn" type="button" data-saeb-school="${esc(r.key)}">Analisar</button></td>
      </tr>`;
    }).join('');
  }

  function openSaebSchool(key){
    const school=saebSelectedSchools().find(s=>s.key===key); if(!school) return;
    const rows=SAEB_YEARS.map(year=>({
      year,
      portugues:saebValue(school.name,'portugues',year),
      matematica:saebValue(school.name,'matematica',year)
    })).filter(r=>Number.isFinite(r.portugues)||Number.isFinite(r.matematica));
    openModal(
      school.name,
      'Proficiência SAEB • Ensino Médio',
      `<div class="saeb-school-modal">
        <div class="table-wrap"><table class="mini-history-table saeb-school-table"><thead><tr><th>Edição</th><th>Língua Portuguesa</th><th>Matemática</th><th>GRE</th></tr></thead><tbody>
          ${rows.map(r=>`<tr><td><strong>${r.year}</strong></td><td>${fmtSaebEntry(school.name,'portugues',r.year,r.portugues)}</td><td>${fmtSaebEntry(school.name,'matematica',r.year,r.matematica)}</td><td>${saebSelected(school.name,r.year)?'Considerada':'Fora da composição'}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="hint">Fonte: relatórios IDEB/SAEB enviados à 8ª GRE. O símbolo ≈ indica valor de 2023 validado em tabela pública baseada nos dados do Inep quando o rótulo estava sobreposto no gráfico. “—” indica edição sem valor validado.</p>
        <div class="modal-actions"><button type="button" data-close class="btn primary">Fechar</button></div>
      </div>`
    );
  }

  const AULAS_CALENDAR = {
    '2026/1':{start:'2026-02-19',end:'2026-07-11'},
    '2026/2':{start:'2026-07-30',end:'2026-12-22'}
  };
  let pendingAulasImport=null;

  function localDate(v){ const [y,m,d]=String(v).slice(0,10).split('-').map(Number); return new Date(y,m-1,d,12,0,0); }
  function countWeekdays(start,end){
    let a=localDate(start), b=localDate(end), n=0;
    for(let d=new Date(a); d<=b; d.setDate(d.getDate()+1)){ const w=d.getDay(); if(w!==0&&w!==6) n++; }
    return n;
  }
  function expectedAulas(row,refDate){
    const cfg=AULAS_CALENDAR[row.periodo]; const total=Number(row.carga_horaria_total||0); if(!cfg||!refDate) return 0;
    const ref=String(refDate).slice(0,10); if(ref<cfg.start) return 0; if(ref>=cfg.end) return Math.round(total);
    const all=countWeekdays(cfg.start,cfg.end), elapsed=countWeekdays(cfg.start,ref);
    return all ? Math.round(total*(elapsed/all)) : 0;
  }
  function currentAulasReport(){ return state.classReports.find(r=>r.id===state.activeClassReportId)||null; }

  function normalizeAulasText(v=''){
    return String(v||'').replace(/\uFFFE|\uFFFF|\u0000/g,' ').replace(/\s+/g,' ').trim();
  }

  function modalidadeFromTurma(turma=''){
    const t=normalizeAulasText(turma).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
    if(t.includes('EJA')) return 'EJA';
    if(/^EF/.test(t) || t.includes('FUND ') || t.includes('FUND-') || t.includes('FUNDAMENTAL')) return 'Ensino Fundamental';
    if(/^EM/.test(t) || t.includes(' SERIE') || t.includes('ENSINO MEDIO')) return 'Ensino Médio';
    return 'Outros';
  }

  function directLessonHours(row){
    const ac=Number(row.aulas_confirmadas||0), ch=Number(row.carga_horaria_confirmada||0);
    if(ac>0 && ch>0) return ch/ac;
    const aa=Number(row.aulas_aguardando_confirmacao||0), ah=Number(row.aguardando_confirmacao_h||0);
    if(aa>0 && ah>0) return ah/aa;
    return 0;
  }

  function median(values){
    const v=values.filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
    if(!v.length) return 0;
    const i=Math.floor(v.length/2);
    return v.length%2?v[i]:(v[i-1]+v[i])/2;
  }

  function lessonHoursForRow(row){
    const own=directLessonHours(row);
    if(own>0) return own;
    const turmaRates=state.classItems.filter(x=>String(x.escola_inep||'')===String(row.escola_inep||'') && String(x.id_turma||'')===String(row.id_turma||'')).map(directLessonHours);
    return median(turmaRates)||1;
  }

  function totalPlannedLessons(row){
    const h=Number(row.carga_horaria_total||0), d=lessonHoursForRow(row);
    return d>0?Math.round(h/d):Math.round(h);
  }

  function expectedAulas(row,refDate){
    const cfg=AULAS_CALENDAR[row.periodo], total=totalPlannedLessons(row);
    if(!cfg||!refDate) return 0;
    const ref=String(refDate).slice(0,10);
    if(ref<cfg.start) return 0;
    if(ref>=cfg.end) return total;
    const all=countWeekdays(cfg.start,cfg.end), elapsed=countWeekdays(cfg.start,ref);
    return all?Math.round(total*(elapsed/all)):0;
  }

  function aulasRowMetrics(row,refDate){
    const totalPlanned=totalPlannedLessons(row), expected=expectedAulas(row,refDate);
    const conf=Number(row.aulas_confirmadas||0), awaiting=Number(row.aulas_aguardando_confirmacao||0);
    const registered=conf+awaiting, missing=Math.max(expected-registered,0);
    const rate=expected?Math.min(100,(registered/expected)*100):(registered>0?100:0);
    return {totalPlanned,expected,conf,awaiting,registered,missing,rate};
  }

  function aulasStatus(rate){ return rate>=95?['Em dia','ok']:rate>=85?['Atenção','warn']:['Crítico','crit']; }

  function populateSelect(el,values,placeholder){
    if(!el) return;
    const cur=el.value;
    const values2=[...new Set(values.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'pt-BR'));
    el.innerHTML=`<option value="">${placeholder}</option>`+values2.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
    if(values2.some(v=>String(v)===String(cur))) el.value=cur;
  }

  function syncAulasFilterOptions(){
    const schoolEl=$('#aulasSchoolFilter'), modalityEl=$('#aulasModalityFilter');
    populateSelect(schoolEl,state.classItems.map(r=>r.escola_nome),'Todas as escolas');

    const school=schoolEl?.value||'';
    let scope=state.classItems.filter(r=>!school||r.escola_nome===school);

    populateSelect(modalityEl,scope.map(r=>modalidadeFromTurma(r.turma)),'Todas as modalidades');
    const modality=modalityEl?.value||'';
    if(modality) scope=scope.filter(r=>modalidadeFromTurma(r.turma)===modality);

    const period=$('#aulasPeriodFilter')?.value||'';
    if(period) scope=scope.filter(r=>r.periodo===period);

    populateSelect($('#aulasSubjectFilter'),scope.map(r=>r.disciplina),'Todas as disciplinas');
    populateSelect($('#aulasClassFilter'),scope.map(r=>r.turma),'Todas as turmas');
  }

  function filteredAulasRows(){
    const school=$('#aulasSchoolFilter')?.value||'', modality=$('#aulasModalityFilter')?.value||'';
    const subject=$('#aulasSubjectFilter')?.value||'', turma=$('#aulasClassFilter')?.value||'';
    const period=$('#aulasPeriodFilter')?.value||'', sort=$('#aulasSort')?.value||'registro_asc';
    const q=($('#aulasSearch')?.value||'').trim().toLocaleLowerCase('pt-BR'), ref=currentAulasReport()?.data_referencia;

    const rows=state.classItems.filter(r=>{
      if(school&&r.escola_nome!==school) return false;
      if(modality&&modalidadeFromTurma(r.turma)!==modality) return false;
      if(subject&&r.disciplina!==subject) return false;
      if(turma&&r.turma!==turma) return false;
      if(period&&r.periodo!==period) return false;
      if(q && ![r.escola_nome,r.municipio,r.turma,r.disciplina,modalidadeFromTurma(r.turma)].some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(q))) return false;
      return true;
    });

    return rows.sort((a,b)=>{
      const ma=aulasRowMetrics(a,ref), mb=aulasRowMetrics(b,ref);
      if(sort==='registro_desc') return mb.rate-ma.rate;
      if(sort==='faltas_desc') return mb.missing-ma.missing || ma.rate-mb.rate;
      if(sort==='aguardando_desc') return mb.awaiting-ma.awaiting || ma.rate-mb.rate;
      if(sort==='escola_asc') return String(a.escola_nome||'').localeCompare(String(b.escola_nome||''),'pt-BR') || String(a.turma||'').localeCompare(String(b.turma||''),'pt-BR');
      if(sort==='disciplina_asc') return String(a.disciplina||'').localeCompare(String(b.disciplina||''),'pt-BR') || String(a.escola_nome||'').localeCompare(String(b.escola_nome||''),'pt-BR');
      return ma.rate-mb.rate;
    });
  }

  function renderAulas(){
    const table=$('#aulasTable'); if(!table) return;
    const importBtn=$('#newAulasReportBtn'); if(importBtn) importBtn.classList.toggle('hidden',!canManageAulas());

    if(!state.aulasModuleReady){
      $('#aulasUpdateBanner').innerHTML='<strong>Módulo temporariamente indisponível.</strong><span>Procure a administração do Portal 8ª GRE.</span>';
      table.innerHTML=''; $('#aulasEmpty')?.classList.remove('hidden'); return;
    }

    const report=currentAulasReport();
    if(report) $('#aulasUpdateBanner').innerHTML=`<strong>Última atualização: ${esc(fmtDate(report.data_referencia))}</strong><span>Importado em ${esc(new Date(report.created_at).toLocaleString('pt-BR'))} • ${esc(report.arquivo_nome)} • ${Number(report.total_registros||0).toLocaleString('pt-BR')} registros</span>`;
    else $('#aulasUpdateBanner').innerHTML='<strong>Nenhum relatório importado.</strong><span>A Coordenação de Gestão e Inspeção pode importar o PDF “Comparativo de Previsão de Aulas com Aulas Ministradas”.</span>';

    syncAulasFilterOptions();
    const rows=filteredAulasRows(), ref=report?.data_referencia;
    const totals=rows.reduce((a,r)=>{
      const m=aulasRowMetrics(r,ref);
      a.total+=m.totalPlanned; a.expected+=m.expected; a.conf+=m.conf; a.awaiting+=m.awaiting; a.missing+=m.missing; a.registered+=m.registered;
      return a;
    },{total:0,expected:0,conf:0,awaiting:0,missing:0,registered:0});

    setText('#aulasKpiTotal',totals.total.toLocaleString('pt-BR'));
    setText('#aulasKpiExpected',totals.expected.toLocaleString('pt-BR'));
    setText('#aulasKpiConfirmed',totals.conf.toLocaleString('pt-BR'));
    setText('#aulasKpiAwaiting',totals.awaiting.toLocaleString('pt-BR'));
    setText('#aulasKpiMissing',totals.missing.toLocaleString('pt-BR'));
    setText('#aulasKpiRate',totals.expected?`${(totals.registered/totals.expected*100).toFixed(1).replace('.',',')}%`:'—');
    setText('#aulasResultCount',`${rows.length.toLocaleString('pt-BR')} registros`);
    $('#aulasEmpty')?.classList.toggle('hidden',rows.length>0);

    table.innerHTML=rows.slice(0,3000).map(r=>{
      const m=aulasRowMetrics(r,ref), [lab,cls]=aulasStatus(m.rate);
      return `<tr>
        <td class="school-cell"><strong>${esc(r.escola_nome||'—')}</strong><small class="muted">${esc(r.municipio||'')}</small></td>
        <td><span class="modality-pill">${esc(modalidadeFromTurma(r.turma))}</span></td>
        <td>${esc(r.turma||'—')}</td>
        <td class="subject-cell">${esc(r.disciplina||'—')}</td>
        <td>${m.totalPlanned}</td><td><strong>${m.expected}</strong></td><td>${m.conf}</td><td>${m.awaiting}</td><td>${m.missing}</td>
        <td><strong>${m.rate.toFixed(1).replace('.',',')}%</strong></td><td><span class="aulas-status ${cls}">${lab}</span></td>
      </tr>`;
    }).join('');

    renderAulasRanking(rows,ref); renderAulasHistory();
  }

  function renderAulasRanking(rows,ref){
    const el=$('#aulasRanking'); if(!el) return;
    const map={};
    rows.forEach(r=>{
      const k=r.escola_nome||'Escola', m=aulasRowMetrics(r,ref);
      if(!map[k])map[k]={e:k,expected:0,registered:0};
      map[k].expected+=m.expected; map[k].registered+=m.registered;
    });
    const dir=$('#aulasRankingOrder')?.value||'asc';
    const list=Object.values(map).map(x=>({...x,rate:x.expected?x.registered/x.expected*100:0})).sort((a,b)=>dir==='desc'?b.rate-a.rate:a.rate-b.rate).slice(0,12);
    el.innerHTML=list.length?list.map(x=>`<div class="ranking-row"><strong>${esc(x.e)}</strong><div class="ranking-bar"><i style="width:${Math.max(2,Math.min(100,x.rate))}%"></i></div><span>${x.rate.toFixed(1).replace('.',',')}%</span></div>`).join(''):'<div class="empty-block">Sem dados para classificar.</div>';
  }

  function renderAulasHistory(){
    const el=$('#aulasHistory'); if(!el) return;
    el.innerHTML=state.classReports.length?state.classReports.slice(0,8).map(r=>`<div class="history-row ${r.id===state.activeClassReportId?'active':''}"><div><strong>Dados até ${esc(fmtDate(r.data_referencia))}</strong><small>${esc(r.arquivo_nome)} • ${Number(r.total_registros||0).toLocaleString('pt-BR')} registros</small></div><div class="history-actions"><button class="btn secondary small" type="button" data-view-aulas-report="${esc(r.id)}">Ver</button><button class="pdf-link" type="button" data-open-aulas-pdf="${esc(r.id)}">PDF</button></div></div>`).join(''):'<div class="empty-block">Nenhuma atualização registrada.</div>';
  }

  function openAulasImportForm(){
    if(!canManageAulas()){ toast('Somente Gerência/Coordenação podem importar o relatório.'); return; }
    openModal('Importar relatório do iSEDUC','Gestão e Inspeção • Acompanhamento de Aulas',`<form id="aulasImportForm" class="form-grid" onsubmit="return false;"><label class="full">PDF — Comparativo de Previsão de Aulas com Aulas Ministradas<input id="aulasPdfFile" type="file" accept="application/pdf,.pdf" required></label><label>Data de referência dos dados<input id="aulasReferenceDate" type="date" value="${new Date().toISOString().slice(0,10)}" required></label><label>Observação<input id="aulasObservation" placeholder="Ex.: Relatório semanal de Gestão e Inspeção"></label><div class="full"><div class="calendar-pill">Calendário: 19/02–11/07 • retorno 30/07 • término 22/12</div></div><div id="aulasParseStatus" class="full hint">O leitor percorre todas as páginas e confere quantos registros foram detectados e reconhecidos. A importação é bloqueada se houver perda relevante de linhas.</div><div class="modal-actions full"><button type="button" data-close class="btn secondary">Cancelar</button><button id="analyzeAulasPdfBtn" type="button" class="btn aulas-btn">Analisar PDF completo</button></div></form>`);
  }

  function groupPdfLines(items){
    const groups=[];
    const sorted=[...items].filter(i=>normalizeAulasText(i.str)).sort((a,b)=>b.transform[5]-a.transform[5] || a.transform[4]-b.transform[4]);
    for(const item of sorted){
      const y=item.transform[5];
      let g=groups.find(x=>Math.abs(x.y-y)<3.2);
      if(!g){g={y,items:[]};groups.push(g)}
      g.items.push(item);
    }
    return groups.sort((a,b)=>b.y-a.y).map(g=>({y:g.y,items:g.items.sort((a,b)=>a.transform[4]-b.transform[4])}));
  }

  function numericCellValue(parts){
    const m=normalizeAulasText((parts||[]).join(' ')).match(/-?\d+(?:[.,]\d+)?/);
    if(!m)return null;
    const n=Number(m[0].replace(',','.'));
    return Number.isFinite(n)?n:null;
  }

  function cleanPdfCell(parts){ return normalizeAulasText((parts||[]).join(' ')).replace(/\b\d{6}\b/g,' ').replace(/\s+/g,' ').trim(); }
  function appendPdfCols(target,source){ for(let i=0;i<8;i++) if(source[i]?.length) target[i].push(...source[i]); }

  async function parseAulasPdf(file,onProgress){
    if(!window.pdfjsLib) throw new Error('Leitor de PDF não carregado. Atualize a página e tente novamente.');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const pdf=await window.pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
    const rows=[], warnings=[], schools=new Set();
    let periodo='',municipio='',escolaInep='',escolaNome='',detectedRecords=0;

    for(let p=1;p<=pdf.numPages;p++){
      const page=await pdf.getPage(p), vp=page.getViewport({scale:1}), tc=await page.getTextContent(), lines=groupPdfLines(tc.items), w=vp.width;
      detectedRecords += tc.items.reduce((n,it)=>n+((normalizeAulasText(it.str).match(/\b\d{6}\b/g)||[]).length),0);

      let pending=Array.from({length:8},()=>[]), pendingLines=0;
      const reset=()=>{pending=Array.from({length:8},()=>[]);pendingLines=0};

      const finish=()=>{
        const all=normalizeAulasText(pending.flat().join(' '));
        const id=(normalizeAulasText(pending[0].join(' ')).match(/\b\d{6}\b/)||all.match(/\b\d{6}\b/))?.[0]||'';
        const turma=cleanPdfCell(pending[1]), disc=cleanPdfCell(pending[2]);
        const nums=[3,4,5,6,7].map(i=>numericCellValue(pending[i]));
        if(!id||!turma||!disc||nums.some(v=>v===null)) return false;
        if(!periodo||!escolaNome){warnings.push(`Página ${p}: registro ${id} sem contexto de escola/período.`);reset();return true}
        rows.push({periodo,municipio,escola_inep:escolaInep,escola_nome:escolaNome,id_turma:id,turma,disciplina:disc,carga_horaria_total:nums[0],carga_horaria_confirmada:nums[1],aulas_confirmadas:Math.round(nums[2]),aguardando_confirmacao_h:nums[3],aulas_aguardando_confirmacao:Math.round(nums[4])});
        reset(); return true;
      };

      for(const line of lines){
        const full=normalizeAulasText(line.items.map(i=>normalizeAulasText(i.str)).filter(Boolean).join(' '));
        if(!full)continue;
        let m=full.match(/ANO LETIVO:\s*(\d{4}\/\d)/i); if(m){periodo=m[1];reset();continue}
        m=full.match(/MUNICIPIO:\s*(.+)$/i); if(m){municipio=normalizeAulasText(m[1]);reset();continue}
        m=full.match(/ESCOLA:\s*(\d{8})\s*-\s*(.+)$/i); if(m){escolaInep=m[1];escolaNome=normalizeAulasText(m[2]);schools.add(escolaInep);reset();continue}
        if(/COMPARATIVO DE PREVISÃO|SECRETARIA ESTADUAL|SUPERINTENDÊNCIA|GOVERNO DO ESTADO|DISCIPLINA|CARGA\s+HORÁRIA|IDTURMA|AULAS\s+CONFIRMADAS|AGUARDANDO\s+CONFIRMAÇÃO|DESENVOLVIDO PELA|PÁGINA\s+\d+\s+A\s+\d+|^\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}/i.test(full))continue;

        const cols=[[],[],[],[],[],[],[],[]];
        for(const it of line.items){
          const s=normalizeAulasText(it.str); if(!s)continue;
          const x=(it.transform[4]+(it.width||0)/2)/w;
          const c=x<.105?0:x<.315?1:x<.585?2:x<.68?3:x<.785?4:x<.875?5:x<.955?6:7;
          cols[c].push(s);
        }
        if(!cols.some(x=>x.length))continue;

        appendPdfCols(pending,cols); pendingLines++;
        if(finish())continue;

        const ids=(normalizeAulasText(pending.flat().join(' ')).match(/\b\d{6}\b/g)||[]);
        if(ids.length>1||pendingLines>8){
          warnings.push(`Página ${p}: bloco multilinha não reconhecido integralmente (${ids[0]||'sem ID'}).`);
          reset();
        }
      }

      if(pending.flat().some(Boolean)){
        const ids=(normalizeAulasText(pending.flat().join(' ')).match(/\b\d{6}\b/g)||[]);
        if(ids.length)warnings.push(`Página ${p}: registro ${ids[0]} ficou incompleto ao final da página.`);
      }

      onProgress?.(p,pdf.numPages,rows.length,detectedRecords);
    }

    const recognitionRate=detectedRecords?rows.length/detectedRecords*100:0;
    return {rows,pages:pdf.numPages,schools:schools.size,warnings,detectedRecords,recognitionRate};
  }

  async function analyzeAulasPdf(){
    const file=$('#aulasPdfFile')?.files?.[0], ref=$('#aulasReferenceDate')?.value, obs=$('#aulasObservation')?.value||''; if(!file){toast('Selecione o PDF.');return} if(!ref){toast('Informe a data de referência.');return}
    const btn=$('#analyzeAulasPdfBtn'), status=$('#aulasParseStatus'); if(btn){btn.disabled=true;btn.textContent='Lendo PDF...'};
    try{
      const parsed=await parseAulasPdf(file,(p,total,recognized,detected)=>{ if(status)status.innerHTML=`Lendo página <strong>${p}</strong> de <strong>${total}</strong> • reconhecidos: <strong>${recognized.toLocaleString('pt-BR')}</strong> • IDs detectados: <strong>${detected.toLocaleString('pt-BR')}</strong>`; });
      if(parsed.rows.length<1) throw new Error('Nenhuma linha do relatório foi reconhecida. Confirme se este é o PDF “Comparativo de Previsão de Aulas com Aulas Ministradas”.');
      const schoolMap=new Map(state.schools.map(s=>[String(s.inep||'').replace(/\D/g,''),s.id])); parsed.rows=parsed.rows.map(r=>({...r,escola_id:schoolMap.get(String(r.escola_inep||'').replace(/\D/g,''))||null}));
      pendingAulasImport={file,meta:{data_referencia:ref,total_paginas:parsed.pages,total_escolas:parsed.schools,observacao:obs},rows:parsed.rows,warnings:parsed.warnings,detectedRecords:parsed.detectedRecords,recognitionRate:parsed.recognitionRate};
      showAulasImportPreview();
    }catch(err){console.error(err);toast(err.message||'Erro ao analisar PDF.'); if(status)status.textContent=err.message||'Erro ao analisar PDF.';}
    finally{if(btn){btn.disabled=false;btn.textContent='Analisar PDF'}}
  }
  function showAulasImportPreview(){
    const p=pendingAulasImport;if(!p)return;
    const sample=p.rows.slice(0,12), detected=Number(p.detectedRecords||0), recognized=p.rows.length, rate=Number(p.recognitionRate||0);
    const canSave=detected>0 && rate>=99.5;
    openModal('Prévia da importação','Gestão e Inspeção • iSEDUC',`
      <div class="import-preview-stats import-preview-stats-5">
        <div><small>Páginas lidas</small><strong>${p.meta.total_paginas}</strong></div>
        <div><small>Registros detectados</small><strong>${detected.toLocaleString('pt-BR')}</strong></div>
        <div><small>Reconhecidos</small><strong>${recognized.toLocaleString('pt-BR')}</strong></div>
        <div><small>Leitura</small><strong>${rate.toFixed(1).replace('.',',')}%</strong></div>
        <div><small>Escolas</small><strong>${p.meta.total_escolas}</strong></div>
      </div>
      ${canSave?`<div class="import-success"><strong>Leitura validada.</strong> O relatório pode ser salvo.</div>`:`<div class="import-warnings critical-import"><strong>Importação bloqueada:</strong> o PDF possui ${detected.toLocaleString('pt-BR')} registros detectados e ${recognized.toLocaleString('pt-BR')} reconhecidos (${rate.toFixed(1).replace('.',',')}%). Nenhum dado será salvo para evitar painel incompleto.</div>`}
      <div class="import-preview-table"><table><thead><tr><th>Escola</th><th>Modalidade</th><th>Período</th><th>Turma</th><th>Disciplina</th><th>CH total</th><th>Confirmadas</th><th>Aguardando</th></tr></thead><tbody>${sample.map(r=>`<tr><td>${esc(r.escola_nome)}</td><td>${esc(modalidadeFromTurma(r.turma))}</td><td>${esc(r.periodo)}</td><td>${esc(r.turma)}</td><td>${esc(r.disciplina)}</td><td>${r.carga_horaria_total}</td><td>${r.aulas_confirmadas}</td><td>${r.aulas_aguardando_confirmacao}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">Arquivo: ${esc(p.file.name)}. O PDF original ficará disponível no histórico do Portal.</p>
      <div class="modal-actions"><button type="button" data-close class="btn secondary">Cancelar</button><button type="button" id="confirmAulasImportBtn" class="btn aulas-btn" ${canSave?'':'disabled'}>Confirmar e salvar</button></div>
    `);
  }
  async function confirmAulasImport(){
    if(!pendingAulasImport)return; const btn=$('#confirmAulasImportBtn'); if(btn){btn.disabled=true;btn.textContent='Salvando...'}
    try{ const rep=await store.saveClassImport(pendingAulasImport.file,pendingAulasImport.meta,pendingAulasImport.rows); state.activeClassReportId=rep.id; pendingAulasImport=null; closeModal(); await loadData(); navigate('aulas'); toast('Relatório importado e salvo no histórico.'); }
    catch(err){console.error(err);toast(err.message||'Erro ao salvar relatório.'); if(btn){btn.disabled=false;btn.textContent='Confirmar e salvar'}}
  }
  function renderSchools(){
    const table=$('#schoolTable'), empty=$('#schoolsEmpty'); if(!table||!empty) return;
    const q = ($('#schoolSearch')?.value || '').toLowerCase();
    const rows = state.schools.filter(s => !q || [s.nome,s.municipio,s.inep,s.gestor].some(v=>String(v||'').toLowerCase().includes(q)));
    empty.classList.toggle('hidden', rows.length>0);
    table.innerHTML = rows.map(s=>`<tr><td><strong>${esc(s.nome)}</strong></td><td>${esc(s.inep||'—')}</td><td>${esc(s.municipio||'—')}</td><td>${esc(s.gestor||'—')}</td><td>${esc(s.telefone||s.email||'—')}</td><td><span class="status realizado">${s.ativo===false?'Inativa':'Ativa'}</span></td></tr>`).join('');
  }

  function transportVehicleClass(vehicle){ return vehicle==='S10'?'s10':vehicle==='Logan'?'logan':'polo'; }
  function statusClass(status='Solicitado'){ return String(status).toLowerCase().replaceAll(' ','').replaceAll('í','i').replaceAll('á','a'); }
  function renderTransportCalendar(){
    const grid=$('#transportCalendar'), label=$('#transportMonthLabel'); if(!grid||!label) return;
    const y=transportCalendarDate.getFullYear(), m=transportCalendarDate.getMonth();
    label.textContent=`${transportMonthNames[m]} de ${y}`;
    const first=new Date(y,m,1).getDay(), days=new Date(y,m+1,0).getDate(), prevDays=new Date(y,m,0).getDate();
    const today=new Date(), todayKey=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
    const cells=[];
    for(let i=first-1;i>=0;i--) cells.push(`<div class="calendar-day muted"><span class="calendar-day-num">${prevDays-i}</span></div>`);
    for(let d=1;d<=days;d++){
      const key=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const events=state.transport.filter(x=>String(x.data).slice(0,10)===key && x.status!=='Cancelado').sort((a,b)=>String(a.hora_saida||'').localeCompare(String(b.hora_saida||'')));
      const sharingIds=new Set(findSharingCandidatesForDate(key).flatMap(g=>g.items.map(i=>i.id)));
      const shown=events.slice(0,3).map(x=>`<div class="calendar-event ${transportVehicleClass(x.veiculo)} ${sharingIds.has(x.id)?'sharing':''}" title="${esc(x.veiculo)} • ${esc(x.destino||x.escola_nome||'')}">${sharingIds.has(x.id)?'⚠ ':''}${esc(x.veiculo)} • ${esc(x.destino||x.escola_nome||'Destino')}</div>`).join('');
      const more=events.length>3?`<div class="calendar-more">+${events.length-3} agendamento(s)</div>`:'';
      cells.push(`<button type="button" class="calendar-day ${key===todayKey?'today':''}" data-calendar-date="${key}"><span class="calendar-day-num">${d}</span><div class="calendar-events">${shown}${more}</div></button>`);
    }
    const total=first+days, remain=(7-(total%7))%7;
    for(let d=1;d<=remain;d++) cells.push(`<div class="calendar-day muted"><span class="calendar-day-num">${d}</span></div>`);
    grid.innerHTML=cells.join('');
  }

  function transportActionButtons(item){
    if(!canManageTransport()) return '';
    const out=[
      `<button class="btn secondary small" type="button" data-edit-transport="${esc(item.id)}">Editar</button>`,
      `<button class="btn danger-outline small" type="button" data-delete-transport="${esc(item.id)}">Excluir</button>`
    ];
    if(item.status==='Solicitado') out.push(`<button class="btn transport small" type="button" data-set-transport-status="${esc(item.id)}" data-status="Confirmado">Confirmar</button>`);
    if(item.status==='Confirmado') out.push(`<button class="btn primary small" type="button" data-set-transport-status="${esc(item.id)}" data-status="Realizado">Marcar realizado</button>`);
    if(!['Cancelado','Realizado'].includes(item.status)) out.push(`<button class="btn danger-outline small" type="button" data-set-transport-status="${esc(item.id)}" data-status="Cancelado">Cancelar</button>`);
    return `<div class="booking-actions">${out.join('')}</div>`;
  }

  function transportDetailsHtml(item){
    return `<article class="day-booking"><div class="day-booking-head"><div><p class="eyebrow">${esc(item.status||'Solicitado')}</p><h3>${esc(item.finalidade||'Deslocamento')}</h3></div><span class="vehicle-chip ${transportVehicleClass(item.veiculo)}">${esc(item.veiculo||'—')}</span></div><div class="booking-detail-grid"><div class="booking-detail"><small>Escola / destino</small><strong>${esc(item.escola_nome||item.destino||'—')}</strong></div><div class="booking-detail"><small>Município / destino</small><strong>${esc(item.destino||'—')}</strong></div><div class="booking-detail"><small>Responsável</small><strong>${esc(item.responsavel||'—')}</strong></div><div class="booking-detail"><small>Quem irá</small><strong>${esc(item.participantes||'—')}</strong></div><div class="booking-detail"><small>Saída da 8ª GRE</small><strong>${esc(item.hora_saida||'—')}</strong></div><div class="booking-detail"><small>Previsão de retorno</small><strong>${esc(item.previsao_retorno||'—')}</strong></div></div><div class="booking-purpose"><strong>Finalidade:</strong> ${esc(item.finalidade||'—')}</div>${transportActionButtons(item)}</article>`;
  }

  function normTransportText(v=''){
    return String(v||'').trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  }

  function sameSchoolOrCity(a,b){
    const sameSchool = a.escola_id && b.escola_id && a.escola_id===b.escola_id;
    const cityA=normTransportText(a.destino), cityB=normTransportText(b.destino);
    const sameCity = cityA && cityB && cityA===cityB;
    return sameSchool || sameCity;
  }

  function findSharingCandidates(item, ignoreId=null){
    const date=String(item.data||'').slice(0,10);
    if(!date) return [];
    return state.transport
      .filter(x=>x.id!==ignoreId && x.status!=='Cancelado' && String(x.data||'').slice(0,10)===date && sameSchoolOrCity(item,x))
      .sort((a,b)=>String(a.hora_saida||'').localeCompare(String(b.hora_saida||'')));
  }

  function findSharingCandidatesForDate(key){
    const day=state.transport.filter(x=>x.status!=='Cancelado' && String(x.data||'').slice(0,10)===key);
    const groups=[];
    const seen=new Set();
    for(const item of day){
      if(seen.has(item.id)) continue;
      const related=day.filter(x=>x.id!==item.id && sameSchoolOrCity(item,x));
      if(related.length){
        const items=[item,...related].filter((x,i,arr)=>arr.findIndex(y=>y.id===x.id)===i);
        items.forEach(x=>seen.add(x.id));
        groups.push({items});
      }
    }
    return groups;
  }

  function sharingAlertHtml(item, ignoreId=null){
    const matches=findSharingCandidates(item,ignoreId);
    if(!matches.length) return '';
    return `<div class="transport-sharing-alert"><strong>⚠ Possibilidade de compartilhar o transporte</strong><p>Já existe ${matches.length===1?'uma viagem':'viagens'} para a mesma escola ou município nesta data. Verifique se as equipes podem utilizar o mesmo veículo e/ou horário.</p><div class="sharing-list">${matches.map(x=>`<div><strong>${esc(x.hora_saida||'—')} • ${esc(x.veiculo||'—')}</strong><span>${esc(x.escola_nome||x.destino||'Destino')} • retorno ${esc(x.previsao_retorno||'—')}</span></div>`).join('')}</div></div>`;
  }

  function openTransportDay(key){
    const list=state.transport.filter(x=>String(x.data).slice(0,10)===key).sort((a,b)=>String(a.hora_saida||'').localeCompare(String(b.hora_saida||'')));
    const [y,m,d]=key.split('-').map(Number);
    const title=`${String(d).padStart(2,'0')} de ${transportMonthNames[m-1]} de ${y}`;
    const addButton=canManageTransport()?`<div class="day-add-transport"><button type="button" class="btn transport" data-new-transport-date="${key}">+ Novo agendamento nesta data</button></div>`:'';
    const groups=findSharingCandidatesForDate(key);
    const alert=groups.length?`<div class="transport-sharing-alert day-alert"><strong>⚠ Atenção: há deslocamentos para a mesma escola ou município</strong><p>Conversem com as equipes para verificar a possibilidade de compartilharem veículo e/ou horário.</p></div>`:'';
    if(!list.length){
      openModal(title,'Agenda do dia',`<div class="calendar-empty-day">Nenhum transporte agendado para esta data.${addButton}</div>`);
      return;
    }
    openModal(title,'Agenda do dia',`${alert}<div class="day-bookings">${list.map(transportDetailsHtml).join('')}</div>${addButton}`);
  }

  function timeToMinutes(v){ if(!v) return null; const [h,m]=String(v).slice(0,5).split(':').map(Number); return h*60+m; }
  function hasTransportConflict(item, ignoreId=null){
    const start=timeToMinutes(item.hora_saida), end=timeToMinutes(item.previsao_retorno); if(start===null||end===null) return false;
    return state.transport.some(x=>x.id!==ignoreId && String(x.data).slice(0,10)===item.data && x.veiculo===item.veiculo && x.status!=='Cancelado' && (()=>{ const a=timeToMinutes(x.hora_saida), b=timeToMinutes(x.previsao_retorno); return a!==null&&b!==null&&start<b&&end>a; })());
  }

  function renderTransport(){
    const table=$('#transportTable'), empty=$('#transportEmpty'); if(!table||!empty) return;
    const q = ($('#transportSearch')?.value || '').toLowerCase(); const st = $('#transportStatusFilter')?.value || '';
    const rows = [...state.transport].filter(x=>(!st||x.status===st)&&(!q||[x.destino,x.escola_nome,x.responsavel,x.finalidade,x.veiculo].some(v=>String(v||'').toLowerCase().includes(q)))).sort((a,b)=>`${b.data||''}${b.hora_saida||''}`.localeCompare(`${a.data||''}${a.hora_saida||''}`));
    empty.classList.toggle('hidden', rows.length>0);
    table.innerHTML = rows.map(x=>`<tr><td>${esc(fmtDate(x.data))}</td><td><strong>${esc(x.veiculo||'—')}</strong></td><td>${esc(x.destino||x.escola_nome||'—')}</td><td>${esc(x.responsavel||'—')}</td><td>${esc(x.hora_saida||'—')} ${x.previsao_retorno?`→ ${esc(x.previsao_retorno)}`:''}</td><td><span class="status ${statusClass(x.status)}">${esc(x.status||'Solicitado')}</span></td><td><button class="action-btn" data-view-transport="${esc(x.id)}" title="Ver detalhes">•••</button></td></tr>`).join('');
    ['S10','Logan','Polo'].forEach(v=>{ const id = v==='S10'?'countS10':v==='Logan'?'countLogan':'countPolo'; setText('#'+id, state.transport.filter(x=>x.veiculo===v && x.status!=='Cancelado').length); });
    renderTransportCalendar();
  }

  function renderVisits(){
    const listEl=$('#visitsList'), empty=$('#visitsEmpty'); if(!listEl||!empty) return;
    const q = ($('#visitSearch')?.value||'').toLowerCase();
    const rows = state.visits.filter(x=>!q||[x.escola_nome,schoolName(x.escola_id),x.tecnico,x.municipio,x.objetivo,x.encaminhamentos].some(v=>String(v||'').toLowerCase().includes(q)));
    empty.classList.toggle('hidden',rows.length>0);
    listEl.innerHTML = rows.map(x=>`<article class="visit-card"><div class="visit-date"><small>Data</small><strong>${esc(fmtDate(x.data))}</strong><span>${esc(x.horario||'')}</span></div><div><h4>${esc(x.escola_nome||schoolName(x.escola_id))}</h4><p><strong>Técnico:</strong> ${esc(x.tecnico||'—')}</p><p><strong>Objetivo:</strong> ${esc(x.objetivo||'—')}</p>${x.encaminhamentos?`<p><strong>Encaminhamentos:</strong> ${esc(x.encaminhamentos)}</p>`:''}</div><span class="pill">${esc(x.status||'Registrada')}</span></article>`).join('');
  }

  function renderManagement(){
    const cards=$('#managementCards'), empty=$('#managementEmpty'); if(!cards||!empty) return;
    const rows = state.management;
    empty.classList.toggle('hidden', rows.length>0);
    cards.innerHTML = rows.map(x=>`<article class="management-card"><div class="management-meta"><div><p class="eyebrow">${esc(x.periodo||'Acompanhamento')}</p><h3>${esc(x.escola_nome||schoolName(x.escola_id))}</h3></div><span class="status ${['Concluída','Concluido','Concluído'].includes(x.status)?'realizado':'solicitado'}">${esc(x.status||'Em acompanhamento')}</span></div><div class="metrics"><div class="metric"><small>Aulas dadas</small><strong>${esc(x.aulas_dadas||'0')} / ${esc(x.aulas_previstas||'0')}</strong></div><div class="metric"><small>Frequência</small><strong>${esc(x.frequencia||'0')}%</strong></div><div class="metric"><small>Média de notas</small><strong>${esc(x.media_notas||'0')}</strong></div></div><div class="intervention"><strong>Intervenção:</strong> ${esc(x.intervencao||'Não informada')}<br><span class="muted">Responsável: ${esc(x.responsavel||'—')}</span></div></article>`).join('');
  }

  function renderUsers(){
    const table=$('#usersTable'), empty=$('#usersEmpty'); if(!table||!empty) return;
    if(!isExecutive()) { table.innerHTML=''; empty.classList.remove('hidden'); return; }
    const q=($('#userSearch')?.value||'').toLowerCase();
    const rows=state.profiles.filter(p=>!q||[p.nome,p.email,roleLabels[p.role],sectorName(p.setor_id),schoolName(p.escola_id)].some(v=>String(v||'').toLowerCase().includes(q)));
    empty.classList.toggle('hidden',rows.length>0);
    table.innerHTML=rows.map(p=>`<tr><td><strong>${esc(p.nome||'Sem nome')}</strong><br><small class="muted">${esc(p.email||'')}</small></td><td>${esc(roleLabels[p.role]||p.role)}</td><td>${esc(sectorName(p.setor_id))}</td><td>${esc(p.escola_id?schoolName(p.escola_id):'—')}</td><td><span class="status ${p.ativo===false?'cancelado':'realizado'}">${p.ativo===false?'Inativo':'Ativo'}</span></td><td><button class="action-btn" data-edit-profile="${esc(p.id)}" title="Editar permissões">Editar</button></td></tr>`).join('');
  }

  function openModal(title, eyebrow, html){ setText('#modalTitle',title); setText('#modalEyebrow',eyebrow); const body=$('#modalBody'); if(body) body.innerHTML=html; $('#modal')?.showModal(); }
  function closeModal(){ const modal=$('#modal'); if(modal?.open) modal.close(); }

  function openSchoolForm(){
    if(!isManager()){ toast('Seu perfil não possui permissão para cadastrar escolas.'); return; }
    openModal('Nova escola','Cadastro central',`<form id="schoolForm" class="form-grid"><label class="full">Nome da escola<input name="nome" required></label><label>Código INEP<input name="inep"></label><label>Município<input name="municipio" required></label><label>Gestor(a)<input name="gestor"></label><label>Telefone<input name="telefone"></label><label class="full">E-mail<input name="email" type="email"></label><div class="modal-actions full"><button type="button" data-close class="btn secondary">Cancelar</button><button class="btn schools">Salvar escola</button></div></form>`);
  }

  function openTransportForm(item=null){
    if(!canManageTransport()){ toast('O agendamento de transporte é exclusivo da Gerência. Seu perfil possui somente visualização.'); return; }
    const editing=!!item;
    const statusSelect = editing ? `<label>Status<select name="status"><option ${item.status==='Solicitado'?'selected':''}>Solicitado</option><option ${item.status==='Confirmado'?'selected':''}>Confirmado</option><option ${item.status==='Realizado'?'selected':''}>Realizado</option><option ${item.status==='Cancelado'?'selected':''}>Cancelado</option></select></label>` : `<input type="hidden" name="status" value="Confirmado">`;
    openModal(editing?'Editar agendamento':'Novo agendamento','Gerência • Transporte',`<form id="transportForm" class="form-grid" onsubmit="return false;"><input type="hidden" name="id" value="${esc(item?.id||'')}"><label>Data<input name="data" type="date" value="${esc(String(item?.data||'').slice(0,10))}" required></label><label>Veículo<select name="veiculo" required><option ${item?.veiculo==='S10'?'selected':''}>S10</option><option ${item?.veiculo==='Logan'?'selected':''}>Logan</option><option ${item?.veiculo==='Polo'?'selected':''}>Polo</option></select></label><label class="full">Escola vinculada (opcional)<select name="escola_id">${schoolOptions(item?.escola_id||'')}</select></label><label>Município / destino<input name="destino" value="${esc(item?.destino||'')}" required></label><label>Responsável<input name="responsavel" value="${esc(item?.responsavel||state.user?.name||'')}" required></label><label>Horário de saída<input name="hora_saida" type="time" value="${esc(String(item?.hora_saida||'').slice(0,5))}" required></label><label>Previsão de retorno<input name="previsao_retorno" type="time" value="${esc(String(item?.previsao_retorno||'').slice(0,5))}" required></label><label class="full">Participantes<input name="participantes" value="${esc(item?.participantes||'')}" placeholder="Nomes separados por vírgula"></label><label class="full">Finalidade<textarea name="finalidade" required>${esc(item?.finalidade||'')}</textarea></label>${statusSelect}<div id="transportSharingAlert" class="full"></div><div class="modal-actions full"><button type="button" data-close class="btn secondary">Cancelar</button><button type="button" class="btn transport" data-save-transport>${editing?'Salvar alterações':'Salvar agendamento'}</button></div></form>`);
    setTimeout(()=>refreshTransportSharingAlert(),0);
  }

  function refreshTransportSharingAlert(){
    const form=$('#transportForm'); if(!form) return;
    const d=formData(form);
    const school=state.schools.find(s=>s.id===d.escola_id);
    const item={...d,escola_id:d.escola_id||null,escola_nome:school?.nome||null};
    const target=$('#transportSharingAlert');
    if(target) target.innerHTML=sharingAlertHtml(item,d.id||null);
  }

  function openTransportItem(item){
    openModal(`Agendamento • ${fmtDate(item.data)}`,'Transporte',`<div class="day-bookings">${transportDetailsHtml(item)}</div>`);
  }

  function openVisitForm(){
    if(!canWriteOperational()){ toast('Seu perfil possui acesso somente para visualização.'); return; }
    openModal('Nova visita técnica','Ensino e Aprendizagem',`<form id="visitForm" class="form-grid"><label>Data<input name="data" type="date" required></label><label>Horário<input name="horario" type="time"></label><label class="full">Escola<select name="escola_id" required>${schoolOptions()}</select></label><label>Técnico responsável<input name="tecnico" value="${esc(state.user?.name||'')}" required></label><label>Município<input name="municipio"></label><label class="full">Objetivo da visita<textarea name="objetivo" required></textarea></label><label class="full">Observações<textarea name="observacoes"></textarea></label><label class="full">Encaminhamentos<textarea name="encaminhamentos"></textarea></label><input type="hidden" name="status" value="Registrada"><div class="modal-actions full"><button type="button" data-close class="btn secondary">Cancelar</button><button class="btn visits">Salvar visita</button></div></form>`);
  }

  function openManagementForm(){
    if(!canWriteOperational()){ toast('Seu perfil possui acesso somente para visualização.'); return; }
    openModal('Novo acompanhamento','Gestão e Inspeção',`<form id="managementForm" class="form-grid"><label class="full">Escola<select name="escola_id" required>${schoolOptions()}</select></label><label>Período<input name="periodo" placeholder="Ex.: Agosto/2026" required></label><label>Status<select name="status"><option>Em acompanhamento</option><option>Intervenção necessária</option><option>Concluída</option></select></label><label>Aulas previstas<input name="aulas_previstas" type="number" min="0" value="0"></label><label>Aulas dadas<input name="aulas_dadas" type="number" min="0" value="0"></label><label>Frequência (%)<input name="frequencia" type="number" min="0" max="100" step="0.01" value="0"></label><label>Média de notas<input name="media_notas" type="number" min="0" step="0.01" value="0"></label><label class="full">Intervenção / encaminhamento<textarea name="intervencao"></textarea></label><label class="full">Responsável<input name="responsavel" value="${esc(state.user?.name||'')}"></label><div class="modal-actions full"><button type="button" data-close class="btn secondary">Cancelar</button><button class="btn management">Salvar acompanhamento</button></div></form>`);
  }

  function openProfileForm(profile){
    if(!isExecutive()) return;
    const self=profile.id===state.user?.id;
    openModal('Editar usuário','Usuários e permissões',`<form id="profileForm" class="form-grid" onsubmit="return false;"><input type="hidden" name="id" value="${esc(profile.id)}"><label class="full">Nome<input name="nome" value="${esc(profile.nome||'')}" required></label><label class="full">E-mail<input value="${esc(profile.email||'')}" disabled></label><label>Perfil${self?`<input type="hidden" name="role" value="${esc(profile.role)}">`:''}<select name="role" ${self?'disabled':''}><option value="admin" ${profile.role==='admin'?'selected':''}>Administrador</option><option value="gerencia" ${profile.role==='gerencia'?'selected':''}>Gerência Regional</option><option value="coordenacao" ${profile.role==='coordenacao'?'selected':''}>Coordenação</option><option value="tecnico" ${profile.role==='tecnico'?'selected':''}>Técnico da GRE</option><option value="visualizacao" ${profile.role==='visualizacao'?'selected':''}>Visualização</option><option value="escola" ${profile.role==='escola'?'selected':''}>Escola</option></select></label><label>Setor<select name="setor_id">${sectorOptions(profile.setor_id||'')}</select></label><label class="full">Escola vinculada<select name="escola_id">${schoolOptions(profile.escola_id||'')}</select></label><label class="toggle-field full"><input type="checkbox" name="ativo" value="true" ${profile.ativo!==false?'checked':''}> <span>Usuário ativo</span></label>${self?'<p class="hint full">Para evitar bloquear seu próprio acesso por engano, o sistema não permite desativar a conta atualmente conectada.</p>':''}<div class="modal-actions full"><button type="button" data-close class="btn secondary">Cancelar</button><button type="button" class="btn primary" data-save-profile>Salvar</button></div></form>`);
  }

  async function updateTransportStatus(id,status){
    const item=state.transport.find(x=>x.id===id); if(!item) return;
    if(!canChangeTransportStatus(item)){ toast('Somente a Gerência pode alterar o agendamento de transporte.'); return; }
    try{ await store.update('transport',id,{status}); closeModal(); await loadData(); toast(`Agendamento atualizado para ${status}.`); }catch(err){ console.error(err); toast(err.message||'Erro ao atualizar agendamento.'); }
  }

  function confirmDeleteTransport(item){
    if(!canManageTransport()){ toast('Somente a Gerência pode excluir agendamentos.'); return; }
    openModal('Excluir agendamento?','Gerência • Transporte',`<div class="delete-confirm"><p>Você está prestes a excluir o agendamento de <strong>${esc(fmtDate(item.data))}</strong>, veículo <strong>${esc(item.veiculo||'—')}</strong>, destino <strong>${esc(item.escola_nome||item.destino||'—')}</strong>.</p><p class="hint">A exclusão será registrada no histórico de auditoria.</p><div class="modal-actions"><button type="button" data-close class="btn secondary">Voltar</button><button type="button" class="btn danger" data-confirm-delete-transport="${esc(item.id)}">Excluir agendamento</button></div></div>`);
  }

  async function deleteTransportItem(id){
    const item=state.transport.find(x=>x.id===id); if(!item) return;
    if(!canManageTransport()){ toast('Somente a Gerência pode excluir agendamentos.'); return; }
    const date=String(item.data||'').slice(0,10);
    try{
      await store.remove('transport',id);
      closeModal();
      await loadData();
      toast('Agendamento excluído. Você pode criar um novo agendamento para a mesma data.');
      openTransportDay(date);
    }catch(err){
      console.error(err);
      toast(err.message||'Erro ao excluir agendamento.');
    }
  }


  async function saveTransportForm(){
    const form = $('#transportForm');
    if(!form) return;

    if(!canManageTransport()){
      toast('Somente a Gerência pode criar ou alterar agendamentos.');
      return;
    }

    // Usa a validação HTML sem disparar submit nativo.
    if(!form.reportValidity()) return;

    try{
      const d=formData(form);
      const id=d.id||null;
      delete d.id;

      if(timeToMinutes(d.previsao_retorno)<=timeToMinutes(d.hora_saida)){
        toast('A previsão de retorno deve ser posterior ao horário de saída.');
        return;
      }

      if(hasTransportConflict(d,id)){
        toast(`Conflito: ${d.veiculo} já possui agendamento nesse intervalo.`);
        return;
      }

      const school=state.schools.find(s=>s.id===d.escola_id);
      const payload={
        ...d,
        escola_id:d.escola_id||null,
        escola_nome:school?.nome||null
      };

      const sharing=findSharingCandidates(payload,id);
      let savedRecordId = id || null;

      if(id){
        const existing=state.transport.find(x=>x.id===id);
        if(!canEditTransport(existing)){
          toast('Somente a Gerência pode editar.');
          return;
        }

        await store.update('transport',id,payload);
        toast(
          sharing.length
            ? 'Agendamento atualizado. Atenção ao possível compartilhamento de transporte.'
            : 'Agendamento atualizado.'
        );
      } else {
        payload.status='Confirmado';
        delete payload.created_by;

        // NOVO AGENDAMENTO: usa a RPC segura criada na V0.6.3.
        const saved = await store.createTransport(payload);

        if(!saved || !saved.id){
          throw new Error('Não foi possível concluir o agendamento.');
        }

        savedRecordId = saved.id;

        toast(
          sharing.length
            ? 'Agendamento salvo. Há outra viagem compatível para possível compartilhamento.'
            : 'Agendamento salvo.'
        );
      }

      const savedDate=payload.data;
      closeModal();
      await loadData();

      // Confirma pelo UUID retornado pelo próprio Supabase.
      // Evita falso erro causado por formatos diferentes de horário
      // (ex.: "08:00" no formulário e "08:00:00" no PostgreSQL).
      const existsAfterReload = savedRecordId
        ? state.transport.some(x=>x.id===savedRecordId)
        : true;

      if(!existsAfterReload){
        // O INSERT já foi confirmado pelo RPC. Se a leitura imediata ainda
        // não refletir o registro, não acusamos falha de gravação.
        console.warn('Agendamento criado, mas ainda não apareceu na leitura imediata.', savedRecordId);
      }

      openTransportDay(savedDate);
    }catch(err){
      console.error('Erro ao salvar transporte:', err);
      const msg = err?.message || 'Erro ao salvar.';
      toast(msg);
      openModal(
        'Não foi possível salvar',
        'Agendamento de Transporte',
        `<div class="delete-confirm">
          <p>Não foi possível concluir o agendamento. Tente novamente.</p>
          <div class="modal-actions">
            <button type="button" data-close class="btn primary">Fechar</button>
          </div>
        </div>`
      );
    }
  }


  async function saveProfileForm(){
    const form=$('#profileForm');
    if(!form) return;
    if(!isExecutive()){
      toast('Você não possui permissão para alterar usuários.');
      return;
    }
    if(!form.reportValidity()) return;

    const btn=form.querySelector('[data-save-profile]');
    const original=btn?.textContent||'Salvar';

    try{
      if(btn){ btn.disabled=true; btn.textContent='Salvando...'; }

      const d=formData(form);
      const profile=state.profiles.find(p=>p.id===d.id);
      if(!profile) throw new Error('Usuário não localizado.');

      const isSelf=d.id===state.user?.id;
      const patch={
        nome:String(d.nome||'').trim(),
        role:d.role,
        setor_id:d.setor_id||null,
        escola_id:d.escola_id||null,
        ativo:form.elements.ativo.checked
      };

      if(!patch.nome) throw new Error('Informe o nome do usuário.');
      if(isSelf && patch.ativo===false){
        throw new Error('Você não pode desativar sua própria conta.');
      }

      const saved=await store.updateProfile(d.id,patch);
      if(!saved?.id) throw new Error('Não foi possível salvar as alterações.');

      // Atualiza imediatamente a linha da tabela, sem depender de recarregar a página.
      const idx=state.profiles.findIndex(p=>p.id===d.id);
      if(idx>=0) state.profiles[idx]={...state.profiles[idx],...saved,...patch};

      closeModal();
      renderUsers();
      toast('Usuário atualizado com sucesso.');
    }catch(err){
      console.error('Erro ao atualizar usuário:',err);
      const msg=err?.message||'Não foi possível salvar as alterações.';
      toast(msg);
      openModal(
        'Não foi possível salvar',
        'Usuários e Permissões',
        `<div class="delete-confirm">
          <p>${esc(msg)}</p>
          <div class="modal-actions">
            <button type="button" data-close class="btn primary">Fechar</button>
          </div>
        </div>`
      );
    }finally{
      if(btn && document.body.contains(btn)){
        btn.disabled=false;
        btn.textContent=original;
      }
    }
  }

  async function handleModalSubmit(e){
    const form=e.target; if(!(form instanceof HTMLFormElement)) return;
    try{
      if(form.id==='schoolForm'){
        e.preventDefault(); if(!isManager()){ toast('Sem permissão.'); return; }
        const d=formData(form); await store.insert('schools',{...d,ativo:true,created_by:state.user?.id||null}); closeModal(); await loadData(); toast('Escola cadastrada.'); return;
      }
      if(form.id==='transportForm'){
        e.preventDefault();
        await saveTransportForm();
        return;
      }
      if(form.id==='visitForm'){
        e.preventDefault(); if(!canWriteOperational()){ toast('Seu perfil possui acesso somente para visualização.'); return; } const d=formData(form); const school=state.schools.find(s=>s.id===d.escola_id); await store.insert('visits',{...d,escola_nome:school?.nome||null,created_by:state.user?.id||null}); closeModal(); await loadData(); toast('Visita salva no histórico.'); return;
      }
      if(form.id==='managementForm'){
        e.preventDefault(); if(!canWriteOperational()){ toast('Seu perfil possui acesso somente para visualização.'); return; } const d=formData(form); const school=state.schools.find(s=>s.id===d.escola_id); await store.insert('management',{...d,escola_nome:school?.nome||null,created_by:state.user?.id||null}); closeModal(); await loadData(); toast('Acompanhamento salvo.'); return;
      }
      if(form.id==='profileForm'){
        e.preventDefault();
        await saveProfileForm();
        return;
      }
    }catch(err){
      console.error(err);
      const msg = err?.message || 'Erro ao salvar.';
      toast(msg);
      if(form?.id==='transportForm'){
        openModal(
          'Não foi possível salvar',
          'Agendamento de Transporte',
          `<div class="delete-confirm">
            <p>Não foi possível concluir o agendamento. Tente novamente.</p>
            <div class="modal-actions">
              <button type="button" data-close class="btn primary">Fechar</button>
            </div>
          </div>`
        );
      }
    }
  }

  document.addEventListener('click', async e=>{
    if(e.target.id==='driverRefreshBtn'){ await loadDriverTransport(); return; }
    if(e.target.id==='driverPrevMonth'){ driverCalendarDate=new Date(driverCalendarDate.getFullYear(),driverCalendarDate.getMonth()-1,1); renderDriverCalendar(); return; }
    if(e.target.id==='driverNextMonth'){ driverCalendarDate=new Date(driverCalendarDate.getFullYear(),driverCalendarDate.getMonth()+1,1); renderDriverCalendar(); return; }
    const driverDate=e.target.closest('[data-driver-date]'); if(driverDate){ openDriverDay(driverDate.dataset.driverDate); return; }
    if(e.target.closest('[data-close-driver-modal]')){ closeDriverModal(); return; }
    const idebTab=e.target.closest('[data-ideb-tab]'); if(idebTab){ setIdebInternalTab(idebTab.dataset.idebTab); return; }
    const saebSubjectBtn=e.target.closest('[data-saeb-subject]'); if(saebSubjectBtn){ const el=$('#saebSubjectFilter'); if(el) el.value=saebSubjectBtn.dataset.saebSubject; renderSaebProficiency(); return; }
    if(e.target.id==='openIdebGoalsBtn'){ openIdebGoals2025(); return; }
    if(e.target.id==='editIdebCompositionBtn'){ openIdebComposition(); return; }
    if(e.target.id==='idebSelectAll'){ $$('[data-ideb-composition]').forEach(c=>c.checked=true); updateIdebCompositionCount(); return; }
    if(e.target.id==='idebClearAll'){ $$('[data-ideb-composition]').forEach(c=>c.checked=false); updateIdebCompositionCount(); return; }
    if(e.target.id==='saveIdebCompositionBtn'){ await saveIdebComposition(); return; }
    const idebSchool=e.target.closest('[data-ideb-school]'); if(idebSchool){ openIdebSchool(idebSchool.dataset.idebSchool); return; }
    const saebSchool=e.target.closest('[data-saeb-school]'); if(saebSchool){ openSaebSchool(saebSchool.dataset.saebSchool); return; }
    const saveProfile=e.target.closest('[data-save-profile]');
    if(saveProfile){
      e.preventDefault();
      await saveProfileForm();
      return;
    }
    const saveTransport=e.target.closest('[data-save-transport]');
    if(saveTransport){
      e.preventDefault();
      await saveTransportForm();
      return;
    }
    if(e.target.id==='newAulasReportBtn') openAulasImportForm();
    if(e.target.id==='analyzeAulasPdfBtn') await analyzeAulasPdf();
    if(e.target.id==='confirmAulasImportBtn') await confirmAulasImport();
    if(e.target.id==='clearAulasFilters'){ ['aulasSchoolFilter','aulasModalityFilter','aulasSubjectFilter','aulasClassFilter','aulasPeriodFilter','aulasSearch'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';}); const s=$('#aulasSort'); if(s)s.value='registro_asc'; syncAulasFilterOptions(); renderAulas(); }
    const viewAulasReport=e.target.closest('[data-view-aulas-report]'); if(viewAulasReport){ state.activeClassReportId=viewAulasReport.dataset.viewAulasReport; try{state.classItems=await store.listClassItems(state.activeClassReportId); renderAulas();}catch(err){toast(err.message||'Erro ao abrir histórico.');} }
    const openAulasPdf=e.target.closest('[data-open-aulas-pdf]'); if(openAulasPdf){ const rep=state.classReports.find(r=>r.id===openAulasPdf.dataset.openAulasPdf); if(rep){try{const url=await store.getClassReportUrl(rep.storage_path); if(url)window.open(url,'_blank','noopener');}catch(err){toast(err.message||'Não foi possível abrir o PDF.');}} }

    const nav=e.target.closest('[data-view]'); if(nav) navigate(nav.dataset.view);
    const go=e.target.closest('[data-go]'); if(go) navigate(go.dataset.go);
    if(e.target.id==='menuToggle') $('.sidebar')?.classList.toggle('open');
    if(e.target.id==='closeModal'||e.target.matches('[data-close]')) closeModal();
    if(e.target.id==='newSchoolBtn') openSchoolForm();
    if(e.target.id==='newTransportBtn') openTransportForm();
    if(e.target.id==='transportCalendarTab'){ $('#transportCalendarTab')?.classList.add('active'); $('#transportListTab')?.classList.remove('active'); $('#transportCalendarPanel')?.classList.remove('hidden'); $('#transportListPanel')?.classList.add('hidden'); }
    if(e.target.id==='transportListTab'){ $('#transportListTab')?.classList.add('active'); $('#transportCalendarTab')?.classList.remove('active'); $('#transportListPanel')?.classList.remove('hidden'); $('#transportCalendarPanel')?.classList.add('hidden'); }
    if(e.target.id==='transportPrevMonth'){ transportCalendarDate=new Date(transportCalendarDate.getFullYear(),transportCalendarDate.getMonth()-1,1); renderTransportCalendar(); }
    if(e.target.id==='transportNextMonth'){ transportCalendarDate=new Date(transportCalendarDate.getFullYear(),transportCalendarDate.getMonth()+1,1); renderTransportCalendar(); }
    if(e.target.id==='newVisitBtn') openVisitForm();
    if(e.target.id==='newManagementBtn') openManagementForm();
    if(e.target.id==='logoutBtn'){ await store.signOut(); state.user=null; showLogin(); }
    const quick=e.target.closest('[data-quick]'); if(quick){ const t=quick.dataset.quick; closeModal(); ({transport:openTransportForm,visit:openVisitForm,management:openManagementForm,school:openSchoolForm}[t])(); }
    const calendarDay=e.target.closest('[data-calendar-date]'); if(calendarDay) openTransportDay(calendarDay.dataset.calendarDate);
    const newDate=e.target.closest('[data-new-transport-date]'); if(newDate){ const date=newDate.dataset.newTransportDate; closeModal(); openTransportForm(); const input=$('#transportForm input[name="data"]'); if(input) input.value=date; }
    const viewTransport=e.target.closest('[data-view-transport]'); if(viewTransport){ const item=state.transport.find(x=>x.id===viewTransport.dataset.viewTransport); if(item) openTransportItem(item); }
    const editTransport=e.target.closest('[data-edit-transport]'); if(editTransport){ const item=state.transport.find(x=>x.id===editTransport.dataset.editTransport); closeModal(); if(item) openTransportForm(item); }
    const setStatus=e.target.closest('[data-set-transport-status]'); if(setStatus) await updateTransportStatus(setStatus.dataset.setTransportStatus,setStatus.dataset.status);
    const deleteTransport=e.target.closest('[data-delete-transport]'); if(deleteTransport){ const item=state.transport.find(x=>x.id===deleteTransport.dataset.deleteTransport); if(item) confirmDeleteTransport(item); }
    const confirmDelete=e.target.closest('[data-confirm-delete-transport]'); if(confirmDelete) await deleteTransportItem(confirmDelete.dataset.confirmDeleteTransport);
    const editProfile=e.target.closest('[data-edit-profile]'); if(editProfile){ const profile=state.profiles.find(p=>p.id===editProfile.dataset.editProfile); if(profile) openProfileForm(profile); }
  });

  document.addEventListener('submit', async e=>{
    if(e.target.id==='loginForm'){
      e.preventDefault(); const email=$('#loginEmail')?.value.trim(), password=$('#loginPassword')?.value;
      if(!email||!password){ toast('Informe e-mail e senha.'); return; }
      try{ const user=await store.signIn(email,password); await showApp(user); }catch(err){ toast(err.message||'Não foi possível entrar.'); }
      return;
    }
    await handleModalSubmit(e);
  });

  $('#schoolSearch')?.addEventListener('input',renderSchools);
  $('#transportSearch')?.addEventListener('input',renderTransport);
  $('#transportStatusFilter')?.addEventListener('change',renderTransport);
  $('#visitSearch')?.addEventListener('input',renderVisits);
  $('#userSearch')?.addEventListener('input',renderUsers);
  ['aulasSchoolFilter','aulasModalityFilter','aulasPeriodFilter'].forEach(id=>document.getElementById(id)?.addEventListener('change',()=>{syncAulasFilterOptions();renderAulas();}));
  ['aulasSubjectFilter','aulasClassFilter','aulasSort','aulasRankingOrder'].forEach(id=>document.getElementById(id)?.addEventListener('change',renderAulas));
  $('#aulasSearch')?.addEventListener('input',renderAulas);
  document.addEventListener('input', e=>{
    if(e.target.closest('#transportForm') && ['data','escola_id','destino','hora_saida','previsao_retorno'].includes(e.target.name)) refreshTransportSharingAlert();
  });
  document.addEventListener('change', e=>{
    if(e.target.closest('#transportForm') && ['data','escola_id','destino','hora_saida','previsao_retorno'].includes(e.target.name)) refreshTransportSharingAlert();
  });
  $('#idebStageFilter')?.addEventListener('change',()=>{syncIdebFilters();renderIdeb();});
  $('#idebYearFilter')?.addEventListener('change',renderIdeb);
  $('#idebSort')?.addEventListener('change',renderIdeb);
  $('#idebSearch')?.addEventListener('input',renderIdeb);
  document.addEventListener('change',e=>{ if(e.target.matches('[data-ideb-composition]')) updateIdebCompositionCount(); });
  ['saebSubjectFilter','saebYearFilter','saebSchoolFilter','saebSort'].forEach(id=>document.getElementById(id)?.addEventListener('change',renderSaebProficiency));
  $('#saebSearch')?.addEventListener('input',renderSaebProficiency);

  boot();
})();
