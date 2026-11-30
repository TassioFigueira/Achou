// Prova de Conceito - Achou!  (Node 22, node:sqlite)
import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync(':memory:');
db.exec(`CREATE TABLE item(id INTEGER PRIMARY KEY, tipo TEXT, categoria TEXT, titulo TEXT,
  descricao TEXT, local TEXT, data TEXT, foto TEXT, status TEXT DEFAULT 'aberto');
 CREATE VIRTUAL TABLE busca USING fts5(titulo, descricao, content='item', content_rowid='id');
 CREATE INDEX ix_item ON item(tipo,categoria,local);`);

// ---- dados sintéticos (seed fixo) ----
let s = 42; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = a => a[Math.floor(rnd() * a.length)];
const cats = { mochila:['preta','azul','cinza','vermelha'], garrafa:['térmica','de aço','plástica','rosa'],
  chaveiro:['com chaves','de borracha','com pingente','de metal'], fone:['bluetooth','com fio','branco','preto'],
  carteira:['de couro','marrom','preta','com documentos'], caderno:['espiral','capa dura','verde','universitário'],
  calculadora:['científica','HP','Casio','cinza'], casaco:['jeans','de moletom','azul-marinho','cinza'] };
const locais = ['Bloco A','Bloco B','Biblioteca','Cantina','Estacionamento','Laboratório 1','Quadra'];
const sin = { 'perdi':'esqueci', 'com':'contendo' };
const mk = (cat, attrs, local, dia, tipo) => ({ tipo, categoria:cat,
  titulo: `${cat} ${attrs[0]}`, descricao: `${cat} ${attrs.join(' ')} ${tipo==='perdido'?'esquecida':'encontrada'} perto do ${local}`,
  local, data:`2026-11-${String(dia).padStart(2,'0')}`, foto:`uploads/${cat}_${dia}.jpg` });
const ins = db.prepare('INSERT INTO item(tipo,categoria,titulo,descricao,local,data,foto) VALUES(?,?,?,?,?,?,?)');
const par = [];
const t0 = performance.now();
for (let i = 0; i < 60; i++) {
  const cat = pick(Object.keys(cats)); const a = [pick(cats[cat]), pick(cats[cat])];
  const l = pick(locais); const d = 1 + Math.floor(rnd()*5);
  const p = mk(cat, a, l, d, 'perdido');
  // o item encontrado correspondente descreve com 1 atributo igual e pode variar o local
  const f = mk(cat, [a[0], pick(cats[cat])], rnd() < .8 ? l : pick(locais), d + Math.floor(rnd()*3), 'encontrado');
  const idP = Number(ins.run(p.tipo,p.categoria,p.titulo,p.descricao,p.local,p.data,p.foto).lastInsertRowid);
  const idF = Number(ins.run(f.tipo,f.categoria,f.titulo,f.descricao,f.local,f.data,f.foto).lastInsertRowid);
  par.push([idP, idF]);
}
for (let i = 0; i < 80; i++) { // itens sem par (ruído)
  const cat = pick(Object.keys(cats));
  const x = mk(cat, [pick(cats[cat]), pick(cats[cat])], pick(locais), 1+Math.floor(rnd()*20), rnd()<.5?'perdido':'encontrado');
  ins.run(x.tipo,x.categoria,x.titulo,x.descricao,x.local,x.data,x.foto);
}
db.exec(`INSERT INTO busca(rowid,titulo,descricao) SELECT id,titulo,descricao FROM item`);
const total = db.prepare('SELECT COUNT(*) n FROM item').get().n;
console.log(`H1 cadastro: ${total} itens (com caminho de foto) inseridos em ${(performance.now()-t0).toFixed(1)} ms`);

// ---- H2: busca textual + filtros ----
const q = db.prepare(`SELECT i.id FROM busca JOIN item i ON i.id=busca.rowid
  WHERE busca MATCH ? AND i.tipo='encontrado' AND i.local=? ORDER BY rank LIMIT 10`);
const t1 = performance.now(); let n = 0;
for (let k = 0; k < 500; k++) { n += q.all('mochila', pick(locais)).length; }
console.log(`H2 busca: 500 consultas FTS5+filtro em ${(performance.now()-t1).toFixed(1)} ms (média ${((performance.now()-t1)/500).toFixed(3)} ms)`);

// ---- H3: sugestão de correspondência ----
const norm = t => new Set(t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').split(/\W+/).filter(w => w.length > 2 && !['perto','esquecida','encontrada'].includes(w)));
const jac = (a,b) => { const i=[...a].filter(x=>b.has(x)).length; return i/(a.size+b.size-i||1); };
const dias = (a,b) => Math.abs((new Date(a)-new Date(b))/864e5);
const score = (p,f) => 0.5*jac(norm(p.descricao),norm(f.descricao)) + 0.2*(p.categoria===f.categoria) + 0.2*(p.local===f.local) + 0.1*(dias(p.data,f.data)<=7);
const get = db.prepare('SELECT * FROM item WHERE id=?'); const enc = db.prepare("SELECT * FROM item WHERE tipo='encontrado' AND categoria=?");
let top1 = 0, top3 = 0; const t2 = performance.now();
for (const [idP, idF] of par) {
  const p = get.get(idP);
  const r = enc.all(p.categoria).map(f => [f.id, score(p,f)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  if (r[0] === idF) top1++; if (r.slice(0,3).includes(idF)) top3++;
}
console.log(`H3 correspondência: ${par.length} pares | top-1 ${(100*top1/par.length).toFixed(1)}% | top-3 ${(100*top3/par.length).toFixed(1)}% | ${(performance.now()-t2).toFixed(1)} ms`);
