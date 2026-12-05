import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LayoutDashboard,BookOpen,CalendarDays,Clock3,RefreshCw,ClipboardList,ChartNoAxesCombined,Settings,Plus,Trash2,CheckCircle2,Target,Flame,BookMarked,Menu,X,LogOut} from 'lucide-react';
import {ResponsiveContainer,BarChart,Bar,XAxis,YAxis,Tooltip,CartesianGrid,LineChart,Line} from 'recharts';
import './style.css';
const API=(import.meta.env.VITE_API_URL || 'http://127.0.0.1:8001/api').replace(/\/$/,'');
const nav=[
 ['Overview',LayoutDashboard],['Syllabus',BookOpen],['Daily Log',Clock3],['Planner',CalendarDays],
 ['Revision',RefreshCw],['Mock Tests',ClipboardList],['Analytics',ChartNoAxesCombined],['Settings',Settings]
];
const today=()=>new Date().toISOString().slice(0,10);
async function request(path, method='GET', body){
 const token=sessionStorage.getItem('upsc_access_token');
 const headers={'Content-Type':'application/json'};
 if(token) headers.Authorization=`Bearer ${token}`;
 const r=await fetch(API+path,{
  method,
  headers,
  ...(body?{body:JSON.stringify(body)}:{})
 });
 if(r.status===401){
  sessionStorage.removeItem('upsc_access_token');
  window.dispatchEvent(new Event('upsc-auth-expired'));
 }
 const result=await r.json().catch(()=>({detail:'Unexpected server response'}));
 if(!r.ok) throw new Error(result.detail || `Request failed (${r.status})`);
 return result;
}
function AuthScreen({onAuthenticated}){
 const [mode,MODE]=useState('login');
 const [name,NAME]=useState('');
 const [email,EMAIL]=useState('');
 const [password,PASSWORD]=useState('');
 const [error,ERROR]=useState('');
 const [busy,BUSY]=useState(false);
 const submit=async e=>{
  e.preventDefault();
  ERROR('');
  BUSY(true);
  try{
   const endpoint=mode==='login'?'/auth/login':'/auth/register';
   const payload=mode==='login'
    ?{email,password}
    :{email,display_name:name,password};
   const response=await fetch(API+endpoint,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload)
   });
   const data=await response.json().catch(()=>({detail:'Unexpected server response'}));
   if(!response.ok) throw new Error(data.detail || 'Authentication failed');
   if(!data.access_token || !data.user) throw new Error('Invalid authentication response');
   sessionStorage.setItem('upsc_access_token',data.access_token);
   onAuthenticated(data.user);
  }catch(e){
   ERROR(e.message || 'Unable to connect to the server.');
  }finally{
   BUSY(false);
  }
 };
 return <div className="auth-shell">
  <div className="auth-card">
   <div className="auth-brand">
    <div className="auth-logo">U</div>
    <div><b>UPSC COMMAND CENTRE</b><span>YOUR CIVIL SERVICES WORKSPACE</span></div>
   </div>
   <div className="auth-heading">
    <span className="eyebrow">UPSC + APPSC PREPARATION</span>
    <h1>{mode==='login'?'Welcome back':'Create your account'}</h1>
    <p>{mode==='login'?'Sign in to continue your preparation.':'Create a secure personal preparation workspace.'}</p>
   </div>
   <form className="auth-form" onSubmit={submit}>
    {mode==='register'&&<label className="field"><span>Full name</span>
     <input required minLength="2" maxLength="100" autoComplete="name"
      value={name} onChange={e=>NAME(e.target.value)} placeholder="Your name"/>
    </label>}
    <label className="field"><span>Email address</span>
     <input required type="email" autoComplete="email"
      value={email} onChange={e=>EMAIL(e.target.value)} placeholder="you@example.com"/>
    </label>
    <label className="field"><span>Password</span>
     <input required type="password" minLength={mode==='register'?10:1}
      maxLength="128" autoComplete={mode==='login'?'current-password':'new-password'}
      value={password} onChange={e=>PASSWORD(e.target.value)}
      placeholder={mode==='register'?'At least 10 characters':'Enter your password'}/>
    </label>
    {error&&<div className="auth-error" role="alert">{error}</div>}
    <button className="primary auth-submit" type="submit" disabled={busy}>
     {busy?'Please wait?':mode==='login'?'Sign in':'Create account'}
    </button>
   </form>
   <div className="auth-switch">
    {mode==='login'?"Don't have an account?":"Already have an account?"}
    <button type="button" onClick={()=>{MODE(mode==='login'?'register':'login');ERROR('')}}>
     {mode==='login'?'Create account':'Sign in'}
    </button>
   </div>
   <div className="auth-security">Your study records are private to your account.</div>
  </div>
 </div>;
}
function App(){
 const [page,setPage]=useState('Overview'),[mobile,setMobile]=useState(false),[err,setErr]=useState('');
 const [topics,S]=useState([]),[logs,L]=useState([]),[tasks,T]=useState([]),[revs,R]=useState([]),[tests,M]=useState([]),[settings,SET]=useState({});
 const [loading,LOAD]=useState(true);
 const [user,USER]=useState(null),[authReady,AUTH_READY]=useState(false);
 const clearWorkspace=()=>{
  S([]);L([]);T([]);R([]);M([]);SET({});
 };
 const logout=()=>{
  sessionStorage.removeItem('upsc_access_token');
  clearWorkspace();
  USER(null);
  setErr('');
  setPage('Overview');
  LOAD(false);
 };
 const reload=async()=>{
  try{
   setErr('');
   const [a,b,c,d,e,f]=await Promise.all(
    ['topics','logs','tasks','revisions','tests','settings'].map(x=>request('/'+x))
   );
   S(a);L(b);T(c);R(d);M(e);
   SET(Object.fromEntries(f.map(x=>[x.id,x.value])));
  }catch(e){
   setErr('Unable to load your preparation workspace. '+e.message);
   throw e;
  }finally{
   LOAD(false);
  }
 };
 useEffect(()=>{
  const expired=()=>logout();
  window.addEventListener('upsc-auth-expired',expired);
  return ()=>window.removeEventListener('upsc-auth-expired',expired);
 },[]);
 useEffect(()=>{
  let active=true;
  const restore=async()=>{
   const token=sessionStorage.getItem('upsc_access_token');
   if(!token){
    if(active){LOAD(false);AUTH_READY(true);}
    return;
   }
   try{
    const profile=await request('/auth/me');
    if(!active)return;
    USER(profile);
    await reload();
   }catch(e){
    sessionStorage.removeItem('upsc_access_token');
    if(active){
     USER(null);
     clearWorkspace();
     LOAD(false);
    }
   }finally{
    if(active)AUTH_READY(true);
   }
  };
  restore();
  return ()=>{active=false};
 },[]);
 const onAuthenticated=async profile=>{
  USER(profile);
  AUTH_READY(true);
  LOAD(true);
  setErr('');
  try{
   await reload();
  }catch(e){
   // Keep the signed-in session; the dashboard displays the loading error.
  }
 };
 const save=async(col,data,id)=>{
  await request('/'+col+(id?'/'+id:''),id?'PUT':'POST',{data});
  await reload();
 };
 const del=async(col,id)=>{
  await request('/'+col+'/'+id,'DELETE');
  await reload();
 };
 const completed=topics.filter(x=>x.status==='Completed').length, syllabusPct=topics.length?Math.round(completed/topics.length*100):0;
 const totalHours=logs.reduce((s,x)=>s+Number(x.hours||0),0),todayLog=logs.filter(x=>x.date===today());
 const todayHours=todayLog.reduce((s,x)=>s+Number(x.hours||0),0), target=Number(settings.dailyHoursTarget||6);
 const dueTasks=tasks.filter(x=>x.date<=today()&&x.status!=='Done').length;
 const days=(d)=>d?Math.ceil((new Date(d+'T00:00:00')-new Date(new Date().toDateString()))/86400000):null;
 const countdown=(d)=>{const n=days(d);return n===null?'Set date':n<0?'Date passed':`${n} days`};
 const examStats=[
  ['UPSC Prelims',settings.upscPrelimsDate],['UPSC Mains',settings.upscMainsDate],['APPSC Group 1',settings.appscExamDate]
 ];
 const content=()=>{
  if(page==='Overview')return <Overview {...{topics,logs,tasks,revs,tests,syllabusPct,todayHours,target,totalHours,dueTasks,examStats,countdown}}/>;
  if(page==='Syllabus')return <Syllabus {...{topics,save,del}}/>;
  if(page==='Daily Log')return <DailyLog {...{logs,save,del}}/>;
  if(page==='Planner')return <Planner {...{tasks,save,del}}/>;
  if(page==='Revision')return <Revision {...{revs,topics,save,del}}/>;
  if(page==='Mock Tests')return <MockTests {...{tests,save,del}}/>;
  if(page==='Analytics')return <Analytics {...{topics,logs,tests}}/>;
  return <SettingsPage {...{settings,save}}/>;
 };
 if(!authReady)return <div className="loading auth-loading">Checking your secure session?</div>;
 if(!user)return <AuthScreen onAuthenticated={onAuthenticated}/>;
 const initials=(user.display_name||user.email||'U')
  .split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
 return <div className="shell">
  <aside className={`sidebar ${mobile?'show':''}`}>
   <div className="brand"><div className="brand-icon">U</div>
    <div><b>COMMAND CENTRE</b><small>UPSC + APPSC TRACKER</small></div>
    <button className="close" onClick={()=>setMobile(false)}><X/></button>
   </div>
   <div className="nav-label">WORKSPACE</div>
   {nav.map(([n,I])=><button key={n}
    className={'nav-item '+(page===n?'active':'')}
    onClick={()=>{setPage(n);setMobile(false)}}>
    <I size={18}/>{n}
   </button>)}
   <div className="side-bottom">
    <div><span className="status-dot"/> Secure account session</div>
    <small className="sidebar-email">{user.email}</small>
   </div>
  </aside>
  <main className="main">
   <header>
    <button className="menu" onClick={()=>setMobile(true)}><Menu/></button>
    <div><span className="eyebrow">CIVIL SERVICES PREPARATION</span><h1>{page}</h1></div>
    <div className="header-right">
     <span className="date-pill">{new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span>
     <div className="user-identity">
      <div className="avatar" title={user.email}>{initials}</div>
      <div className="user-label"><b>{user.display_name}</b><small>{user.role==='owner'?'Owner account':'Aspirant account'}</small></div>
     </div>
     <button className="logout-btn" onClick={logout} title="Sign out"><LogOut size={16}/><span>Sign out</span></button>
    </div>
   </header>
   {err&&<div className="error">{err}</div>}
   {loading?<div className="loading">Loading your preparation workspace?</div>:content()}
   <footer>UPSC COMMAND CENTRE <span>Consistency beats intensity. Log honestly. Improve daily.</span></footer>
  </main>
 </div>
}
function PageTitle({title,sub,action}){return <div className="page-title"><div><h2>{title}</h2><p>{sub}</p></div>{action}</div>}
function Stat({label,value,sub,icon:Icon,accent='blue'}){return <div className="stat"><div className={'stat-icon '+accent}><Icon size={19}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-sub">{sub}</div></div>}
function Progress({value}){return <div className="progress"><i style={{width:`${Math.min(100,Math.max(0,value))}%`}}/></div>}
function Overview({topics,logs,tasks,revs,tests,syllabusPct,todayHours,target,totalHours,dueTasks,examStats,countdown}){
 const last7=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const key=d.toISOString().slice(0,10);return {day:d.toLocaleDateString('en-IN',{weekday:'short'}),hours:logs.filter(x=>x.date===key).reduce((s,x)=>s+Number(x.hours||0),0)}});
 const pendingRevs=revs.filter(x=>x.date<=today()&&x.status!=='Done').length;
 const nextTasks=tasks.filter(x=>x.status!=='Done').sort((a,b)=>(a.date||'').localeCompare(b.date||'')).slice(0,5);
 return <><div className="welcome"><div><div className="eyebrow light">YOUR PREPARATION, IN ONE PLACE</div><h2>Make today count.</h2><p>Track the work. Find the gaps. Stay on schedule.</p></div><div className="welcome-mark">UPSC<span>2027*</span></div></div>
 <div className="stats-grid">
  <Stat label="SYLLABUS COMPLETED" value={`${syllabusPct}%`} sub={`${topics.filter(x=>x.status==='Completed').length} of ${topics.length} topics`} icon={BookOpen}/>
  <Stat label="TODAY'S STUDY TIME" value={`${todayHours.toFixed(1)}h`} sub={`${Math.max(0,target-todayHours).toFixed(1)}h remaining to target`} icon={Clock3} accent="green"/>
  <Stat label="TOTAL STUDY HOURS" value={`${totalHours.toFixed(1)}h`} sub="Across all logged days" icon={Flame} accent="orange"/>
  <Stat label="PENDING / OVERDUE" value={dueTasks} sub={`${pendingRevs} revisions due`} icon={Target} accent="purple"/>
 </div>
 <div className="grid-two"><section className="card"><div className="card-head"><div><h3>Exam countdown</h3><p>Enter confirmed dates in Settings</p></div><span className="tag">LIVE</span></div><div className="count-grid">{examStats.map(([n,d])=><div className="count-box" key={n}><span>{n}</span><b>{countdown(d)}</b><small>{d||'Date not configured'}</small></div>)}</div></section>
 <section className="card"><div className="card-head"><div><h3>Syllabus progress</h3><p>Overall topic completion</p></div><b className="big-percent">{syllabusPct}%</b></div><Progress value={syllabusPct}/><div className="legend-row"><span><i className="legend blue-dot"/> Completed</span><span>{topics.filter(x=>x.status==='In Progress').length} in progress</span><span>{topics.filter(x=>x.status==='Not Started').length} not started</span></div></section></div>
 <div className="grid-two"><section className="card"><div className="card-head"><div><h3>Study hours · last 7 days</h3><p>Build a consistent routine</p></div></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={last7}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false} width={28}/><Tooltip/><Bar dataKey="hours" radius={[5,5,0,0]} fill="#5b8def"/></BarChart></ResponsiveContainer></div></section>
 <section className="card"><div className="card-head"><div><h3>Today's focus</h3><p>Keep your next actions visible</p></div></div>{nextTasks.length?nextTasks.map(t=><div className="mini-task" key={t.id}><span className="task-check"/><div><b>{t.title}</b><small>{t.subject||'General'} · {t.date||'No date'}</small></div><span className="priority">{t.priority||'Medium'}</span></div>):<Empty text="No pending tasks. Add your plan in Planner."/>}</section></div>
 <div className="tip"><CheckCircle2 size={18}/> <div><b>Daily rule</b><span>Log your actual study time, complete planned topics, and schedule revision before you finish the day.</span></div></div>
 <p className="footnote">*No exam year/date is assumed. Set official dates in Settings when confirmed.</p></>
}
function Empty({text}){return <div className="empty">{text}</div>}
const UPSC_SYLLABUS = [
 {name:'UPSC PRELIMS',papers:[
  {name:'GS PAPER I',subjects:[
   ['History of India & Indian National Movement',[
    ['Ancient India',['Prehistoric cultures: Palaeolithic, Mesolithic and Neolithic','Indus Valley / Harappan Civilization: sites, town planning, economy, society, religion, art and decline','Vedic Age: Early and Later Vedic society, polity, economy and religion','Mahajanapadas and rise of Mag Magadha','Buddhism: life of Buddha, teachings, councils, sects and spread','Jainism: Mahavira, principles, councils and spread','Mauryan Empire: administration, Ashoka, Dhamma, art and architecture','Post-Mauryan India: Indo-Greeks, Shakas, Kushanas and Satavahanas','Gupta Age: administration, science, literature, art and economy','Post-Gupta period, Harsha and regional kingdoms','Ancient Indian literature, philosophy, education, science and technology']],
    ['Medieval India',['Early medieval regional kingdoms and their administration','Delhi Sultanate: dynasties, administration, economy and society','Bhakti and Sufi movements: saints, ideas and regional traditions','Vijayanagara and Bahmani kingdoms','Mughal Empire: rulers, administration, mansabdari and jagirdari','Marathas and Shivaji: administration and expansion','Medieval art, architecture, painting, literature and cultural developments']],
    ['Modern India (18th century to 1947)',['Decline of Mughal Empire and rise of regional states','European trading companies and establishment of British rule','Expansion of British power: wars, treaties and annexations','Colonial administration, land revenue systems and economic policies','Economic impact of British rule: deindustrialisation, drain of wealth and commercialisation of agriculture','Tribal, peasant and civil rebellions','Socio-religious reform movements and important reformers','Revolt of 1857: causes, centres, leaders and consequences','Formation and early phase of Indian National Congress','Moderates, Extremists and Swadeshi Movement','Revolutionary movements in India and abroad','Gandhian movements: Champaran, Kheda, Ahmedabad, Non-Cooperation, Civil Disobedience and Quit India','Constitutional developments: Acts of 1909, 1919 and 1935','Home Rule, Khilafat and other mass movements','Role of women, workers, peasants, tribal communities and press','Subhas Chandra Bose, INA and naval uprising','Communalism, partition and independence','Governor-Generals, Viceroys and important personalities']],
    ['Art & Culture',['Indian architecture: ancient, temple, Buddhist, Jain, Indo-Islamic and colonial','Sculpture, iconography and major schools of art','Painting traditions: mural, miniature and folk','Performing arts: classical dances, folk dances, music and theatre','Indian puppetry and martial arts','Literature: Vedic, Buddhist, Jain, Sangam, classical and medieval','Religions, philosophies, schools and cultural traditions','UNESCO World Heritage Sites and intangible cultural heritage','Languages, scripts, fairs and festivals']]
   ]],
   ['Geography of India & the World',[
    ['Physical Geography',['Origin and evolution of Earth; geological time scale','Interior of Earth, rocks and minerals','Plate tectonics, continental drift, earthquakes and volcanoes','Geomorphology: weathering, erosion and landforms','Atmosphere: composition, structure and temperature','Pressure belts, planetary winds and local winds','Humidity, clouds, precipitation and rainfall types','Air masses, fronts, cyclones and anticyclones','Ocean floor relief, temperature, salinity, waves, tides and currents','Climate classification and global climatic regions','Soils: formation, types, distribution and conservation','Natural vegetation and biomes']],
    ['Indian Geography',['Physiographic divisions of India','Himalayan and Peninsular river systems','Drainage patterns, river basins and water resources','Indian monsoon: mechanism, onset, withdrawal and variability','Climatic regions and extreme weather','Soils and their regional distribution','Natural vegetation, forests and wildlife distribution','Agriculture: cropping seasons, major crops and crop regions','Irrigation, water management and watershed development','Mineral and energy resources: distribution and production','Industries, industrial regions and corridors','Transport, communication, ports and trade routes','Population distribution, density, growth and migration','Urbanisation, settlements and regional planning','Disasters and vulnerability in India']],
    ['World Geography',['Continents, oceans, seas, straits and important geographical features','Major mountains, plateaus, plains, rivers, lakes and deserts','Countries and regions in news: location and neighbours','World climate regions and ecosystems','Distribution of natural resources across the world','Location of major industries and industrial regions','Population patterns, migration and urbanisation','Important places affected by earthquakes, volcanoes and extreme events']]
   ]],
   ['Indian Polity & Governance',[
    ['Constitutional Framework',['Historical background and constitutional development','Making of the Constitution and Constituent Assembly','Sources, salient features and philosophy of the Constitution','Preamble: keywords, significance and interpretation','Union and its territory; formation and reorganisation of states','Citizenship and constitutional provisions','Fundamental Rights: Articles 12–35, scope, limitations and writs','Right to Equality: Articles 14–18','Right to Freedom: Articles 19–22','Right against Exploitation: Articles 23–24','Freedom of Religion: Articles 25–28','Cultural and Educational Rights: Articles 29–30','Constitutional Remedies: Article 32','Directive Principles of State Policy: classification and implementation','Fundamental Duties and their significance','Amendment procedure and Basic Structure doctrine','Constitutional morality, rule of law and judicial review']],
    ['Union Government',['President: election, powers, functions and impeachment','Vice-President and role as Rajya Sabha Chairman','Prime Minister and Council of Ministers','Cabinet, Cabinet committees and collective responsibility','Parliament: composition, sessions, officers and procedures','Lok Sabha and Rajya Sabha: powers and comparison','Legislative process, ordinary bills, money bills and financial bills','Budget, grants, appropriation and parliamentary control','Parliamentary privileges, committees and anti-defection law','Supreme Court: composition, jurisdiction and powers','Judicial review, judicial activism and judicial appointments','Attorney General of India','Central services and constitutional bodies'] ],
    ['State & Local Government',['Governor: appointment, powers and discretionary role','Chief Minister and State Council of Ministers','State Legislature and legislative procedure','High Courts and subordinate judiciary','Centre-State legislative, administrative and financial relations','Inter-State Council, Zonal Councils and dispute mechanisms','Emergency provisions: National, State and Financial Emergency','Panchayati Raj: 73rd Amendment and three-tier structure','Municipalities: 74th Amendment and urban local bodies','District planning, local finance and devolution'] ],
    ['Constitutional & Statutory Bodies',['Election Commission of India','Union Public Service Commission and State Public Service Commissions','Finance Commission','Comptroller and Auditor General','National Commissions for SCs, STs and Backward Classes','GST Council','NITI Aayog and policy institutions','Central Vigilance Commission and Central Information Commission','Lokpal, Lokayukta and anti-corruption institutions','NHRC, SHRC and other statutory commissions'] ],
    ['Governance & Public Policy',['Transparency, accountability and citizen charters','Right to Information and proactive disclosure','E-governance: applications, models, benefits and limitations','Social audit and grievance redressal mechanisms','Civil services: role, neutrality, accountability and reforms','Pressure groups, NGOs, SHGs and civil society','Welfare schemes for vulnerable sections','Public service delivery and digital governance','Regulatory bodies and quasi-judicial institutions'] ]
   ]],
   ['Indian Economy & Social Development',[
    ['Basic Concepts & National Income',['Economy: sectors, structure and economic systems','GDP, GNP, NNP, national income and per capita income','GDP vs GVA; nominal and real GDP; GDP deflator','Methods of national income estimation and limitations','Base year, national accounts and structural change','Circular flow of income; stock and flow concepts','Economic growth, development and human development','Inclusive, sustainable and green growth'] ],
    ['Planning, Budget & Public Finance',['Economic planning in India and Five Year Plans','NITI Aayog and cooperative federalism','Union Budget: components and budget cycle','Revenue and capital receipts and expenditure','Fiscal deficit, revenue deficit and primary deficit','Fiscal policy, taxation and public debt','Direct and indirect taxes; GST','Finance Commission and fiscal federalism','Subsidies, public expenditure and outcome budgeting','FRBM framework'] ],
    ['Money, Banking & Inflation',['Money: functions, supply and monetary aggregates','RBI: functions, structure and instruments','Monetary policy, repo rate, reverse repo, SDF and CRR','Banking system, scheduled banks and NBFCs','NPA, financial inclusion and banking reforms','Digital payments, UPI and financial technology','Inflation: CPI, WPI, causes and effects','Disinflation, deflation and stagflation','Capital markets, money markets and SEBI'] ],
    ['External Sector',['Balance of Payments: current and capital accounts','Trade balance, exchange rate and forex reserves','FDI, FPI and external commercial borrowings','Exports, imports and trade policy','WTO, IMF, World Bank and regional institutions','Globalisation and international economic shocks'] ],
    ['Agriculture & Industry',['Agriculture in India: trends, productivity and challenges','Land reforms, land holdings and tenancy','Cropping patterns, MSP, procurement and food security','Agricultural credit, insurance and subsidies','Irrigation, farm mechanisation and allied sectors','Food processing, storage and supply chains','Industrial policy, MSMEs and manufacturing','Infrastructure: energy, roads, railways, ports and telecom','Investment models, PPP and logistics'] ],
    ['Employment & Social Development',['Poverty, inequality and measurement','Unemployment, labour force and employment trends','Demographics, demographic dividend and ageing','Health, education and human resource development','Nutrition, food security and public distribution system','Social sector schemes and vulnerable groups','Sustainable Development Goals and indicators'] ]
   ]],
   ['Environment & Ecology',[
    ['Ecology Fundamentals',['Ecosystem structure, functions and energy flow','Food chains, food webs and ecological pyramids','Ecological succession and biogeochemical cycles','Population, community and ecological interactions','Biomes, habitats and ecological niches'] ],
    ['Biodiversity & Conservation',['Genetic, species and ecosystem diversity','Biodiversity hotspots and mega-diverse countries','Endemic, endangered, threatened and invasive species','IUCN Red List categories','In-situ and ex-situ conservation','National parks, wildlife sanctuaries and conservation reserves','Biosphere reserves, wetlands and Ramsar sites','Wildlife protection laws and institutions','Species conservation programmes and conventions'] ],
    ['Climate & Environmental Issues',['Climate change, greenhouse effect and global warming','Carbon cycle, carbon sinks and emissions','Climate impacts, vulnerability and adaptation','Mitigation, carbon markets and net-zero targets','Ozone depletion, acid rain and air pollution','Water, soil, marine and plastic pollution','Waste management and circular economy','Environmental Impact Assessment','Environmental laws, institutions and clearances'] ],
    ['International Conventions',['UNFCCC, Kyoto Protocol and Paris Agreement','Convention on Biological Diversity and Cartagena Protocol','CITES, CMS and Ramsar Convention','Montreal Protocol and related agreements','UN Convention to Combat Desertification','IPCC, UNEP and international environmental institutions'] ]
   ]],
   ['General Science & Technology',['Physics: everyday applications, energy, optics and basic principles','Chemistry: materials, chemicals, reactions and applications','Biology: cell, genetics, human physiology and diseases','Nutrition, immunity, vaccines and public health basics','Biotechnology, genetic engineering and stem cells','Space technology, satellites and launch vehicles','Defence technology and indigenous developments','Information technology, AI, robotics and quantum technology','Nanotechnology, semiconductors and advanced materials','Nuclear technology, renewable energy and energy storage','Recent scientific developments and their applications']],
   ['Current Affairs',['National events, policies, laws and institutions','Government schemes and flagship programmes','International relations, organisations and summits','Reports, indices and rankings','Awards, honours, books and important personalities','Science, technology, environment and health developments','Places, species and geographical locations in news']]
  ]},
  {name:'CSAT PAPER II',subjects:[
   ['Comprehension',['Reading comprehension passages','Main idea, theme and central argument','Inference, assumptions and conclusions','Tone, purpose and author viewpoint','Vocabulary in context and contextual meaning']],
   ['Interpersonal Skills & Communication',['Communication principles and barriers','Interpersonal relations and workplace communication','Listening, interpretation and response']],
   ['Logical Reasoning & Analytical Ability',['Statements, arguments and assumptions','Conclusions, inferences and deductions',' syllogisms and logical validity','Cause and effect','Course of action and strengthen/weaken questions','Logical connectives and propositions','Puzzles, arrangements and sequencing','Blood relations and family trees','Direction sense and distance','Coding-decoding and series','Ranking, order and classification','Venn diagrams and set-based reasoning']],
   ['Decision Making & Problem Solving',['Decision-making situations and alternatives','Prioritisation under constraints','Ethical and administrative problem solving','Evaluating consequences and stakeholder interests']],
   ['General Mental Ability',['Number and letter series','Analogy and classification','Pattern recognition','Spatial reasoning and visualisation']],
   ['Basic Numeracy (Class X level)',['Number system and simplification','Fractions and decimals','LCM and HCF','Ratio and proportion','Percentage','Average','Profit, loss and discount','Simple and compound interest','Time and work; pipes and cisterns','Time, speed and distance; trains and boats','Mixtures and alligation','Age-related problems']],
   ['Data Interpretation (Class X level)',['Tables and tabular data','Bar graphs and histograms','Line graphs and pie charts','Mixed graphs and caselets','Data sufficiency','Basic statistics: mean, median and mode','Probability fundamentals']]
  ]}
 ]},
 {name:'UPSC MAINS',papers:[
  {name:'ESSAY',subjects:[['Essay Writing',['Understanding essay themes and directive words','Structuring introduction, body and conclusion','Developing a coherent thesis and arguments','Multidimensional analysis: social, political, economic, ethical and environmental','Use of examples, case studies, data and constitutional values','Balanced viewpoints and critical analysis','Precisely concluding with practical solutions']]]},
  {name:'GS PAPER I – INDIAN HERITAGE, HISTORY, SOCIETY & GEOGRAPHY',subjects:[
   ['Indian Heritage & Culture',['Salient aspects of art forms, literature and architecture from ancient to modern times','Bhakti and Sufi traditions and their philosophical contributions','Indian cultural diversity and continuity','Modern Indian history from the middle of the eighteenth century','Significant events, personalities and issues','Freedom struggle: stages and contributions from different regions','Post-independence consolidation and reorganisation','History of the world: industrial revolution, world wars, colonisation, decolonisation and political philosophies'] ],
   ['Indian Society',['Salient features of Indian society and diversity','Role of women and women’s organisations','Population and associated issues: poverty, developmental issues and urbanisation','Effects of globalisation on Indian society','Social empowerment, communalism, regionalism and secularism','Caste, class, tribe and changing social institutions','Regionalism, linguistic diversity and social change'] ],
   ['Geography',['Salient features of world physical geography','Distribution of key natural resources across the world','Factors responsible for location of primary, secondary and tertiary industries','Important geophysical phenomena: earthquakes, tsunamis, volcanic activity and cyclones','Geographical features and changes in critical geographical features','Water bodies, ice caps, flora and fauna and effects of such changes'] ]
  ]},
  {name:'GS PAPER II – POLITY, GOVERNANCE, SOCIAL JUSTICE & IR',subjects:[
   ['Constitution & Polity',['Historical underpinnings, evolution, features, amendments and basic structure','Functions and responsibilities of Union and States; federal challenges','Devolution of powers and finances to local levels','Separation of powers and dispute redressal mechanisms','Comparison of constitutional schemes with other countries','Parliament and State legislatures: structure, functioning and conduct of business','Executive and judiciary: structure, organisation and functioning','Representation of the People Act and electoral processes','Constitutional posts, statutory bodies and regulatory authorities'] ],
   ['Governance & Social Justice',['Government policies and interventions for development','Issues relating to design and implementation of welfare schemes','Role of NGOs, SHGs, donors and institutions','Welfare schemes for vulnerable sections and performance mechanisms','Health, education and human resources','Poverty and hunger','Transparency, accountability, e-governance and citizen charters','Civil services in a democracy'] ],
   ['International Relations',['India and its neighbourhood relations','Bilateral, regional and global groupings involving India','Effect of policies and politics of developed and developing countries on India','Indian diaspora','Important international institutions, agencies and fora'] ]
  ]},
  {name:'GS PAPER III – ECONOMY, SCIENCE, ENVIRONMENT, SECURITY & DISASTER MANAGEMENT',subjects:[
   ['Indian Economy',['Indian economy and planning, mobilisation of resources and growth','Inclusive growth and issues arising from it','Government budgeting','Major crops, cropping patterns, irrigation and agricultural marketing','E-technology in aid of farmers','Issues related to direct and indirect farm subsidies and MSP','Public Distribution System, buffer stocks and food security','Food processing and supply-chain management','Land reforms in India','Effects of liberalisation and changes in industrial policy','Infrastructure: energy, ports, roads, airports and railways','Investment models and PPP'] ],
   ['Science & Technology',['Developments and applications in everyday life','Achievements of Indians in science and technology','Indigenisation of technology and developing new technology','Awareness in IT, space, computers, robotics, nanotechnology and biotechnology','Intellectual property rights and related issues'] ],
   ['Environment & Disaster Management',['Conservation, environmental pollution and degradation','Environmental impact assessment','Disaster and disaster management: preparedness, mitigation and response','Climate change and related international initiatives'] ],
   ['Internal Security',['Linkages between development and spread of extremism','Role of external state and non-state actors in internal security','Communication networks, media and social networking sites in security challenges','Cyber security and money laundering','Border security and organised crime','Security forces and agencies and their mandate'] ]
  ]},
  {name:'GS PAPER IV – ETHICS, INTEGRITY & APTITUDE',subjects:[
   ['Ethics & Human Interface',['Essence, determinants and consequences of ethics in human actions','Dimensions of ethics and ethics in private and public relationships','Human values and lessons from lives and teachings of leaders','Role of family, society and educational institutions in inculcating values'] ],
   ['Attitude & Aptitude',['Content, structure and function of attitude','Influence of attitude and relation with thought and behaviour','Moral and political attitudes; social influence and persuasion','Aptitude and foundational values for civil service: integrity, impartiality, non-partisanship, objectivity, dedication and empathy'] ],
   ['Emotional Intelligence',['Concepts of emotional intelligence','Utility and application in administration and governance'] ],
   ['Thinkers & Public Service Values',['Contributions of moral thinkers and philosophers from India and the world','Public service values and ethics in public administration','Ethical concerns and dilemmas in government and private institutions','Laws, rules, regulations and conscience as sources of ethical guidance','Accountability, ethical governance and strengthening ethical values','Ethics in international relations and funding','Corporate governance'] ],
   ['Probity in Governance',['Concept of public service and philosophical basis of governance','Information sharing, transparency and right to information','Codes of ethics and codes of conduct','Citizen charters, work culture and quality of service delivery','Utilisation of public funds and challenges of corruption'] ],
   ['Case Studies',['Ethical dilemmas in administration','Conflict of interest and competing public values','Stakeholder analysis and options','Applying ethical principles to practical situations'] ]
  ]},
  {name:'QUALIFYING PAPERS',subjects:[['English Paper',['Comprehension','Precis writing','Usage and vocabulary','Short essays'] ],['Indian Language Paper',['Comprehension','Precis writing','Usage and vocabulary','Short essays','Translation between English and the chosen Indian language'] ] ]},
  {name:'OPTIONAL SUBJECT',subjects:[['Optional Paper I',['Select one UPSC-approved optional subject; add its official Paper I syllabus topics.']],['Optional Paper II',['Add the selected optional subject’s official Paper II syllabus topics.']]]}
 ]}
];

