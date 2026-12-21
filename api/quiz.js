// Unica funzione del quiz: domande, invio risposte, classifica.
// Risposte giuste e classifica restano sul server finché le organizzatrici non la svelano.
const data = require('../questions.json');

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = 'quiz-dalyla:scores';
const PUB = 'quiz-dalyla:public';
const memory = (globalThis.__quizMemory ||= { scores: new Map(), pub: false }); // solo per le prove in locale

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error('storage ' + r.status);
  return (await r.json()).result;
}

async function allScores() {
  if (!URL_) return [...memory.scores.values()];
  const flat = (await redis(['HGETALL', KEY])) || [];
  const out = [];
  for (let i = 1; i < flat.length; i += 2) out.push(JSON.parse(flat[i]));
  return out;
}
async function getScore(id) {
  if (!URL_) return memory.scores.get(id) || null;
  const v = await redis(['HGET', KEY, id]);
  return v ? JSON.parse(v) : null;
}
async function saveScore(id, entry) {
  if (!URL_) { if (!memory.scores.has(id)) memory.scores.set(id, entry); return memory.scores.get(id); }
  const created = await redis(['HSETNX', KEY, id, JSON.stringify(entry)]);
  return created ? entry : getScore(id);
}
async function isPublic() {
  if (!URL_) return memory.pub;
  return (await redis(['GET', PUB])) === '1';
}
async function setPublic(v) {
  if (!URL_) { memory.pub = v; return; }
  await redis(['SET', PUB, v ? '1' : '0']);
}

const total = data.questions.filter((q) => Number.isInteger(q.correct)).length;
const correct = data.questions.map((q) => q.correct);
const isAdmin = (key) => !!process.env.ADMIN_KEY && key === process.env.ADMIN_KEY;

// Il giocatore vede subito punteggio e giuste/sbagliate; le risposte giuste solo a classifica svelata.
async function result(s) {
  const out = { score: s.score, time: s.time, total, marks: s.marks || null };
  if (await isPublic()) out.correct = correct;
  return out;
}

function board(scores) {
  return scores
    .sort((a, b) => b.score - a.score || a.time - b.time || a.at - b.at)
    .map(({ name, score, time }) => ({ name, score, time }));
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const a = req.query.a;
    const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const admin = isAdmin(req.query.key || b.key);

    if (req.method === 'GET' && a === 'questions') {
      return res.status(200).json({ title: data.title, questions: data.questions.map(({ q, options }) => ({ q, options })) });
    }
    if (req.method === 'GET' && a === 'board') {
      if (req.query.key && !admin) return res.status(403).json({ error: 'Parola chiave sbagliata' });
      const pub = await isPublic();
      if (!pub && !admin) return res.status(200).json({ hidden: true });
      return res.status(200).json({ total, public: pub, stored: !!URL_, board: board(await allScores()) });
    }
    if (req.method === 'GET' && a === 'me') {
      const s = await getScore(String(req.query.id || ''));
      if (!s) return res.status(404).json({ error: 'Non trovato' });
      return res.status(200).json(await result(s));
    }
    if (req.method === 'POST' && a === 'public') {
      if (!admin) return res.status(403).json({ error: 'Parola chiave sbagliata' });
      await setPublic(!!b.value);
      return res.status(200).json({ public: !!b.value });
    }
    if (req.method === 'POST') {
      const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      const id = String(b.id || '').slice(0, 64);
      const answers = Array.isArray(b.answers) ? b.answers : [];
      if (!name || !/^[\w-]{8,64}$/.test(id)) return res.status(400).json({ error: 'Dati mancanti' });
      // marks: per ogni domanda "1" giusta, "0" sbagliata, "-" non valutata
      const marks = correct.map((c, i) => (Number.isInteger(c) ? (answers[i] === c ? '1' : '0') : '-')).join('');
      const score = marks.split('1').length - 1;
      const time = Math.max(0, Math.min(36000, Math.round(Number(b.time) || 0)));
      const s = await saveScore(id, { name, score, time, marks, at: Date.now() });
      return res.status(200).json(await result(s));
    }
    if (req.method === 'DELETE') { // azzera la classifica
      if (!admin) return res.status(403).json({ error: 'Parola chiave sbagliata' });
      if (URL_) await redis(['DEL', KEY]); else memory.scores.clear();
      return res.status(200).json({ ok: true });
    }
    res.status(404).json({ error: 'Non trovato' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Errore del server, riprova' });
  }
};
