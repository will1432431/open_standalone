const canvas = document.getElementById('map');
const ctx = canvas.getContext('2d');

const COLORS = ['#54aee8', '#dc735f', '#dfc15f', '#69b980', '#a27bd1', '#e58bba', '#71bfc1', '#b59672'];
const SIZE = 10;
let cols = 0;
let rows = 0;
let cells = [];
let gold = 100;
let population = 20;
let army = 20;
let owned = 0;
let selected = null;
let autoExpand = false;
let tick = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cols = Math.ceil(innerWidth / SIZE);
  rows = Math.ceil(innerHeight / SIZE);
  generateMap();
}

function randomSeed(seed) {
  let x = Math.sin(seed * 999) * 10000;
  return x - Math.floor(x);
}

function generateMap() {
  cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const nx = x / cols - 0.5;
      const ny = y / rows - 0.5;
      const continent = Math.sqrt(nx * nx * 1.2 + ny * ny * 2.7);
      const noise = randomSeed(x * 0.73 + y * 9.31);
      const isLand = continent < 0.52 + (noise - 0.5) * 0.16;
      cells.push({ x, y, land: isLand, owner: -1, troops: 0 });
    }
  }

  const homeX = Math.floor(cols * 0.30);
  const homeY = Math.floor(rows * 0.43);
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.399;
    const radius = i < 6 ? 2 : 4;
    const x = homeX + Math.round(Math.cos(angle) * radius);
    const y = homeY + Math.round(Math.sin(angle) * radius);
    const cell = getCell(x, y);
    if (cell && cell.land) { cell.owner = 0; cell.troops = 10; }
  }
  const home = getCell(homeX, homeY);
  if (home) { home.owner = 0; home.troops = 20; }

  for (let n = 1; n < 8; n++) {
    let start = 0;
    let tries = 0;
    do { start = Math.floor(Math.random() * cells.length); tries++; }
    while ((!cells[start].land || cells[start].owner !== -1) && tries < 500);
    const seed = cells[start];
    if (seed && seed.land) {
      seed.owner = n;
      seed.troops = 8;
      for (let i = 1; i < 12; i++) {
        const neighbors = getNeighbors(seed.x, seed.y);
        const target = neighbors[Math.floor(Math.random() * neighbors.length)];
        if (target && target.land && target.owner === -1) {
          target.owner = n;
          target.troops = 5 + Math.floor(Math.random() * 7);
        }
      }
    }
  }
  owned = countOwned(0);
  updateUI();
  draw();
}

function getCell(x, y) {
  if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
  return cells[y * cols + x];
}

function getNeighbors(x, y) {
  return [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]].map(([dx,dy]) => getCell(x+dx,y+dy)).filter(Boolean);
}

function countOwned(owner) {
  return cells.reduce((sum, c) => sum + (c.land && c.owner === owner ? 1 : 0), 0);
}

function draw() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  ctx.fillStyle = '#08141a';
  ctx.fillRect(0, 0, innerWidth, innerHeight);

  for (const c of cells) {
    if (!c.land) {
      ctx.fillStyle = '#0a1e28';
    } else if (c.owner >= 0) {
      ctx.fillStyle = COLORS[c.owner];
    } else {
      ctx.fillStyle = '#5d6b65';
    }
    ctx.fillRect(c.x * SIZE, c.y * SIZE, SIZE + 0.15, SIZE + 0.15);
  }

  ctx.strokeStyle = 'rgba(210, 235, 245, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(innerWidth * 0.3, innerHeight * 0.43, 34, 0, Math.PI * 2);
  ctx.stroke();
}

function updateUI() {
  document.getElementById('gold').textContent = Math.floor(gold);
  document.getElementById('population').textContent = population;
  document.getElementById('army').textContent = army;
  document.getElementById('territoryCount').textContent = `${owned} / ${cells.filter(c => c.land).length}`;
  document.getElementById('income').textContent = `+${3 + owned}`;
  document.getElementById('power').textContent = army;
}

canvas.addEventListener('mousemove', event => {
  const x = Math.floor(event.offsetX / SIZE);
  const y = Math.floor(event.offsetY / SIZE);
  selected = getCell(x, y);
});

canvas.addEventListener('click', event => {
  const x = Math.floor(event.offsetX / SIZE);
  const y = Math.floor(event.offsetY / SIZE);
  const target = getCell(x, y);
  if (!target || !target.land) return;

  if (target.owner === 0) {
    showMessage('Friendly territory');
    return;
  }
  const troops = Number(document.getElementById('troops').value);
  if (army < troops) {
    showMessage('Not enough troops');
    return;
  }
  army -= troops;
  if (troops > target.troops || target.owner === -1) {
    if (target.owner === 0) return;
    const previous = target.owner;
    target.owner = 0;
    target.troops = troops;
    if (previous >= 0) gold += 15;
    population += 1;
    owned = countOwned(0);
    showMessage('Territory captured');
  } else {
    target.troops = Math.max(1, target.troops - troops);
    showMessage('Attack repelled');
  }
  updateUI();
  draw();
});

function showMessage(text) {
  const message = document.getElementById('message');
  message.textContent = text;
  message.classList.add('visible');
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => message.classList.remove('visible'), 1300);
}

document.getElementById('troops').addEventListener('input', event => {
  document.getElementById('troopValue').textContent = `${event.target.value} troops`;
});

document.getElementById('newGame').addEventListener('click', () => {
  gold = 100; population = 20; army = 20; tick = 0; autoExpand = false;
  document.getElementById('autoExpand').classList.remove('active');
  generateMap();
  showMessage('New world generated');
});

document.getElementById('autoExpand').addEventListener('click', event => {
  autoExpand = !autoExpand;
  event.currentTarget.classList.toggle('active', autoExpand);
  showMessage(autoExpand ? 'Auto expansion enabled' : 'Auto expansion disabled');
});

setInterval(() => {
  tick++;
  gold += 3 + owned;
  population += 1;
  army += 1;

  if (autoExpand && tick % 2 === 0) {
    const borders = [];
    for (const c of cells) {
      if (c.owner === 0) {
        for (const n of getNeighbors(c.x, c.y)) {
          if (n.land && n.owner !== 0) borders.push(n);
        }
      }
    }
    if (borders.length && army >= 5) {
      const target = borders[Math.floor(Math.random() * borders.length)];
      army -= 5;
      if (target.owner === -1 || 5 > target.troops) {
        target.owner = 0;
        target.troops = 5;
        owned = countOwned(0);
      }
    }
  }

  if (tick % 5 === 0) {
    for (const c of cells) {
      if (c.owner > 0 && Math.random() < 0.018) {
        c.troops = Math.min(c.troops + 1, 30);
        const neighbors = getNeighbors(c.x, c.y);
        const target = neighbors.find(n => n.land && n.owner === -1);
        if (target) { target.owner = c.owner; target.troops = 3; }
      }
    }
  }
  updateUI();
  draw();
}, 1000);

window.addEventListener('resize', resize);
resize();