function Syllabus({topics,save,del}){
 const [examTab,setExamTab]=useState('UPSC PRELIMS');
 const [paper,setPaper]=useState('');
 const [subject,setSubject]=useState('');
 const [search,setSearch]=useState('');
 const [form,setForm]=useState(false);
 const [v,setV]=useState({subject:'',name:'',status:'Not Started',exam:'UPSC',priority:'Medium',notes:''});
 const current=UPSC_SYLLABUS.find(x=>x.name===examTab);
 const selectedPaper=current?.papers.find(x=>x.name===paper);
 const matches=(name,sub)=>topics.find(t=>t.name===name && t.subject===sub && (t.exam==='UPSC'||t.exam==='BOTH'));
 const statusFor=(name,sub)=>matches(name,sub)?.status||'Not Started';
 const updateTopic=async(name,sub,status)=>{const old=matches(name,sub);if(old) await save('topics',{...old,status},old.id);else await save('topics',{name,subject:sub,status,exam:'UPSC',priority:'Medium',notes:''});};
 const submit=async e=>{e.preventDefault();await save('topics',{...v,exam:'UPSC'});setV({...v,name:'',notes:''});setForm(false)};
 const topicCount=current?.papers.reduce((n,p)=>n+p.subjects.reduce((m,s)=>m+s[1].reduce((k,ch)=>k+ch[1].length,0),0),0)||0;
 const tracked=topics.filter(t=>t.exam==='UPSC'||t.exam==='BOTH');
 const completed=tracked.filter(t=>t.status==='Completed').length;
 return <div className="syllabus-page">
  <PageTitle title="UPSC Syllabus Tracker" sub="Navigate paper → subject → chapter → individual micro-topic. Track each micro-topic separately." action={<button className="primary" onClick={()=>setForm(!form)}><Plus size={16}/> Add custom topic</button>}/>
  <div className="stats-grid"><Stat label="CATALOG MICRO-TOPICS" value={topicCount.toLocaleString('en-IN')} sub="Across Prelims and Mains" icon={BookOpen}/><Stat label="TRACKED TOPICS" value={tracked.length} sub="Topics with saved records" icon={CheckCircle2} accent="green"/><Stat label="COMPLETED" value={completed} sub="Saved as completed" icon={Target} accent="purple"/></div>
  <div className="toolbar"><input placeholder="Search syllabus micro-topics..." value={search} onChange={e=>setSearch(e.target.value)}/><span className="tag">Saved progress is retained in your tracker database</span></div>
  <div className="tabs" style={{display:'flex',gap:10,flexWrap:'wrap',margin:'16px 0'}}>{UPSC_SYLLABUS.map(x=><button key={x.name} className={examTab===x.name?'primary':'secondary'} onClick={()=>{setExamTab(x.name);setPaper('');setSubject('')}}>{x.name}</button>)}</div>
  {form&&<form className="form-card" onSubmit={submit}><div className="form-grid"><Field label="Subject"><input required value={v.subject} onChange={e=>setV({...v,subject:e.target.value})} placeholder="e.g. Indian Polity"/></Field><Field label="Micro-topic"><input required value={v.name} onChange={e=>setV({...v,name:e.target.value})}/></Field><Field label="Priority"><select value={v.priority} onChange={e=>setV({...v,priority:e.target.value})}><option>High</option><option>Medium</option><option>Low</option></select></Field><Field label="Notes"><input value={v.notes} onChange={e=>setV({...v,notes:e.target.value})}/></Field></div><button className="primary">Save custom topic</button></form>}
  <div className="syllabus-columns" style={{display:'grid',gridTemplateColumns:'minmax(220px, .8fr) minmax(0,2fr)',gap:18,alignItems:'start'}}>
   <section className="card"><div className="card-head"><div><h3>{examTab}</h3><p>Select a paper</p></div></div>{current?.papers.map(p=><button key={p.name} className={'nav-item '+(paper===p.name?'active':'')} style={{width:'100%',textAlign:'left',marginBottom:6}} onClick={()=>{setPaper(p.name);setSubject('')}}>{p.name}</button>)}</section>
   <section className="card"><div className="card-head"><div><h3>{paper||'Choose a paper'}</h3><p>{selectedPaper?`${selectedPaper.subjects.length} syllabus subjects`: 'Select a paper from the left to explore its detailed syllabus.'}</p></div></div>
    {selectedPaper&&selectedPaper.subjects.map(([sub,chapters])=>{
     const chapterList = Array.isArray(chapters?.[0])
       ? chapters
       : [['Topics', Array.isArray(chapters) ? chapters : []]];

     const subjectMatches =
       sub.toLowerCase().includes(search.toLowerCase()) ||
       chapterList.some(([ch,items]) =>
         ch.toLowerCase().includes(search.toLowerCase()) ||
         (Array.isArray(items) && items.some(t =>
           t.toLowerCase().includes(search.toLowerCase())
         ))
       );

     if(search&&!subjectMatches)return null;

     const isOpen=subject===sub;

     return <div className="card" key={sub} style={{marginBottom:12,padding:14}}>
       <button
         onClick={()=>setSubject(isOpen?'':sub)}
         style={{
           width:'100%',
           display:'flex',
           justifyContent:'space-between',
           alignItems:'center',
           border:0,
           background:'transparent',
           cursor:'pointer',
           fontWeight:700,
           textAlign:'left',
           padding:4
         }}
       >
         <span>{sub}</span>
         <span>{isOpen?'−':'+'}</span>
       </button>

       {isOpen&&chapterList.map(([chapter,items])=>{
         const topicList=Array.isArray(items)?items:[];
         const visible=topicList.filter(t=>
           !search ||
           t.toLowerCase().includes(search.toLowerCase()) ||
           chapter.toLowerCase().includes(search.toLowerCase())
         );

         if(search&&!visible.length)return null;

         return <div key={chapter} style={{marginTop:12}}>
           <h4 style={{margin:'8px 0'}}>{chapter}</h4>

           {visible.map(topic=>{
             const st=statusFor(topic,sub);

             return <div
               key={topic}
               style={{
                 display:'grid',
                 gridTemplateColumns:'minmax(0,1fr) auto',
                 gap:12,
                 alignItems:'center',
                 padding:'9px 4px',
                 borderTop:'1px solid var(--border,#e5e7eb)'
               }}
             >
               <span>{topic}</span>

               <select
                 className="status-select"
                 value={st}
                 onChange={e=>updateTopic(topic,sub,e.target.value)}
               >
                 <option>Not Started</option>
                 <option>In Progress</option>
                 <option>Completed</option>
                 <option>Revision 1</option>
                 <option>Revision 2</option>
                 <option>Revision 3</option>
               </select>
             </div>
           })}
         </div>
       })}
     </div>
   })}
    {!selectedPaper&&<Empty text="Choose Prelims or Mains paper to view subjects, chapters and micro-topics."/>}
   </section>
  </div>
  <div className="notice" style={{marginTop:16}}><b>Coverage note:</b> This is a detailed working checklist based on the UPSC syllabus structure, not a verbatim reproduction of every line of the official notification. Optional subject topics are intentionally left for the optional you select. Verify the final checklist against the current UPSC notification.</div>
  <style>{`@media(max-width:760px){.syllabus-columns{grid-template-columns:1fr!important}}`}</style>
 </div>;
}

