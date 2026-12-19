// Unica funzione del quiz: domande, invio risposte, classifica.
// Le risposte giuste restano sul server (questions.json), il telefono non le vede prima di aver finito.
const data = require('../questions.json');

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = 'quiz-dalyla:scores';
const memory = (globalThis.__quizMemory ||= new Map()); // solo per le prove in locale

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
  if (!URL_) return [...memory.values()];
  const flat = (await redis(['HGETALL', KEY])) || [];
  const out = [];
  for (let i = 1; i < flat.length; i += 2) out.push(JSON.parse(flat[i]));
  return out;
}

async function saveScore(id, entry) {
  if (!URL_) { if (!memory.has(id)) memory.set(id, entry); return memory.get(id); }
  const created = await redis(['HSETNX', KEY, id, JSON.stringify(entry)]);
  return created ? entry : JSON.parse(await redis(['HGET', KEY, id]));
}

const scored = data.questions.filter((q) => Number.isInteger(q.correct)).length;

function board(scores) {
  return scores
    .sort((a, b) => b.score - a.score || a.time - b.time || a.at - b.at)
    .map(({ name, score, time }) => ({ name, score, time }));
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET' && req.query.a === 'questions') {
      return res.status(200).json({
        title: data.title,
        questions: data.questions.map(({ q, options }) => ({ q, options })),
      });
    }
    if (req.method === 'GET' && req.query.a === 'board') {
      return res.status(200).json({ total: scored, stored: !!URL_, board: board(await allScores()) });
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      const id = String(b.id || '').slice(0, 64);
      const answers = Array.isArray(b.answers) ? b.answers : [];
      if (!name || !/^[\w-]{8,64}$/.test(id)) return res.status(400).json({ error: 'Dati mancanti' });
      let score = 0;
      data.questions.forEach((q, i) => { if (Number.isInteger(q.correct) && answers[i] === q.correct) score++; });
      const time = Math.max(0, Math.min(36000, Math.round(Number(b.time) || 0)));
      const saved = await saveScore(id, { name, score, time, at: Date.now() });
      return res.status(200).json({
        name: saved.name, score: saved.score, time: saved.time, total: scored,
        correct: data.questions.map((q) => q.correct),
        board: board(await allScores()),
      });
    }
    if (req.method === 'DELETE') { // azzera la classifica: /api/quiz?key=ADMIN_KEY
      if (!process.env.ADMIN_KEY || req.query.key !== process.env.ADMIN_KEY) return res.status(403).json({ error: 'No' });
      if (URL_) await redis(['DEL', KEY]); else memory.clear();
      return res.status(200).json({ ok: true });
    }
    res.status(404).json({ error: 'Non trovato' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Errore del server, riprova' });
  }
};
