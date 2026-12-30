'use client';
import {useState,useMemo,useEffect,useRef, type FormEvent, type ReactNode} from 'react';
import {Plane,Plus,CalendarDays,Search,SlidersHorizontal,Printer,Download,Copy,Users,ChartNoAxesCombined,LayoutDashboard,MapPin,ArrowUpRight,X,ChevronRight,ChevronLeft,BriefcaseBusiness,Layers,Pencil,Check,Menu} from 'lucide-react';
import {countrySerialNumbers,Country,countries,Person,Entry,Kind,kinds,totals,status,today,medicalInProgress,flightInProgress,type PassengerProcess} from '../lib/ledger';
import {formatAmount, locales, translate, type Language} from '../lib/language';
import {dayFirstDate,displayDate,parseDayFirstDate} from '../lib/passenger-date';
import AmountInput from '../components/amount-input';
import LanguageSwitch from '../components/language-switch';
import SheetPassword from '../components/sheet-password';
import PrintSignature from '../components/print-signature';
import AgentAccounts from '../components/agent-accounts';
import SearchField from '../components/search-field';
import AgentPicker from '../components/agent-picker';
import DashboardSummary from '../components/dashboard-summary';
import type {Agent} from '../lib/agent-ledger';
const blank=(country:Country):Person=>({country,id:crypto.randomUUID(),recordDate:today(),medical:'',tasheer:'',takamul:'',visaProcess:'',flightStatus:'',agentName:'',name:'',passport:'',phone:'',destination:'',flight:'',date:'',charge:0,note:'',entries:[],version:0});
const tabs=['Dashboard',...countries,'OFFICE ACCOUNTS'] as const;
type Tab = typeof tabs[number] | 'ALL VISA' | 'VISA DONE' | 'VISA IN PROCESS' | 'MEDICAL PROCESS' | 'FLIGHT PROCESS';
const trackingOptions:Record<string,readonly string[]|undefined>={
  destination:["Cleaner", "Market Cleaner", "Factory Worker", "Bakery Worker", "Restaurant Worker", "Catering Worker", "Construction Worker", "Driving & Transport", "Warehouse Worker", "Electrical & Technical", "Agriculture Worker", "Other Professions", "Block Mason", "Plaster Mason", "Tile Mason", "Shuttering Carpenter", "Steel Fixer", "Scaffolder", "Painter", "Gypsum Worker", "Pipe Fitter", "Plumber", "Welder", "Petrol Pump Worker", "Sales"],
  returnStatus:['Returned'],
  tasheer:['TASHEER IN PROGRESS','TASHEER DONE'],
  takamul:['TAKAMUL IN PROGRESS','TAKAMUL DONE'],
  medical:[medicalInProgress,'MEDICAL FIT'],
  visaProcess:['VISA IN PROGRESS','VISA DONE'],
  flightStatus:[flightInProgress,'FLIGHT DONE']
};
const labels={recordDate:'Record Date',name:'Passenger Name',passport:'Passport Number',dateOfBirth:'Date of Birth',companyName:'Company Name',destination:'Designation',passportExpiry:'Passport Expiry',medical:'MEDICAL',tasheer:'TASHEER',takamul:'TAKAMUL',visaProcess:'VISA STATUS',phone:'Phone Number',flightStatus:'Flight',agentName:'Agent Name',flight:'Flight Number',date:'Flight Date',charge:'Contract Amount',note:'Notes',returnStatus:'Return'};
function isSaudi(country?:Country){return (country??'Saudi Arabia')==='Saudi Arabia'}
const identityDates=['dateOfBirth','passportExpiry'] as const;
function hasIdentityDate(country:Country|undefined,key:string){
 if(isSaudi(country))return key==='dateOfBirth';
 return country==='Dubai'||country==='Qatar'||country==='Malaysia';
}
function passengerFields(p:Person){return Object.entries(labels).filter(([key])=>{
 if(key==='dateOfBirth'||key==='passportExpiry')return hasIdentityDate(p.country,key);
 return isSaudi(p.country)||(key!=='tasheer'&&key!=='takamul');
})}
function PassengerDateInput({value,locale,required,onChange}:{value:string,locale:string,required?:boolean,onChange:(iso:string)=>void}){
 const [draft,setDraft]=useState<string|null>(null);
 const example=displayDate('2027-11-30',locale);
 return <input type="text" required={required} value={draft??displayDate(value,locale)} onBlur={()=>{
  if(!draft||parseDayFirstDate(draft))setDraft(null);
 }} onChange={e=>{
  const text=e.target.value;
  const iso=parseDayFirstDate(text);
  setDraft(text);
  e.target.setCustomValidity(text&&!iso?example:'');
  if(iso||!text)onChange(iso);
 }}/>;
}
function Modal({title,close,children,tr}:{tr:(key:string)=>string,title:string,close:()=>void,children:ReactNode}){useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};document.addEventListener('keydown',f);const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',f);document.body.style.overflow=old}},[close]);return <div className="shade" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section role="dialog" aria-modal="true" aria-label={title} className="modal"><header><h2>{title}</h2><button aria-label={tr("Close")} onClick={close}><X/></button></header>{children}</section></div>}
export default function Home(){
 const [language,setLanguage]=useState<Language>('en');
 useEffect(()=>{try{if(localStorage.getItem('passenger-ledger-language')==='bn')setLanguage('bn')}catch{}},[]);
 useEffect(()=>{document.documentElement.lang=language;document.title=translate(language,'Mina Recruiting House')},[language]);
 function selectLanguage(next:Language){setLanguage(next);try{localStorage.setItem('passenger-ledger-language',next)}catch{}}
 const tr=(key:string)=>translate(language,key);
const [visaMenuOpen,setVisaMenuOpen]=useState(false);
 const navigationEpoch=useRef(0);
 const epoch=navigationEpoch.current;
 const [access,setAccess]=useState<{token:string;expires:number}|null>(null);
 const [office,setOffice]=useState<{token:string;expires:number}|null>(null);
 function lockSite(){navigationEpoch.current++;setAccess(null);setOffice(null);setTab('Dashboard')}
 useEffect(()=>{
   if(!access)return;
   function check(){
     if(access && Date.now()>=access.expires)lockSite();
     else if(office && Date.now()>=office.expires)setOffice(null);
   }
   const timer=setTimeout(check,Math.max(0,Math.min(access.expires,office?.expires??Infinity)-Date.now()));
   window.addEventListener('pageshow',check);
   document.addEventListener('visibilitychange',check);
   return()=>{clearTimeout(timer);window.removeEventListener('pageshow',check);document.removeEventListener('visibilitychange',check)};
 },[access,office]);
 if(!access)return <>
  <nav><div className="navinner"><LanguageSwitch language={language} onChange={selectLanguage}/></div></nav>
  <SheetPassword section="site" bn={language==='bn'} onUnlock={(token,expires)=>setAccess({token,expires})}/>
 </>;
 const sheetFetch:typeof fetch=async(input,init)=>{
   const headers=new Headers(init?.headers);if(access)headers.set('Authorization','Bearer '+access.token);
   if(office)headers.set('X-Office-Authorization','Bearer '+office.token);
   if(input==='/api/passengers'){const country=countries.find(c=>c===tab);input=country?input+'?country='+encodeURIComponent(country):input+'?section='+(tab==='OFFICE ACCOUNTS'?'office':'dashboard')}
   const r=await fetch(input,{...init,headers});
   if(r.status===401 && navigationEpoch.current===epoch){
     if(r.headers.get('X-Locked-Section')==='office')setOffice(null);else lockSite();
   }
   return r;
 };
 function navigate(next:Tab){
   if(next===tab)return;
   navigationEpoch.current++;setTab(next);setOffice(null);
   if(office)void fetch('/api/unlock?section=office',{method:'DELETE',headers:{Authorization:'Bearer '+office.token},keepalive:true}).catch(()=>{});
 }
 const locked=tab==='OFFICE ACCOUNTS'&&!office;
 return <><div className="office-strip"><div className="office"><i aria-hidden="true">{tr("M")}</i><strong>{tr("Mina Recruiting House")}</strong><span>RL2138</span></div></div><nav><div className="navinner"><div className="navtabs">
  {tabs.map(t=>{
    const Icon=t==='Dashboard'?LayoutDashboard:t==='OFFICE ACCOUNTS'?BriefcaseBusiness:Users;
    return <button key={t} className={tab===t?'active':''} onClick={()=>navigate(t)}>
      <Icon/>{tr(t)}
    </button>
  })}
  <div className="visa-process-menu">
  <button
    type="button"
    className={['ALL VISA','VISA DONE','VISA IN PROCESS'].includes(tab)?'active':''}
    onClick={()=>{
      navigate('ALL VISA');
      setVisaMenuOpen(open=>!open);
    }}
  >
    <Layers/>{tr('ALL VISA')}
    <strong>{visaMenuOpen?'−':'+'}</strong>
  </button>

  {visaMenuOpen && <div className="visa-process-submenu">
    <button onClick={()=>{navigate('ALL VISA');setVisaMenuOpen(false)}}>
      ALL VISA
    </button>
    <button onClick={()=>{navigate('VISA DONE');setVisaMenuOpen(false)}}>
      VISA DONE
    </button>
    <button onClick={()=>{navigate('VISA IN PROCESS');setVisaMenuOpen(false)}}>
      VISA IN PROCESS
    </button>
  </div>}
</div>

<button
  className={tab==='MEDICAL PROCESS'?'active':''}
  onClick={()=>navigate('MEDICAL PROCESS')}
>
  <Users/>MEDICAL PROCESS
</button>

<button
  className={tab==='FLIGHT PROCESS'?'active':''}
  onClick={()=>navigate('FLIGHT PROCESS')}
>
  <Plane/>FLIGHT PROCESS
</button>
</div><LanguageSwitch language={language} onChange={selectLanguage}/></div></nav>
 {locked?<SheetPassword key={tab} section={tab} masterToken={access.token} onExpired={lockSite} bn={language==='bn'} onUnlock={(token,expires)=>{if(epoch===navigationEpoch.current)setOffice({token,expires})}}/>:<Ledger key={tab} tab={tab} language={language} sheetFetch={sheetFetch}/>}</>;
}
function Ledger({tab,language,sheetFetch}:{tab:Tab;language:Language;sheetFetch:typeof fetch}){
 const tr=(key:string)=>translate(language,key);
 const [agentNames,setAgentNames]=useState<Pick<Agent,'id'|'name'>[]>([]);
 const [agentNamesStatus,setAgentNamesStatus]=useState<'loading'|'ready'|'error'>('loading');
 const agentNamesLoading=useRef(false);
 const [agentFilter,setAgentFilter]=useState('');
 const [process,setProcess]=useState<PassengerProcess>(
  tab==='VISA DONE'?'visaDone':
  tab==='VISA IN PROCESS'?'visaProgress':
  tab==='MEDICAL PROCESS'?'medical':
  tab==='FLIGHT PROCESS'?'flight':'all'
);
 const [filterAgentQuery,setFilterAgentQuery]=useState('');
 const locale=locales[language];
 const bn=(n:number)=>n.toLocaleString(locale,{maximumFractionDigits:2});
 const fmt=(date?:string)=>displayDate(date,locale)||'—';

 const [people,D]=useState<Person[]>([]),[ready,R]=useState(false),[q,Q]=useState(''),[stat,B]=useState(''),[flightDate,setFlightDate]=useState(''),[filter,F]=useState(false),[profile,P]=useState<Person|null>(null),[edit,E]=useState<Person|null>(null),[entry,J]=useState<Entry|null>(null),[busy,Y]=useState(false),[msg,N]=useState(''),[err,H]=useState(''),[loadErr,L]=useState(false),[page,G]=useState(0),[tools,U]=useState(false);
 async function refresh(){
  try{
   const response=await sheetFetch('/api/passengers',{cache:'no-store'});
   if(!response.ok)throw Error();
   D(await response.json() as Person[]);
   L(false);
   R(true);
  }catch{
   L(true);
   R(false);
  }
 }
 useEffect(()=>{
  void refresh();
 },[]);
 useEffect(()=>{if(msg){let t=setTimeout(()=>N(''),3500);return()=>clearTimeout(t)}},[msg]);
 useEffect(()=>{G(0)},[q,stat,flightDate,agentFilter,process]);
 const serialNumbers=useMemo(()=>countrySerialNumbers(people),[people]);
 const normalize=(x:string)=>x.toLowerCase().replace(/[০-৯]/g,c=>String('০১২৩৪৫৬৭৮৯'.indexOf(c))).replace(/[\s-]/g,'');
 const country=countries.find(value=>value===tab);
 const orderedPeople=country?people.filter(p=>(p.country??'Saudi Arabia')===country).sort((a,b)=>(a.serial??0)-(b.serial??0)):people;
 function passengerMatches(p:Person,term:string){
  const values=[p.name,p.passport,p.phone,p.companyName,p.agentName,p.medical,p.visaProcess,
   isSaudi(p.country)?p.tasheer:undefined,isSaudi(p.country)?p.takamul:undefined,
   p.flightStatus,p.flight,dayFirstDate(p.date),displayDate(p.date,locale)];
  return !term||values.some(value=>value&&[value,translate('bn',value)].some(label=>normalize(label).includes(term)));
 }
 const searchTerm=normalize(q);
 const matchingPeople=orderedPeople.filter(p=>(!stat||stat===status(p))&&(!flightDate||p.date===parseDayFirstDate(flightDate)&&!!parseDayFirstDate(flightDate))&&(!agentFilter||p.agentId===agentFilter)&&passengerMatches(p,searchTerm));
 const medical=matchingPeople.filter(p=>p.medical===medicalInProgress);
 const flight=matchingPeople.filter(p=>p.flightStatus===flightInProgress);
 const visaDone=matchingPeople.filter(p=>p.visaProcess==='VISA DONE');
 const visaProgress=matchingPeople.filter(p=>p.visaProcess==='VISA IN PROGRESS');
 const rows=process==='medical'?medical:process==='flight'?flight:process==='visaDone'?visaDone:process==='visaProgress'?visaProgress:matchingPeople;
 if(searchTerm&&!country){
  rows.sort((a,b)=>countries.indexOf(a.country??'Saudi Arabia')-countries.indexOf(b.country??'Saudi Arabia')||(a.serial??0)-(b.serial??0));
 }
 const listedRows=tab==='Dashboard'&&process==='all'?rows.filter(p=>p.medical===medicalInProgress||p.visaProcess==='VISA IN PROGRESS'):rows;
 const listPage=Math.min(page,Math.max(0,Math.ceil(listedRows.length/6)-1));
 const firstRow=searchTerm?0:listPage*6;
 const visibleRows=searchTerm?listedRows:listedRows.slice(firstRow,firstRow+6);
 const passportCount=useMemo(()=>people.filter(person=>person.passport.trim()).length,[people]);
 const totalFlights=matchingPeople.filter(p=>p.flightStatus==='FLIGHT DONE').length;
 const upcoming=rows.filter(p=>p.date>=today()&&p.flight).sort((a,b)=>a.date.localeCompare(b.date));
 async function loadAgentNames(){
  if(agentNamesLoading.current)return;
  agentNamesLoading.current=true;
  setAgentNamesStatus('loading');
  try{
   const response=await sheetFetch('/api/agent-names',{cache:'no-store'});
   if(!response.ok)throw Error();
   setAgentNames(await response.json());
   setAgentNamesStatus('ready');
  }catch{
   setAgentNamesStatus('error');
  }finally{
   agentNamesLoading.current=false;
  }
 }
 function openEdit(p:Person){
  P(null);
  E(structuredClone(p));
  J(null);
  H('');
  void loadAgentNames();
 }
 const agentPickerProps={agents:agentNames,status:agentNamesStatus,retry:loadAgentNames,tr};
 async function save(e:FormEvent){e.preventDefault();if(!edit)return;const p={...edit,name:edit.name.trim(),passport:edit.passport.trim().toUpperCase().replace(/\s/g,''),entries:entry?[...edit.entries,entry]:edit.entries};
 if(!p.name||!p.passport){H('Enter a name and passport number.');return}
 if(people.some(x=>x.id!==p.id&&normalize(x.passport)===normalize(p.passport))){H('A passenger with this passport number already exists.');return}
 Y(true);
 try{
  const response=await sheetFetch('/api/passengers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
  if(!response.ok)throw Error(response.status<500?await response.text():'Could not save. Please try again.');
  const saved:Person=await response.json();
  D(prev=>[saved,...prev.filter(x=>x.id!==saved.id)]);
  E(null);
  P(saved);
  N('Account saved');
 }catch(x){H((x as Error).message)}finally{Y(false)}}
 function report(list:Person[], displayAmounts=false){
 const amount=(value:number)=>displayAmounts?formatAmount(language,value):value;
 const reportDates=identityDates.filter(key=>list.length?list.some(p=>hasIdentityDate(p.country,key)):hasIdentityDate(country,key));
 const includeSaudi=list.length?list.some(p=>isSaudi(p.country)):isSaudi(country);
 return [['Serial Number','Record Date','Name','Passport',...(reportDates.includes('dateOfBirth')?['Date of Birth']:[]),'Company Name',...(reportDates.includes('passportExpiry')?['Passport Expiry']:[]),'MEDICAL',...(includeSaudi?['TASHEER','TAKAMUL']:[]),'VISA STATUS','Phone','Designation','Flight','Agent Name','Flight Number','Flight Date','Contract Amount',...Object.values(kinds),'Cash on Hand','Outstanding','Status','Notes','Transactions','Return'].map(tr),...list.map(p=>{const a=totals(p);return [serialNumbers.get(p.id)??'',displayDate(p.recordDate,locale),p.name,p.passport,...(reportDates.includes('dateOfBirth')?[hasIdentityDate(p.country,'dateOfBirth')?displayDate(p.dateOfBirth,locale):'']:[]),p.companyName??'',...(reportDates.includes('passportExpiry')?[hasIdentityDate(p.country,'passportExpiry')?displayDate(p.passportExpiry,locale):'']:[]),tr(p.medical??''),...(includeSaudi?(isSaudi(p.country)?[tr(p.tasheer??''),tr(p.takamul??'')]:['','']):[]),tr(p.visaProcess??''),p.phone,tr(p.destination),tr(p.flightStatus??''),p.agentName??'',p.flight,displayDate(p.date,locale),amount(p.charge),...(Object.keys(kinds) as Kind[]).map(k=>amount(a[k])),amount(a.hand),amount(a.due),tr(status(p)),p.note,p.entries.map(e=>[displayDate(e.date,locale),tr(kinds[e.kind]),amount(e.amount),e.note].join(' ')).join(' | '),tr(p.returnStatus??'')]})]}
 function exportCsv(list:Person[]){const lines=report(list).map(r=>r.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+lines],{type:'text/csv;charset=utf-8'}));let a=document.createElement('a');a.href=url;a.download=(country??profile?.country??'Passenger Details')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);U(false)}
 async function copy(list:Person[]){try{await navigator.clipboard.writeText(report(list,true).map(r=>r.join('\t')).join('\n'));N('Copied to clipboard')}catch{N('Clipboard permission was denied')}U(false)}
 const price=(v:number)=>formatAmount(language,v);
 function trackingTable(country:Country,passengers:Person[]){
  const columns=['SI NO','NAME / PASSPORT NO',...(hasIdentityDate(country,'dateOfBirth')?['Date of Birth']:[]),'Company Name','Designation',...(hasIdentityDate(country,'passportExpiry')?['Passport Expiry']:[]),'MEDICAL',...(isSaudi(country)?['TASHEER','TAKAMUL']:[]),'VISA STATUS','Flight','Agent Name'];
  return <div className="scroll"><table className="tracking-table" style={{minWidth:columns.length*128}}><thead><tr>{columns.map(key=><th scope="col" key={key}>{tr(key).toUpperCase()}</th>)}</tr></thead>
 <tbody>{passengers.map(p=><tr key={p.id}>
   <td className="passenger-serial"><b>{bn(serialNumbers.get(p.id)!)}</b><small aria-label={tr('Record Date')}>{fmt(p.recordDate??'')}</small></td>
   <td><button className="person" onClick={()=>P(p)}><span className="passenger-identity">{p.name} / <small>{p.passport}</small></span></button></td>
   {hasIdentityDate(country,'dateOfBirth')&&<td>{fmt(p.dateOfBirth)}</td>}<td>{p.companyName||'—'}</td><td>{tr(p.destination||'—')}</td>{hasIdentityDate(country,'passportExpiry')&&<td>{fmt(p.passportExpiry??'')}</td>}
   <td>{tr(p.medical||'—')}</td>{isSaudi(country)&&<><td>{tr(p.tasheer||'—')}</td><td>{tr(p.takamul||'—')}</td></>}
   <td>{tr(p.visaProcess||'—')}</td><td>{tr(p.flightStatus||'—')}{p.flight&&<small>{p.flight}</small>}<small aria-label={tr('Flight Date')}>{fmt(p.date)}</small></td><td>{p.agentName||'—'}</td>
 </tr>)}</tbody></table></div>}
 function agentPassengerPanel(agentId:string,query:string,setQuery:(value:string)=>void){
  const matched=people.filter(p=>p.agentId===agentId&&passengerMatches(p,normalize(query))).sort((a,b)=>(a.serial??0)-(b.serial??0));
  return <section className="panel agent-passengers">
    <header className="panelhead"><h2>{tr('Passenger Details')} <em>{bn(matched.length)}</em></h2></header>
    <div className="searchbar"><div className="search"><Search/><input type="search" aria-label={tr('Search passengers')} placeholder={tr('Search by name, passport or phone...')} value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
    {countries.map(group=>{
      const list=matched.filter(p=>(p.country??'Saudi Arabia')===group);
      return list.length?<section key={group}><h3 className="result-country">{tr(group)}</h3>{trackingTable(group,list)}</section>:null;
    })}
    {!matched.length&&<p className="empty">{tr(loadErr?'Could not load accounts.':ready?'No passengers found.':'Loading accounts…')}{loadErr&&<button onClick={()=>refresh()}>{tr('Try again')}</button>}</p>}
  </section>;
 }
 return <>

 {tab==='OFFICE ACCOUNTS'?<AgentAccounts sheetFetch={sheetFetch} language={language} passengerPanel={agentPassengerPanel} onAgentSaved={refresh} printingPassenger={!!profile}/>:<main><div className="heading"><div><h1>{tr(country??'Account Dashboard')}</h1><p>{tr(country?'View passenger profiles and transactions.':'Passenger balances and flight schedules at a glance.')}</p></div><div className="actions">{country&&<button type="button" disabled={!ready||!!loadErr} onClick={()=>window.print()}><Printer/> {tr("Print")} (A4)</button>}<div className="pop"><button onClick={()=>U(!tools)}><Download/> {tr("Export")}</button>{tools&&<div className="drop"><button onClick={()=>exportCsv(rows)}>{tr("Download CSV")}</button><button onClick={()=>copy(rows)}><Copy/> {tr("Copy")}</button><button onClick={()=>{U(false);window.print()}}><Printer/> {tr("Print")}</button></div>}</div><button className="primary" disabled={!ready} onClick={()=>openEdit(blank(country??'Saudi Arabia'))}><Plus/>{tr("New Passenger")}</button></div></div>
 {loadErr&&<p role="alert">{tr("Could not load accounts.")} <button onClick={()=>refresh()}>{tr("Try again")}</button></p>}
 {tab==='Dashboard'&&<DashboardSummary
  values={{
   passports:ready?bn(passportCount):null,
   medical:ready?bn(medical.length):null,
   visa:ready?bn(matchingPeople.filter(p=>p.visaProcess==='VISA IN PROGRESS').length):null,
   flightProcess:ready?bn(flight.length):null,
   flights:ready?bn(totalFlights):null,
  }}
  counts={{medical:medical.length,flight:flight.length}}
  process={process} setProcess={setProcess} formatCount={bn} ready={ready} tr={tr}
 />}
 <div className={'columns '+(tab==='Dashboard'&&!searchTerm?'':'wide')}><section className="panel" id="passenger-list"><header className="panelhead"><h2><span className="secticon"><Users/></span>{tr('Passenger Details')} <em>{bn(listedRows.length)}</em></h2></header>
 <div className="searchbar"><div className="search"><Search/><input aria-label={tr("Passenger name, passport number, agent name or mobile number")} placeholder={tr("Passenger name, passport number, agent name or mobile number")} value={q} onChange={e=>Q(e.target.value)}/></div><button className={filter?'chosen':''} aria-expanded={filter} onClick={()=>{F(!filter);if(!filter)void loadAgentNames()}}><SlidersHorizontal/>{tr("Filter")}{(stat||flightDate||agentFilter)?' •':''}</button></div>
 {filter&&<div className="filters"><label>{tr("Payment Status")}<select value={stat} onChange={e=>B(e.target.value)}>{['','Paid','Partially Paid','Outstanding'].map(x=><option key={x} value={x}>{tr(x||'All statuses')}</option>)}</select></label><label>{tr("Flight Date")}<input type="text" value={flightDate} onChange={e=>setFlightDate(e.target.value)}/></label><AgentPicker {...agentPickerProps} value={agentFilter} emptyLabel="All agents" query={filterAgentQuery} onQueryChange={setFilterAgentQuery} onChange={setAgentFilter}/><button onClick={()=>{setFlightDate('');B('');Q('');setAgentFilter('');setFilterAgentQuery('');setProcess('all')}}>{tr("Clear")}</button></div>}
 {country?trackingTable(country,visibleRows):<div className="scroll"><table className="passenger-summary-table dashboard-passengers">
  <thead><tr>{['SI NO','NAME / PASSPORT NO','Company Name','MEDICAL','VISA STATUS','Flight'].map(label=><th scope="col" key={label}>{tr(label).toUpperCase()}</th>)}</tr></thead>
  <tbody>{visibleRows.map((p,index)=><tr key={p.id}>
   <td><button className="bare" title={p.name} aria-label={p.name+' '+tr('Profile')} onClick={()=>P(p)}>{bn(firstRow+index+1)}</button></td>
   <td className="dashboard-identity"><button type="button" onClick={()=>P(p)}>{p.name}<small>{p.passport}</small></button></td>
   <td>{p.companyName||'—'}</td><td>{tr(p.medical||'—')}</td><td>{tr(p.visaProcess||'—')}</td><td>{tr(p.flightStatus||'—')}</td>
  </tr>)}</tbody></table></div>}{!listedRows.length&&<p className="empty">{tr(ready?'No passengers found.':'Loading accounts…')}</p>}
 <footer><span>{tr("Total")} {bn(listedRows.length)} {tr("passengers")}</span>{!searchTerm&&<div><button aria-label={tr("Previous page")} disabled={!listPage} onClick={()=>G(listPage-1)}><ChevronLeft/></button><span>{bn(listPage+1)}</span><button aria-label={tr("Next page")} disabled={(listPage+1)*6>=listedRows.length} onClick={()=>G(listPage+1)}><ChevronRight/></button></div>}</footer></section>
 {tab==='Dashboard'&&!searchTerm&&<aside className="panel flights"><header className="panelhead"><h2><span className="secticon"><Plane/></span>{tr("Upcoming Flights")}</h2></header><div className="tickets">{upcoming.slice(0,3).map(p=><button className="ticket" key={p.id} onClick={()=>P(p)}><div className="ticketline"><b>{tr(p.country??'Saudi Arabia')}</b><span className="trail"/><Plane size={19}/></div><small>{p.name}</small><div className="stub"><span><CalendarDays/>{fmt(p.date)}</span><code>{p.flight}</code></div></button>)}{!upcoming.length&&<p>{tr("No upcoming flights.")}</p>}</div></aside>}</div>
 </main>}
 {profile&&<Modal tr={tr} title={tr("Passenger Profile")} close={()=>P(null)}><h2>{profile.name}</h2><div className="details">{passengerFields(profile).filter(([k])=>k!=='name'&&k!=='returnStatus').map(([k,l])=><div key={k}><small>{tr(l)}</small>{k==='charge'?price(profile.charge):['date','dateOfBirth','passportExpiry','recordDate'].includes(k)?fmt(String(profile[k as keyof Person]??'')):trackingOptions[k]?tr(String(profile[k as keyof Person]||'—')):String(profile[k as keyof Person]||'—')}</div>)}</div><div className="actions"><button onClick={()=>copy([profile])}><Copy/>{tr("Copy")}</button><button onClick={()=>exportCsv([profile])}><Download/>CSV</button><button onClick={()=>window.print()}><Printer/>{tr("Print")}</button>{tab!=='OFFICE ACCOUNTS'&&<button className="primary" onClick={()=>openEdit(profile)}><Pencil/>{tr("Edit")}</button>}</div></Modal>}
 {edit&&<Modal tr={tr} title={tr(edit.version?'Edit Account':'New Passenger')} close={()=>{if(!busy)E(null)}}><form onSubmit={save}><div className="formgrid"><label>{tr('Country tab')}<select value={edit.country??'Saudi Arabia'} onChange={e=>E({...edit,country:e.target.value as Country})}>{countries.map(c=><option value={c} key={c}>{tr(c)}</option>)}</select></label>{passengerFields(edit).map(([k,l])=>k==='agentName'?<SearchField key={k} label={tr(l)} value={edit.agentName==='Petrol Pump Worker'?tr(edit.agentName):edit.agentName??''}
 options={[...agentNames.map(a=>({key:a.id,label:a.name})),...(!agentNames.some(a=>a.name==='Petrol Pump Worker')?[{key:'petrol',label:tr('Petrol Pump Worker'),alias:'Petrol Pump Worker'}]:[])]}
 onChange={(name,option)=>{const agent=option?agentNames.find(a=>a.id===option.key):undefined;E({...edit,agentId:agent?.id??null,agentName:option?.key==='petrol'?'Petrol Pump Worker':name})}}/>
 :k==='destination'?<SearchField key={k} label={tr(l)} value={tr(edit.destination)}
 options={(trackingOptions.destination??[]).map(key=>({key,label:tr(key),alias:key}))}
 onChange={(text,option)=>E({...edit,destination:option?.key??text})}/>:<label key={k}>{tr(l)}{trackingOptions[k]?<select value={String(edit[k as keyof Person]??'')} onChange={e=>E({...edit,[k]:e.target.value})}>
 <option value="">{edit[k as keyof Person]&&!trackingOptions[k]?.includes(String(edit[k as keyof Person]))?'—':tr(k==='destination'?'Select designation':'Select status')}</option>
 {edit[k as keyof Person]&&!trackingOptions[k]?.includes(String(edit[k as keyof Person]))&&<option hidden value={String(edit[k as keyof Person])}>{String(edit[k as keyof Person])}</option>}
 {trackingOptions[k]?.map(value=><option key={value} value={value}>{tr(value)}</option>)}
 </select>:k==='charge'?<AmountInput language={language} value={edit.charge} onChange={charge=>E({...edit,charge})}/>:k==='date'||k==='dateOfBirth'||k==='passportExpiry'||k==='recordDate'?<PassengerDateInput locale={locale} value={edit[k]??''} onChange={iso=>E({...edit,[k]:iso})}/>:<input maxLength={k==='companyName'?200:undefined} required={['name','passport'].includes(k)} type="text" value={String(edit[k as keyof Person]??'')} onChange={e=>E({...edit,[k]:e.target.value})}/>}</label>)}</div>{people.some(p=>p.id!==edit.id&&edit.phone&&normalize(p.phone)===normalize(edit.phone))&&<p>{tr("This phone number is already linked to another passenger.")}</p>}
 <h3>{tr("Transactions")}</h3>{edit.entries.map((e,i)=><div className="entry" key={i}><span>{fmt(e.date)} · {tr(kinds[e.kind])} · {price(e.amount)}</span><button type="button" aria-label={tr("Edit transaction")} disabled={!!entry} onClick={()=>{J({...e});E({...edit,entries:edit.entries.filter((_,j)=>j!==i)})}}><Pencil/></button></div>)}
 {entry&&<div className="formgrid entryform"><label>{tr("Type")}<select value={entry.kind} onChange={e=>J({...entry,kind:e.target.value as Kind})}>{Object.entries(kinds).map(([k,l])=><option key={k} value={k}>{tr(l)}</option>)}</select></label><label>{tr("Amount (BDT)")}<AmountInput language={language} minimum={0.01} allowEmpty value={entry.amount} onChange={amount=>J({...entry,amount})}/></label><label>{tr("Date")}<PassengerDateInput locale={locale} required value={entry.date} onChange={date=>J({...entry,date})}/></label><label>{tr("Description")}<input value={entry.note} onChange={e=>J({...entry,note:e.target.value})}/></label></div>}
 <div className="actions"><button type="button" disabled={!!entry&&(!entry.amount||!entry.date)} onClick={()=>{if(entry)E({...edit,entries:[...edit.entries,entry]});J({kind:'cash',amount:0,date:today(),note:''})}}><Plus/>{tr("Add Transaction")}</button><button className="primary" disabled={busy}><Check/>{tr(busy?'Saving…':'Save')}</button></div>{err&&<p role="alert">{tr(err)}</p>}</form></Modal>}
 {msg&&<div className="toast" role="status">{tr(msg)}</div>}{country&&!profile?<section className="print country-sheet">
 <h1>{tr(country)} · {tr('Passenger Details')}</h1>
 <p>{tr('Total')} {bn(orderedPeople.length)} {tr('passengers')}</p>
 {trackingTable(country,orderedPeople)}
 <PrintSignature language={language}/>
 </section>:(tab!=='OFFICE ACCOUNTS'||profile)&&<section className="print passenger-print"><h1>{tr("Account Report")}</h1>
 {(profile?[profile]:rows).map(p=>{
   const [labels,values]=report([p],true);
   return <article key={p.id}><h2>{p.name}</h2><table><tbody>{labels.map((label,i)=><tr key={i}><th scope="row">{label}</th><td>{values[i]}</td></tr>)}</tbody></table></article>
 })}
 <PrintSignature language={language}/></section>}</>}
