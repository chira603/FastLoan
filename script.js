(function(){
  /* ===== Tabs ===== */
  const panels=document.querySelectorAll('.panel'), topTabs=document.querySelectorAll('.toptab'), bNav=document.querySelectorAll('.bnav-item');
  function goToTab(name){
    panels.forEach(p=>p.classList.toggle('is-active',p.dataset.panel===name));
    topTabs.forEach(t=>{const a=t.dataset.tabLink===name;t.classList.toggle('is-active',a);t.setAttribute('aria-selected',a)});
    bNav.forEach(b=>b.classList.toggle('is-active',b.dataset.tabLink===name));
    document.body.classList.toggle('on-calc',name==='calculator');
    window.scrollTo(0,0);
  }
  document.querySelectorAll('[data-tab-link]').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();goToTab(el.dataset.tabLink)}));

  /* ===== Accordion ===== */
  const acc=document.querySelectorAll('.acc-item');
  acc.forEach(i=>i.querySelector('.acc-trigger').addEventListener('click',()=>{const o=i.classList.contains('is-open');acc.forEach(x=>x.classList.remove('is-open'));if(!o)i.classList.add('is-open')}));

  /* ===== Loan settings — edit these to change limits and pricing ===== */
  const MIN_AMOUNT=1000, MAX_AMOUNT=50000, MIN_MONTHS=1, MAX_MONTHS=24;
  const PROCESSING_FEE_RATE=0.03;           // one-time, cut from disbursed amount
  // Total cost as % of principal. Months 1-4 keep the original 20/30/40/50%.
  // Beyond 4 months it rises 3% per month, so 12 months = 74%, 24 months = 110%.
  function profitRate(m){return m<=4 ? 0.20+(m-1)*0.10 : 0.50+(m-4)*0.03}
  // Effective yearly rate: solve the monthly rate that turns the amount you
  // actually receive into the EMIs you pay (shown to borrowers for transparency).
  function apr(disbursed,emi,m){
    let lo=0,hi=5;
    for(let i=0;i<80;i++){const r=(lo+hi)/2, pv=emi*(1-Math.pow(1+r,-m))/r; if(pv>disbursed)lo=r;else hi=r}
    return ((lo+hi)/2)*12*100;
  }

  const $=id=>document.getElementById(id);
  const amountEl=$('amount'), tenureEl=$('tenure'), chips=document.querySelectorAll('#tenureTabs .seg');
  const inr=n=>'₹'+Math.round(n).toLocaleString('en-IN');
  const label=m=>m+(m===1?' month':' months');
  let chart;

  function compute(a,m){
    const total=a*profitRate(m), fee=a*PROCESSING_FEE_RATE;
    const repay=a+(total-fee);
    return {total,fee,service:total-fee,disbursed:a-fee,repay,emi:repay/m};
  }
  function fill(el){el.style.setProperty('--fill',((el.value-el.min)/(el.max-el.min)*100)+'%')}

  function schedule(c,m){
    let paid=0, html='';
    for(let i=1;i<=m;i++){
      paid+=c.emi;
      html+='<tr><td>Month '+i+'</td><td>'+inr(c.emi)+'</td><td>'+inr(Math.min(paid,c.repay))+'</td><td>'+inr(Math.max(c.repay-paid,0))+'</td></tr>';
    }
    $('scheduleBody').innerHTML=html;
  }

  function render(){
    const a=+amountEl.value, m=+tenureEl.value, c=compute(a,m);
    $('amountValue').textContent=inr(a); $('tenureValue').textContent=label(m);
    fill(amountEl); fill(tenureEl);
    chips.forEach(s=>{const on=+s.dataset.months===m;s.classList.toggle('is-active',on);s.setAttribute('aria-pressed',on)});
    $('disbursedValue').textContent=inr(c.disbursed);
    $('feeNote').textContent='after a '+inr(c.fee)+' one-time processing fee';
    $('emiValue').textContent=inr(c.emi)+(m===1?'':' / mo');
    $('bd-amount').textContent=inr(a); $('bd-fee').textContent='−'+inr(c.fee);
    $('bd-disbursed').textContent=inr(c.disbursed); $('bd-service').textContent=inr(c.service);
    $('bd-apr').textContent=Math.round(apr(c.disbursed,c.emi,m)).toLocaleString('en-IN')+'% a year';
    $('bd-repayable').textContent=inr(c.repay); $('bd-totalcost').textContent=inr(c.total);
    $('barEmi').textContent=inr(c.emi); $('barPer').textContent=m===1?'':' / mo'; $('barRecv').textContent=inr(c.disbursed);
    schedule(c,m);
    const data=[c.disbursed,c.total];
    if(typeof Chart==='undefined')return;
    if(!chart){
      chart=new Chart($('splitChart').getContext('2d'),{type:'doughnut',
        data:{labels:['Amount you receive','Total cost (fee + service charge)'],datasets:[{data,backgroundColor:[chartTheme().recv,'#FFB629'],borderWidth:3,borderColor:chartTheme().border}]},
        options:{responsive:true,cutout:'64%',plugins:{legend:{position:'bottom',labels:{color:chartTheme().text,boxWidth:12,font:{family:'Figtree',size:13}}},tooltip:{callbacks:{label:x=>x.label+': '+inr(x.parsed)}}}}});
    } else {chart.data.datasets[0].data=data;chart.update()}
  }

  amountEl.addEventListener('input',render);
  tenureEl.addEventListener('input',render);
  chips.forEach(s=>s.addEventListener('click',()=>{tenureEl.value=s.dataset.months;render()}));
  render();

  /* ===== Hero slip: sample quote that cycles through real figures ===== */
  const samples=[[5000,3],[15000,6],[25000,12],[40000,18],[50000,24]];
  let si=2;
  function slip(){
    const [a,m]=samples[si], c=compute(a,m);
    $('slipAmt').textContent=inr(a); $('slipTen').textContent=label(m);
    $('slipRecv').textContent=inr(c.disbursed); $('slipEmi').textContent=inr(c.emi);
  }
  slip();
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    setInterval(()=>{si=(si+1)%samples.length;slip()},3200);
  }

  /* ===== Motion: reveal on scroll, stat count-up, value bump ===== */
  const calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(el){
    const end=+el.dataset.count, pre=el.dataset.pre||'', suf=el.dataset.suf||'', t0=performance.now(), d=1100;
    (function f(t){const k=Math.min((t-t0)/d,1), e=1-Math.pow(1-k,3);el.textContent=pre+Math.round(end*e)+suf;if(k<1)requestAnimationFrame(f)})(t0);
  }
  if(!calm && 'IntersectionObserver' in window){
    const io=new IntersectionObserver(es=>es.forEach(en=>{
      if(!en.isIntersecting)return; en.target.classList.add('in');
      en.target.querySelectorAll('[data-count]').forEach(countUp); io.unobserve(en.target);
    }),{threshold:.15});
    document.querySelectorAll('.stat,.trust-item,.step,.value-item,.cta-band,.faq,.section-head,.breakdown,.chart-card,.schedule-wrap,.about-copy').forEach((el,i)=>{
      el.classList.add('reveal'); el.style.transitionDelay=((i%4)*70)+'ms'; io.observe(el);
    });
  }
  if(!calm){
    let last={};
    ['emiValue','disbursedValue'].forEach(id=>{const el=$(id);last[id]=el.textContent;
      new MutationObserver(()=>{if(el.textContent!==last[id]){last[id]=el.textContent;el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')}}).observe(el,{childList:true,characterData:true,subtree:true})});
  }

  /* ===== Light / dark toggle ===== */
  function chartTheme(){const d=document.documentElement.dataset.theme==='dark';return {recv:d?'#8F8BF0':'#15124A',border:d?'#181546':'#fff',text:d?'#D3D1F2':'#2B2A4A'}}
  const themeBtn=$('themeBtn'), meta=document.querySelector('meta[name=theme-color]');
  function applyTheme(t,save){
    document.documentElement.dataset.theme=t; themeBtn.setAttribute('aria-pressed',t==='dark');
    if(meta)meta.content=t==='dark'?'#0D0B26':'#15124A';
    if(save){try{localStorage.setItem('fl-theme',t)}catch(e){}}
    if(chart){const k=chartTheme(),d=chart.data.datasets[0];d.backgroundColor=[k.recv,'#FFB629'];d.borderColor=k.border;chart.options.plugins.legend.labels.color=k.text;chart.update()}
  }
  applyTheme(document.documentElement.dataset.theme||'light',false);
  themeBtn.addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark',true));
})();