function Field({label,children}){return <label className="field"><span>{label}</span>{children}</label>}
function DailyLog({logs,save,del}){
 const [v,V]=useState({date:today(),subject:'Polity',topic:'',hours:1,mcqs:0,correct:0,answers:0,notes:''});
 const submit=async e=>{e.preventDefault();await save('logs',{...v,hours:Number(v.hours),mcqs:Number(v.mcqs),correct:Number(v.correct),answers:Number(v.answers)});V({...v,topic:'',hours:1,mcqs:0,correct:0,answers:0,notes:''})};
 return <><PageTitle title="Daily study log" sub="Record actual work completed. Honest data creates useful analysis."/>
 <form className="form-card" onSubmit={submit}><div className="form-grid"><Field label="Date"><input type="date" value={v.date} onChange={e=>V({...v,date:e.target.value})}/></Field><Field label="Subject"><input value={v.subject} onChange={e=>V({...v,subject:e.target.value})}/></Field><Field label="Topic studied"><input placeholder="e.g. Fundamental Rights" value={v.topic} onChange={e=>V({...v,topic:e.target.value})}/></Field><Field label="Study hours"><input type="number" min="0" step=".25" value={v.hours} onChange={e=>V({...v,hours:e.target.value})}/></Field><Field label="MCQs attempted"><input type="number" min="0" value={v.mcqs} onChange={e=>V({...v,mcqs:e.target.value})}/></Field><Field label="Correct MCQs"><input type="number" min="0" value={v.correct} onChange={e=>V({...v,correct:e.target.value})}/></Field><Field label="Mains answers written"><input type="number" min="0" value={v.answers} onChange={e=>V({...v,answers:e.target.value})}/></Field><Field label="Notes / reflection"><input value={v.notes} onChange={e=>V({...v,notes:e.target.value})} placeholder="What went well? What needs work?"/></Field></div><button className="primary"><Plus size={16}/> Save study log</button></form>
 <PageTitle title="Log history" sub={`${logs.length} entries recorded`}/><div className="table-wrap"><table><thead><tr><th>DATE</th><th>SUBJECT / TOPIC</th><th>HOURS</th><th>MCQs</th><th>ANSWERS</th><th>NOTES</th><th></th></tr></thead><tbody>{logs.map(x=><tr key={x.id}><td>{x.date}</td><td><b>{x.subject}</b><small>{x.topic}</small></td><td>{Number(x.hours).toFixed(2)}</td><td>{x.correct||0}/{x.mcqs||0}</td><td>{x.answers||0}</td><td>{x.notes}</td><td><button className="icon-btn danger" onClick={()=>del('logs',x.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!logs.length&&<Empty text="Your study history will appear here after your first log."/ >}</div></>
}
function Planner({tasks,save,del}){
 const [v,V]=useState({title:'',subject:'',date:today(),priority:'High',status:'Planned',type:'Study'});
 const submit=async e=>{e.preventDefault();await save('tasks',v);V({...v,title:''})};
 return <><PageTitle title="Daily planner" sub="Turn your targets into dated actions."/><form className="form-card" onSubmit={submit}><div className="form-grid"><Field label="Task"><input required value={v.title} onChange={e=>V({...v,title:e.target.value})} placeholder="Complete Parliament chapter"/></Field><Field label="Subject"><input value={v.subject} onChange={e=>V({...v,subject:e.target.value})}/></Field><Field label="Due date"><input type="date" value={v.date} onChange={e=>V({...v,date:e.target.value})}/></Field><Field label="Priority"><select value={v.priority} onChange={e=>V({...v,priority:e.target.value})}><option>High</option><option>Medium</option><option>Low</option></select></Field><Field label="Type"><select value={v.type} onChange={e=>V({...v,type:e.target.value})}><option>Study</option><option>Revision</option><option>MCQ Practice</option><option>Answer Writing</option><option>Current Affairs</option><option>Mock Test</option></select></Field></div><button className="primary"><Plus size={16}/> Add to plan</button></form><div className="table-wrap"><table><thead><tr><th>TASK</th><th>SUBJECT</th><th>DUE</th><th>PRIORITY</th><th>STATUS</th><th></th></tr></thead><tbody>{tasks.map(x=><tr key={x.id}><td><b>{x.title}</b><small>{x.type}</small></td><td>{x.subject}</td><td>{x.date}</td><td>{x.priority}</td><td><select className="status-select" value={x.status} onChange={e=>save('tasks',{...x,status:e.target.value},x.id)}><option>Planned</option><option>In Progress</option><option>Done</option></select></td><td><button className="icon-btn danger" onClick={()=>del('tasks',x.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!tasks.length&&<Empty text="No tasks yet. Add today's study targets above."/ >}</div></>
}
function Revision({revs,topics,save,del}){
 const [v,V]=useState({topic:'',date:today(),round:'Revision 1',status:'Pending',notes:''});
 const submit=async e=>{e.preventDefault();await save('revisions',v);V({...v,topic:'',notes:''})};
 return <><PageTitle title="Revision manager" sub="Schedule spaced revision so completed topics stay exam-ready."/><form className="form-card" onSubmit={submit}><div className="form-grid"><Field label="Topic"><input list="topic-list" required value={v.topic} onChange={e=>V({...v,topic:e.target.value})} placeholder="Choose or type topic"/><datalist id="topic-list">{topics.map(t=><option key={t.id} value={t.name}/>)}</datalist></Field><Field label="Revision date"><input type="date" value={v.date} onChange={e=>V({...v,date:e.target.value})}/></Field><Field label="Revision round"><select value={v.round} onChange={e=>V({...v,round:e.target.value})}><option>Revision 1</option><option>Revision 2</option><option>Revision 3</option><option>Revision 4</option></select></Field><Field label="Notes"><input value={v.notes} onChange={e=>V({...v,notes:e.target.value})}/></Field></div><button className="primary"><Plus size={16}/> Schedule revision</button></form><div className="table-wrap"><table><thead><tr><th>TOPIC</th><th>ROUND</th><th>DATE</th><th>STATUS</th><th></th></tr></thead><tbody>{revs.map(x=><tr key={x.id}><td><b>{x.topic}</b><small>{x.notes}</small></td><td>{x.round}</td><td>{x.date}</td><td><select className="status-select" value={x.status} onChange={e=>save('revisions',{...x,status:e.target.value},x.id)}><option>Pending</option><option>Done</option></select></td><td><button className="icon-btn danger" onClick={()=>del('revisions',x.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!revs.length&&<Empty text="No revisions scheduled yet."/ >}</div></>
}
function MockTests({tests,save,del}){
 const [v,V]=useState({name:'',date:today(),subject:'GS Paper I',total:100,correct:0,wrong:0,unattempted:0,marksCorrect:2,negative:.66,notes:''});
 const score=Number(v.correct)*Number(v.marksCorrect)-Number(v.wrong)*Number(v.negative);
 const submit=async e=>{e.preventDefault();await save('tests',{...v,total:Number(v.total),correct:Number(v.correct),wrong:Number(v.wrong),unattempted:Number(v.unattempted),marksCorrect:Number(v.marksCorrect),negative:Number(v.negative),score,accuracy:(Number(v.correct)+Number(v.wrong))?Number(v.correct)/(Number(v.correct)+Number(v.wrong))*100:0});V({...v,name:'',correct:0,wrong:0,unattempted:0,notes:''})};
 return <><PageTitle title="Mock test analysis" sub="Record every test and learn from mistakes. Enter the marking scheme used by that test."/><form className="form-card" onSubmit={submit}><div className="form-grid"><Field label="Test name"><input required value={v.name} onChange={e=>V({...v,name:e.target.value})} placeholder="Full-length GS mock 01"/></Field><Field label="Date"><input type="date" value={v.date} onChange={e=>V({...v,date:e.target.value})}/></Field><Field label="Paper"><select value={v.subject} onChange={e=>V({...v,subject:e.target.value})}><option>GS Paper I</option><option>CSAT</option><option>Optional</option><option>GS I Mains</option><option>GS II Mains</option><option>GS III Mains</option><option>GS IV Mains</option><option>Essay</option><option>APPSC</option></select></Field><Field label="Total questions / marks"><input type="number" value={v.total} onChange={e=>V({...v,total:e.target.value})}/></Field><Field label="Correct"><input type="number" min="0" value={v.correct} onChange={e=>V({...v,correct:e.target.value})}/></Field><Field label="Wrong"><input type="number" min="0" value={v.wrong} onChange={e=>V({...v,wrong:e.target.value})}/></Field><Field label="Unattempted"><input type="number" min="0" value={v.unattempted} onChange={e=>V({...v,unattempted:e.target.value})}/></Field><Field label="Marks per correct"><input type="number" step=".25" value={v.marksCorrect} onChange={e=>V({...v,marksCorrect:e.target.value})}/></Field><Field label="Negative per wrong"><input type="number" step=".01" value={v.negative} onChange={e=>V({...v,negative:e.target.value})}/></Field></div><div className="score-preview">Estimated score <b>{score.toFixed(2)}</b></div><button className="primary"><Plus size={16}/> Save test result</button></form><div className="table-wrap"><table><thead><tr><th>TEST</th><th>DATE</th><th>PAPER</th><th>RIGHT / WRONG</th><th>SCORE</th><th>ACCURACY</th><th></th></tr></thead><tbody>{tests.map(x=><tr key={x.id}><td><b>{x.name}</b><small>{x.notes}</small></td><td>{x.date}</td><td>{x.subject}</td><td>{x.correct} / {x.wrong}</td><td>{Number(x.score).toFixed(2)}</td><td>{Number(x.accuracy).toFixed(1)}%</td><td><button className="icon-btn danger" onClick={()=>del('tests',x.id)}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{!tests.length&&<Empty text="No test results recorded yet."/ >}</div></>
}
function Analytics({topics,logs,tests}){
 const groups=[...new Set(topics.map(x=>x.subject))].map(s=>{const a=topics.filter(x=>x.subject===s);return {subject:s,pct:Math.round(a.filter(x=>x.status==='Completed').length/a.length*100),total:a.length}});
 const weekly=Array.from({length:4},(_,i)=>{const start=new Date();start.setDate(start.getDate()-((3-i)*7+6));const end=new Date(start);end.setDate(end.getDate()+6);const arr=logs.filter(x=>{const d=new Date(x.date);return d>=start&&d<=end});return {week:`Week ${i+1}`,hours:arr.reduce((s,x)=>s+Number(x.hours||0),0)}});
 const avg=tests.length?tests.reduce((s,x)=>s+Number(x.score||0),0)/tests.length:0;
 return <><PageTitle title="Performance analytics" sub="Use evidence to decide what to change next."/><div className="stats-grid"><Stat label="TOTAL LOGGED HOURS" value={logs.reduce((s,x)=>s+Number(x.hours||0),0).toFixed(1)} sub={`${logs.length} study entries`} icon={Clock3}/><Stat label="MOCK TESTS" value={tests.length} sub="Tests recorded" icon={ClipboardList} accent="green"/><Stat label="AVERAGE TEST SCORE" value={tests.length?avg.toFixed(1):'—'} sub="Across all recorded tests" icon={ChartNoAxesCombined} accent="purple"/><Stat label="TOPIC COUNT" value={topics.length} sub="In your syllabus tracker" icon={BookOpen} accent="orange"/></div><div className="grid-two"><section className="card"><h3>Weekly study hours</h3><p>Recent four-week trend</p><div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={weekly}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="week"/><YAxis/><Tooltip/><Line type="monotone" dataKey="hours" stroke="#5b8def" strokeWidth={3}/></LineChart></ResponsiveContainer></div></section><section className="card"><h3>Subject completion</h3><p>Completed topics divided by tracked topics</p>{groups.map(g=><div className="subject-progress" key={g.subject}><div><b>{g.subject}</b><span>{g.pct}% · {g.total} topics</span></div><Progress value={g.pct}/></div>)}</section></div><div className="tip"><Target size={18}/><div><b>How to use this page</b><span>Prioritise subjects with low completion and compare study hours against the target you set. A high completion percentage alone does not guarantee exam readiness—use PYQs and timed tests too.</span></div></div></>
}
function SettingsPage({settings,save}){
 const [v,V]=useState({...settings});
 useEffect(()=>V({...settings}),[JSON.stringify(settings)]);
 const fields=[['dailyHoursTarget','Daily study-hour target','number'],['upscPrelimsDate','UPSC Prelims date','date'],['upscMainsDate','UPSC Mains date','date'],['appscExamDate','APPSC Group 1 exam date','date']];
 const submit=async e=>{e.preventDefault();for(const [k,val] of Object.entries(v))await save('settings',{value:val},k)};
 return <><PageTitle title="Settings" sub="Set your targets and enter official examination dates when confirmed."/><form className="form-card settings-form" onSubmit={submit}>{fields.map(([k,label,type])=><Field key={k} label={label}><input type={type} min={type==='number'?'1':undefined} step={type==='number'?'.5':undefined} value={v[k]??''} onChange={e=>V({...v,[k]:e.target.value})}/></Field>)}<button className="primary">Save settings</button></form><div className="tip"><BookMarked size={18}/><div><b>Data safety</b><span>Your tracker records are stored locally in the SQLite database at backend/tracker.db. Back it up to another drive or cloud storage regularly.</span></div></div><div className="notice"><b>Important:</b> Exam dates are intentionally blank by default. Enter dates only after checking the official UPSC/APPSC notification. The starter syllabus is an editable checklist, not a substitute for the official syllabus.</div></>
}
createRoot(document.getElementById('root')).render(<App/>);

