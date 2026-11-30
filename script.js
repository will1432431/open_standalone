// The complete game interface, styling, and gameplay live in this file.
// Open index.html; this script builds the page and starts the game.
(() => {
  document.head.insertAdjacentHTML('beforeend', `
    <style>
      :root { --ink:#dce8ef; --panel:rgba(12,23,29,.94); --line:rgba(190,220,232,.15); }
      * { box-sizing:border-box; }
      html,body { width:100%;height:100%;margin:0;overflow:hidden;background:#09131a;color:var(--ink);font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
      #game { position:relative;width:100%;height:100%; }
      #map { position:absolute;inset:0;width:100%;height:100%;cursor:crosshair; }
      .topbar { position:absolute;top:18px;left:50%;transform:translateX(-50%);height:54px;min-width:470px;display:flex;align-items:center;gap:18px;padding:0 10px 0 18px;border:1px solid var(--line);border-radius:8px;background:var(--panel);box-shadow:0 8px 30px #0004; }
      .brand { font-size:15px;letter-spacing:2px;margin-right:8px;white-space:nowrap; }.brand strong { color:#62aee8; }
      .resource { display:flex;align-items:center;gap:7px;font-size:14px; }.resource span { color:#79bddf;font-size:19px; }
      button { color:#dce8ef;font:inherit;cursor:pointer; }
      #newGame { height:34px;margin-left:auto;padding:0 10px;border:1px solid var(--line);border-radius:5px;background:#172832;white-space:nowrap; }
      .panel { position:absolute;top:88px;width:188px;padding:16px;border:1px solid var(--line);border-radius:8px;background:var(--panel);box-shadow:0 10px 35px #0004; }
      .left-panel { left:18px; }.right-panel { right:18px; }
      .panel h2 { margin:0 0 14px;font-size:12px;text-transform:uppercase;letter-spacing:1.5px;color:#91aebd; }
      .divider { height:1px;margin:14px 0;background:var(--line); }
      .panel label { display:block;margin-bottom:8px;font-size:12px;color:#91aebd; }
      #territoryCount { font-size:22px; } input[type=range] { width:100%;accent-color:#58aee6; }
      .slider-value { margin-top:6px;font-size:12px;text-align:center; }
      .nation { display:flex;align-items:center;gap:8px;margin-bottom:13px; }.nation i { width:12px;height:12px;border-radius:50%;background:#54aee8; }
      .stat-row { display:flex;justify-content:space-between;margin:8px 0;font-size:13px; }.stat-row span { color:#91aebd; }
      .action { width:100%;height:38px;border:1px solid #6eb5e05a;border-radius:5px;background:#1a4058;color:#eaf7ff; }
      .action.active { background:#2780b3; }
      #message { position:absolute;left:50%;bottom:22px;transform:translateX(-50%) translateY(20px);padding:9px 14px;border-radius:5px;background:#081116e8;font-size:13px;opacity:0;transition:180ms;pointer-events:none; }
      #message.visible { opacity:1;transform:translateX(-50%) translateY(0); }
      @media(max-width:800px) { .panel{display:none}.topbar{top:8px;min-width:0;width:calc(100% - 16px);gap:10px;padding-left:12px}.brand{font-size:12px}.resource{gap:4px;font-size:12px} }
      @media(max-width:420px) { .topbar{gap:7px}.brand{letter-spacing:1px}.resource span{font-size:15px}#newGame{font-size:12px;padding:0 6px} }
    </style>`);

  document.body.innerHTML = `
    <main id="game">
      <canvas id="map" aria-label="Strategy map"></canvas>
      <header class="topbar">
        <div class="brand">OPEN <strong>STANDALONE</strong></div>
        <div class="resource" title="Gold"><span>◈</span><b id="gold">100</b></div>
        <div class="resource" title="Population"><span>⬟</span><b id="population">20</b></div>
        <div class="resource" title="Army"><span>⚔</span><b id="army">20</b></div>
        <button id="newGame" type="button">New game</button>
      </header>
      <aside class="panel left-panel">
        <h2>Territories</h2><div id="territoryCount">0 / 0</div><div class="divider"></div>
        <label for="troops">Troop strength</label><input id="troops" type="range" min="1" max="20" value="5" />
        <div class="slider-value" id="troopValue">5 troops</div>
      </aside>
      <aside class="panel right-panel">
        <h2>Nation</h2><div class="nation"><i></i><b>Azure Republic</b></div>
        <div class="stat-row"><span>Income</span><b id="income">+3</b></div>
        <div class="stat-row"><span>Power</span><b id="power">20</b></div><div class="divider"></div>
        <button id="autoExpand" class="action" type="button">▶ Auto expand</button>
      </aside>
      <div id="message" role="status" aria-live="polite"></div>
    </main>`;

  const canvas = document.getElementById('map');
  const ctx = canvas.getContext('2d');
  const COLORS = ['#54aee8','#dc735f','#dfc15f','#69b980','#a27bd1','#e58bba','#71bfc1','#b59672'];
  const SIZE = 10;
  let cols = 0, rows = 0, cells = [], gold = 100, population = 20, army = 20, owned = 0, autoExpand = false, tick = 0;

  function seededNoise(seed) { const n = Math.sin(seed * 999) * 10000; return n - Math.floor(n); }
  function getCell(x,y) { if (x<0||y<0||x>=cols||y>=rows) return null; return cells[y*cols+x]; }
  function getNeighbors(x,y) { return [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]].map(([dx,dy])=>getCell(x+dx,y+dy)).filter(Boolean); }
  function countOwned(owner) { return cells.reduce((sum,c)=>sum+(c.land&&c.owner===owner?1:0),0); }

  function generateMap() {
    cells=[];
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) {
      const nx=x/cols-.5, ny=y/rows-.5;
      const continent=Math.sqrt(nx*nx*1.2+ny*ny*2.7);
      const land=continent<.52+(seededNoise(x*.73+y*9.31)-.5)*.16;
      cells.push({x,y,land,owner:-1,troops:0});
    }
    const homeX=Math.floor(cols*.30),homeY=Math.floor(rows*.43);
    for(let i=0;i<18;i++) {
      const angle=i*2.399,radius=i<6?2:4;
      const c=getCell(homeX+Math.round(Math.cos(angle)*radius),homeY+Math.round(Math.sin(angle)*radius));
      if(c&&c.land){c.owner=0;c.troops=10;}
    }
    const home=getCell(homeX,homeY);if(home){home.land=true;home.owner=0;home.troops=20;}
    for(let n=1;n<8;n++) {
      let seed=null;
      for(let tries=0;tries<1000;tries++){const c=cells[Math.floor(Math.random()*cells.length)];if(c.land&&c.owner===-1){seed=c;break;}}
      if(!seed)continue;
      seed.owner=n;seed.troops=8;
      for(let i=0;i<11;i++){const ns=getNeighbors(seed.x,seed.y).filter(c=>c.land&&c.owner===-1);if(!ns.length)break;const c=ns[Math.floor(Math.random()*ns.length)];c.owner=n;c.troops=5+Math.floor(Math.random()*7);}
    }
    owned=countOwned(0);updateUI();draw();
  }
  function draw() {
    ctx.clearRect(0,0,innerWidth,innerHeight);ctx.fillStyle='#08141a';ctx.fillRect(0,0,innerWidth,innerHeight);
    for(const c of cells){ctx.fillStyle=!c.land?'#0a1e28':c.owner>=0?COLORS[c.owner]:'#5d6b65';ctx.fillRect(c.x*SIZE,c.y*SIZE,SIZE+.15,SIZE+.15);}
    ctx.strokeStyle='rgba(210,235,245,.14)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(innerWidth*.30,innerHeight*.43,34,0,Math.PI*2);ctx.stroke();
  }
  function updateUI() {
    document.getElementById('gold').textContent=Math.floor(gold);
    document.getElementById('population').textContent=population;
    document.getElementById('army').textContent=army;
    document.getElementById('territoryCount').textContent=`${owned} / ${cells.filter(c=>c.land).length}`;
    document.getElementById('income').textContent=`+${3+owned}`;
    document.getElementById('power').textContent=army;
  }
  function showMessage(text) {
    const el=document.getElementById('message');el.textContent=text;el.classList.add('visible');
    clearTimeout(showMessage.timer);showMessage.timer=setTimeout(()=>el.classList.remove('visible'),1400);
  }
  function cellFromPointer(event) { const rect=canvas.getBoundingClientRect();return getCell(Math.floor((event.clientX-rect.left)/SIZE),Math.floor((event.clientY-rect.top)/SIZE)); }

  canvas.addEventListener('click',event=>{
    const target=cellFromPointer(event);if(!target||!target.land)return;
    if(target.owner===0){showMessage('Friendly territory');return;}
    const troops=Number(document.getElementById('troops').value);
    if(army<troops){showMessage('Not enough troops');return;}
    army-=troops;
    if(target.owner===-1||troops>target.troops){const previous=target.owner;target.owner=0;target.troops=troops;if(previous>=0)gold+=15;population++;owned=countOwned(0);showMessage('Territory captured');}
    else {target.troops=Math.max(1,target.troops-troops);showMessage('Attack repelled');}
    updateUI();draw();
  });
  document.getElementById('troops').addEventListener('input',event=>{document.getElementById('troopValue').textContent=`${event.target.value} troops`;});
  document.getElementById('newGame').addEventListener('click',()=>{gold=100;population=20;army=20;tick=0;autoExpand=false;document.getElementById('autoExpand').classList.remove('active');generateMap();showMessage('New world generated');});
  document.getElementById('autoExpand').addEventListener('click',event=>{autoExpand=!autoExpand;event.currentTarget.classList.toggle('active',autoExpand);showMessage(autoExpand?'Auto expansion enabled':'Auto expansion disabled');});

  setInterval(()=>{
    tick++;gold+=3+owned;population++;army++;
    if(autoExpand&&tick%2===0){const borders=[];for(const c of cells)if(c.owner===0)for(const n of getNeighbors(c.x,c.y))if(n.land&&n.owner!==0)borders.push(n);
      if(borders.length&&army>=5){const target=borders[Math.floor(Math.random()*borders.length)];army-=5;if(target.owner===-1||5>target.troops){target.owner=0;target.troops=5;owned=countOwned(0);}}}
    if(tick%5===0)for(const c of cells)if(c.owner>0&&Math.random()<.018){c.troops=Math.min(c.troops+1,30);const target=getNeighbors(c.x,c.y).find(n=>n.land&&n.owner===-1);if(target){target.owner=c.owner;target.troops=3;}}
    updateUI();draw();
  },1000);

  function resize(){const dpr=window.devicePixelRatio||1;canvas.width=innerWidth*dpr;canvas.height=innerHeight*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);cols=Math.ceil(innerWidth/SIZE);rows=Math.ceil(innerHeight/SIZE);generateMap();}
  window.addEventListener('resize',resize);resize();
})();
