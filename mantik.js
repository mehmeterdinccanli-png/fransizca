// Sayı çevirisi ve metin temizleme (arayüzden bağımsız)
(function (g) {
  'use strict';

  // ---------- Fransızca sayılar ----------
  const U = 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize'.split(' ');
  const ONLAR = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };

  function lt100(n) {
    if (n < 17) return U[n];
    if (n < 20) return 'dix-' + U[n - 10];
    const t = Math.floor(n / 10), u = n % 10;
    if (t === 7) return n === 71 ? 'soixante et onze' : 'soixante-' + lt100(n - 60);
    if (t === 8) return u === 0 ? 'quatre-vingts' : 'quatre-vingt-' + U[u];
    if (t === 9) return 'quatre-vingt-' + lt100(n - 80);
    if (u === 0) return ONLAR[t];
    if (u === 1) return ONLAR[t] + ' et un';
    return ONLAR[t] + '-' + U[u];
  }

  function frNum(n) {
    if (n === 1000) return 'mille';
    const h = Math.floor(n / 100), r = n % 100;
    if (h === 0) return lt100(r);
    const yuz = h === 1 ? 'cent' : U[h] + (r === 0 ? ' cents' : ' cent');
    return r === 0 ? yuz : yuz + ' ' + lt100(r);
  }

  // ---------- Türkçe sayılar ----------
  const TB = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  const TO = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

  function trNum(n) {
    if (n === 0) return 'sıfır';
    if (n === 1000) return 'bin';
    const h = Math.floor(n / 100), o = Math.floor((n % 100) / 10), b = n % 10, p = [];
    if (h) p.push(h === 1 ? 'yüz' : TB[h] + ' yüz');
    if (o) p.push(TO[o]);
    if (b) p.push(TB[b]);
    return p.join(' ');
  }

  // ---------- Metin temizleme ----------
  // "l'œil (e)" -> "l'œil",  "né(e)" -> "né",  "jour ↔ nuit" -> "jour, nuit"
  function temizFr(s) {
    return s.replace(/\s*\([^)]*\)/g, '').replace(/\s*↔\s*/g, ', ').trim();
  }

  const Mantik = { frNum, trNum, temizFr };
  g.Mantik = Mantik;
  if (typeof module !== 'undefined') module.exports = Mantik;
})(typeof window !== 'undefined' ? window : globalThis);
