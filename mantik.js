// Sayı çevirisi ve telaffuz karşılaştırma mantığı (arayüzden bağımsız)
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
  // "l'œil (e)" -> "l'œil",  "né(e)" -> "né"
  function temizFr(s) {
    return s.replace(/\s*\([^)]*\)/g, '').trim();
  }

  function normalize(s) {
    s = s.toLowerCase().replace(/[’`´]/g, "'").replace(/œ/g, 'oe').replace(/æ/g, 'ae');
    s = s.replace(/(\d)[\s  .](?=\d{3}\b)/g, '$1');  // "1 000" -> "1000"
    // Tanıyıcı sayıları rakamla yazabilir: "J'ai 30 ans" -> "j'ai trente ans"
    s = s.replace(/\d+/g, d => {
      const n = parseInt(d, 10);
      return n >= 0 && n <= 1000 ? ' ' + frNum(n) + ' ' : d;
    });
    s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return s.replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // Kaba Fransızca ses anahtarı: okunmayan son harfler ve eş sesli yazımlar birleşir
  // (ör. vert / verre / vers, pain / pin değil). Tanıyıcının eş sesli kelime seçmesini tolere eder.
  function fonetik(s) {
    return normalize(s).split(' ').map(w => {
      w = w.replace(/eaux?/g, 'o').replace(/aux?$/, 'o').replace(/au/g, 'o')
        .replace(/ph/g, 'f').replace(/qu/g, 'k').replace(/ch/g, 'S').replace(/gn/g, 'N')
        .replace(/h/g, '').replace(/y/g, 'i')
        .replace(/c(?=[ei])/g, 's').replace(/c/g, 'k')
        .replace(/ai|ei/g, 'e');
      if (w.length > 1) w = w.replace(/[stdxzp]+$/, '');
      if (w.length > 2) w = w.replace(/e$/, '');
      w = w.replace(/(.)\1+/g, '$1').replace(/(er|ez|et)$/, 'e');
      return w;
    }).join('');
  }

  function benzerlik(a, b) {
    if (a === b) return 1;
    if (!a.length || !b.length) return 0;
    let onceki = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const sat = [i];
      for (let j = 1; j <= b.length; j++) {
        sat[j] = Math.min(onceki[j] + 1, sat[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      onceki = sat;
    }
    return 1 - onceki[b.length] / Math.max(a.length, b.length);
  }

  // Tanıyıcının güven puanı bunun altındaysa ("emin değilim") yanlış sayılır
  const MIN_GUVEN = 0.7;

  // hedef: doğru Fransızca metin; duyulan: tanıyıcının İLK tahmini;
  // guven: tanıyıcının güven puanı (0–1). Bazı cihazlar 0/undefined verir, o zaman yok sayılır.
  function kontrol(hedef, duyulan, guven) {
    const hn = normalize(temizFr(hedef));
    const dn = normalize(duyulan || '');
    const kelimeSayisi = hn.split(' ').length;
    let skor;
    if (hn.replace(/ /g, '') === dn.replace(/ /g, '')) skor = 1;
    // Aynı okunan farklı yazımlar (vert / verre / vers): tanıyıcı yazımı seçemez, doğru sayılır
    else if (fonetik(hn) === fonetik(dn)) skor = 1;
    else skor = benzerlik(hn.replace(/ /g, ''), dn.replace(/ /g, ''));

    // Kelimelerde tam eşleşme şart; uzun cümlelerde çok küçük yazım farkına izin var
    const esik = kelimeSayisi <= 3 ? 1 : 0.92;
    const guvenVar = typeof guven === 'number' && guven > 0;
    if (guvenVar && guven < MIN_GUVEN) return { dogru: false, skor, sebep: 'emin-degil' };
    return { dogru: skor >= esik, skor, sebep: skor >= esik ? '' : 'farkli' };
  }

  const Mantik = { frNum, trNum, temizFr, normalize, fonetik, benzerlik, kontrol };
  g.Mantik = Mantik;
  if (typeof module !== 'undefined') module.exports = Mantik;
})(typeof window !== 'undefined' ? window : globalThis);
