// Solo per provare in locale: node dev-server.js
const http = require('http'), fs = require('fs'), path = require('path');
const handler = require('./api/quiz.js');
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/api/quiz') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      req.query = Object.fromEntries(u.searchParams);
      req.body = body ? JSON.parse(body) : undefined;
      res.status = (c) => ((res.statusCode = c), res);
      res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
      handler(req, res);
    });
    return;
  }
  if (u.pathname === '/logo.webp') { res.setHeader('Content-Type', 'image/webp'); return res.end(fs.readFileSync(path.join(__dirname, 'logo.webp'))); }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
}).listen(3000, () => console.log('http://localhost:3000'));
