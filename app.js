(function () {
  'use strict';
  const { frNum, trNum, temizFr } = window.Mantik;
  const SETLER = window.KELIME_SETLERI;
  const GRUPLAR = window.CUMLE_GRUPLARI;
  const SORULAR = window.SORU_GRUPLARI || [];
  const FIILLER = window.FIIL_GRUPLARI || [];
  const TANITIM = window.TANITIM_GRUPLARI || [];
  const ZITLAR = window.ZIT_GRUPLARI || [];

  // Çekim satırları: [ekranda, sesli]  ör. ["il/elle parle", "il parle"]
  const ZAMIR = [['je', 'je'], ['tu', 'tu'], ['il/elle', 'il'], ['nous', 'nous'], ['vous', 'vous'], ['ils/elles', 'ils']];
  const cekimSatirlari = cekim => cekim.map((f, j) => {
    const [g, s] = ZAMIR[j];
    if (j === 0 && /^[aeiouyhâàéèêîïôûœ]/i.test(f)) return ["j'" + f, "j'" + f];
    return [g + ' ' + f, s + ' ' + f];
  });

  const ALISTIRMA_KILIDI = 60;   // alıştırmanın açılması için hafızadaki en az öğe
  const SORU_SAYISI = 20;

  const app = document.getElementById('app');
  const baslik = document.getElementById('baslik');
  const geri = document.getElementById('geri');
  const bildirimEl = document.getElementById('bildirim');

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // "l'œil (e)" -> l'œil <small>(e)</small>
  const frHtml = s => esc(s).replace(/\(([^)]*)\)/g, '<small>($1)</small>');

  // ---------- Bildirim ----------
  let bildirimZaman;
  function bildir(mesaj) {
    bildirimEl.textContent = mesaj;
    bildirimEl.hidden = false;
    clearTimeout(bildirimZaman);
    bildirimZaman = setTimeout(() => { bildirimEl.hidden = true; }, 3500);
  }

  // ---------- Hafıza ----------
  // hafiza[id] = { d: doğru sayısı, y: yanlış sayısı, sd: son deneme doğru mu, son: zaman, dn: dinleme sayısı }
  // id: k<set>-<sıra> (kelime), c<grup>-<sıra> (cümle), q<grup>-<sıra> (soru kelimesi), f<grup>-<sıra> (fiil), t<grup>-<sıra> (tanıtım), z<grup>-<sıra> (zıt çift), s<sayı> (sayı)
  const HAFIZA = 'fkh-hafiza';
  const GECMIS = 'fkh-gecmis';
  const oku_ = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const yaz_ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* yoksay */ } };

  const hafiza = oku_(HAFIZA) || {};
  const gecmis = oku_(GECMIS) || [];

  // Eski sürümün ✓/✗ kayıtlarını hafızaya taşı
  const eski = oku_('fkh-sonuclar');
  if (eski) {
    for (const k in eski) if (!hafiza[k]) hafiza[k] = { d: eski[k] ? 1 : 0, y: eski[k] ? 0 : 1, sd: eski[k], son: Date.now() };
    yaz_(HAFIZA, hafiza);
    try { localStorage.removeItem('fkh-sonuclar'); } catch (e) { /* yoksay */ }
  }

  // Yüz seti (11) İnsan bedeni setinin (10) devamına eklendi: eski kayıtları taşı
  let tasindi = false;
  for (let i = 0; i < 12; i++) {
    const e = 'k11-' + i, y = 'k10-' + (12 + i);
    if (!hafiza[e]) continue;
    if (!hafiza[y]) hafiza[y] = hafiza[e];
    delete hafiza[e];
    tasindi = true;
  }
  if (tasindi) yaz_(HAFIZA, hafiza);

  function denemeKaydet(id, dogru) {
    const h = hafiza[id] || (hafiza[id] = { d: 0, y: 0 });
    if (dogru) h.d++; else h.y++;
    h.sd = dogru;
    h.son = Date.now();
    yaz_(HAFIZA, hafiza);
  }
  function dinlemeKaydet(id) {
    const h = hafiza[id] || (hafiza[id] = { d: 0, y: 0 });
    h.dn = (h.dn || 0) + 1;
    h.son = Date.now();
    yaz_(HAFIZA, hafiza);
  }
  const sonDurum = id => (hafiza[id] ? hafiza[id].sd : undefined);
  function dogruSayisi(onek, adet) {
    let n = 0;
    for (let i = 0; i < adet; i++) if (sonDurum(onek + i) === true) n++;
    return n;
  }

  function ogeBul(id) {
    let m;
    if ((m = /^k(\d+)-(\d+)$/.exec(id))) {
      const s = SETLER.find(x => x.id === +m[1]);
      const o = s && s.kelimeler[+m[2]];
      return o && { id, tur: 'Kelime', fr: o.fr, haller: o.haller, tr: o.tr, trSoz: o.tr, konu: s.baslik };
    }
    if ((m = /^c(\d+)-(\d+)$/.exec(id))) {
      const g = GRUPLAR.find(x => x.id === +m[1]);
      const o = g && g.cumleler[+m[2]];
      return o && { id, tur: 'Cümle', fr: o.fr, tr: o.tr, trSoz: o.tr, konu: g.baslik };
    }
    if ((m = /^q(\d+)-(\d+)$/.exec(id))) {
      const g = SORULAR.find(x => x.id === +m[1]);
      const o = g && g.ogeler[+m[2]];
      return o && { id, tur: 'Soru', fr: o.fr, tr: o.tr, trSoz: o.tr, konu: g.baslik };
    }
    if ((m = /^f(\d+)-(\d+)$/.exec(id))) {
      const g = FIILLER.find(x => x.id === +m[1]);
      const o = g && g.ogeler[+m[2]];
      return o && { id, tur: 'Fiil', fr: o.fr, tr: o.tr, trSoz: o.tr, konu: g.baslik };
    }
    if ((m = /^t(\d+)-(\d+)$/.exec(id))) {
      const g = TANITIM.find(x => x.id === +m[1]);
      const o = g && g.ogeler[+m[2]];
      return o && { id, tur: 'Tanıtım', fr: o.fr, tr: o.tr, trSoz: o.tr, konu: g.baslik };
    }
    if ((m = /^z(\d+)-(\d+)$/.exec(id))) {
      const g = ZITLAR.find(x => x.id === +m[1]);
      const o = g && g.ogeler[+m[2]];
      return o && { id, tur: 'Zıt', fr: o.fr, haller: o.haller, tr: o.tr, trSoz: o.tr, konu: g.baslik };
    }
    if ((m = /^s(\d+)$/.exec(id))) {
      const n = +m[1];
      return n >= 1 && n <= 1000 && { id, tur: 'Sayı', fr: frNum(n), tr: String(n), trSoz: trNum(n), konu: '1–1000' };
    }
    return null;
  }
  const hafizaOgeleri = () => Object.keys(hafiza).map(ogeBul).filter(Boolean);

  // ---------- Sesli okuma ----------
  const TTS = 'speechSynthesis' in window;
  let sesFr = null, sesTr = null, sesYuklendi = false;
  // iPhone'da "fr-FR" etiketli robotik sesler de var (Eddy, Flo, Rocko…); yabancı şiveli duyulur, en sona at
  const ROBOTIK = /eloquence|^(eddy|flo|grandma|grandpa|jacques|reed|rocko|sandy|shelley)\b/i;
  function frPuan(x) {
    const ad = x.name + ' ' + x.voiceURI;
    let p = 0;
    if (/^fr[-_]FR$/i.test(x.lang)) p += 10;
    if (ROBOTIK.test(x.name) || ROBOTIK.test(x.voiceURI)) p -= 100;
    if (/premium|enhanced|natural|geliştirilmiş|google/i.test(ad)) p += 5;
    if (/thomas|audrey|aur[ée]lie|marie/i.test(ad)) p += 3;
    return p;
  }
  function sesSec() {
    const v = speechSynthesis.getVoices();
    sesYuklendi = v.length > 0;
    sesFr = v.filter(x => /^fr([-_]|$)/i.test(x.lang)).sort((a, b) => frPuan(b) - frPuan(a))[0] || null;
    sesTr = v.find(x => /^tr/i.test(x.lang)) || null;
  }
  if (TTS) { sesSec(); speechSynthesis.onvoiceschanged = sesSec; }

  let calanEl = null;
  function konus(metin, dil, el, sonra) {
    if (!TTS) { bildir('Bu cihazda sesli okuma desteklenmiyor.'); return; }
    // Türkçe ses yüklü değilse Fransızca/İngilizce sesle Türkçe okutma (kulağa kötü gelir)
    if (dil === 'tr' && sesYuklendi && !sesTr) return;
    if (sonra) {
      // Bu okuma bitince sıradakini başlat (ör. önce Fransızca, sonra Türkçe)
      const u0 = konus(metin, dil, el);
      if (u0) { const eski = u0.onend; u0.onend = () => { if (eski) eski(); sonra(); }; }
      return u0;
    }
    sesSec();   // iPhone ses listesini geç yükler; her okumada güncel listeden seç
    if (dil !== 'tr' && sesYuklendi && !sesFr) {
      bildir('Telefonda Fransızca ses yok. Ayarlar → Erişilebilirlik bölümündeki sesli okuma ayarlarından Fransızca ses indir.');
      return;
    }
    speechSynthesis.cancel();
    if (calanEl) calanEl.classList.remove('caliyor');
    const u = new SpeechSynthesisUtterance(temizFr(metin));
    u.lang = dil === 'tr' ? 'tr-TR' : 'fr-FR';
    const ses = dil === 'tr' ? sesTr : sesFr;
    if (ses) u.voice = ses;
    u.rate = dil === 'tr' ? 1 : 0.85;
    if (el) {
      el.classList.add('caliyor');
      calanEl = el;
      u.onend = u.onerror = () => el.classList.remove('caliyor');
    }
    speechSynthesis.speak(u);
    return u;
  }
  const oku = (fr, el) => konus(fr, 'fr', el);

  function sonucGoster(el, dogru) {
    if (dogru === undefined) { el.className = el.className.replace(/ ?(iyi|kotu)/g, ''); el.textContent = ''; return; }
    el.classList.remove('iyi', 'kotu');
    el.classList.add(dogru ? 'iyi' : 'kotu');
    el.textContent = dogru ? '✓' : '✗';
    el.setAttribute('aria-label', dogru ? 'Doğru' : 'Yanlış');
  }

  // ---------- Ekranlar ----------
  let aktifOgeler = [];  // açık listedeki kelime/cümleler
  let aktifOnek = '';    // açık listenin hafıza öneki

  function ust(metin, geriHedef) {
    baslik.textContent = metin;
    geri.hidden = geriHedef === undefined;
    geri.dataset.hedef = geriHedef || '';
  }

  function anaSayfa() {
    ust('Fransızca Kelime Hazinesi');
    const n = hafizaOgeleri().length;
    const alt = n >= ALISTIRMA_KILIDI ? `Hafızada ${n} öğe · ${SORU_SAYISI} karışık soru` : `🔒 Açılması için ${n}/${ALISTIRMA_KILIDI} öğe çalış`;
    app.innerHTML = `
      <nav class="ana">
        <a class="ana-kart mavi" href="#/kelime">
          <span class="ana-ikon">📚</span>
          <span class="ana-yazi"><b>KELİME</b><span>${SETLER.length} set · ${SETLER.reduce((a, s) => a + s.kelimeler.length, 0)} kelime</span></span>
        </a>
        <a class="ana-kart camgobegi" href="#/zitlar">
          <span class="ana-ikon">↔️</span>
          <span class="ana-yazi"><b>ZIT KELİMELER</b><span>${ZITLAR.length} grup · ${ZITLAR.reduce((a, g) => a + g.ogeler.length, 0)} çift</span></span>
        </a>
        <a class="ana-kart beyaz" href="#/sayilar/1">
          <span class="ana-ikon">🔢</span>
          <span class="ana-yazi"><b>1–1000 SAYILAR</b><span>Dokun, Fransızcasını dinle</span></span>
        </a>
        <a class="ana-kart kirmizi" href="#/cumleler">
          <span class="ana-ikon">💬</span>
          <span class="ana-yazi"><b>GÜNLÜK CÜMLELER</b><span>10 grup · 100 cümle</span></span>
        </a>
        <a class="ana-kart yesil" href="#/sorular">
          <span class="ana-ikon">❓</span>
          <span class="ana-yazi"><b>SORU KELİMELERİ</b><span>Kim, nerede, kaç tane, ne kadar…</span></span>
        </a>
        <a class="ana-kart turuncu" href="#/fiiller">
          <span class="ana-ikon">🏃</span>
          <span class="ana-yazi"><b>FİİLLER VE ÇEKİMLER</b><span>3 grup · ${FIILLER.reduce((a, g) => a + g.ogeler.length, 0)} fiil</span></span>
        </a>
        <a class="ana-kart mor" href="#/tanitim">
          <span class="ana-ikon">🙋‍♂️</span>
          <span class="ana-yazi"><b>KENDİMİ TANITIYORUM</b><span>Ezber metni · ${TANITIM.reduce((a, g) => a + g.ogeler.length, 0)} cümle</span></span>
        </a>
        <a class="ana-kart lacivert" href="#/alistirma">
          <span class="ana-ikon">🎯</span>
          <span class="ana-yazi"><b>ALIŞTIRMA</b><span>${alt}</span></span>
        </a>
      </nav>`;
  }

  function grupListesi(gruplar, alan, yol, onekHarf) {
    return '<ul class="setler">' + gruplar.map((g, sira) => {
      const adet = g[alan].length;
      const d = dogruSayisi(onekHarf + g.id + '-', adet);
      return `<li><a class="set" href="#/${yol}/${g.id}">
          <span class="set-no">${sira + 1}</span>
          <span class="set-ad"><b>${esc(g.baslik)}</b><span>${esc(g.baslik_fr)}</span></span>
          <span class="set-ilerleme${d === adet ? ' tamam' : ''}">${d ? '✓ ' + d + '/' + adet : adet}</span>
        </a></li>`;
    }).join('') + '</ul>';
  }

  function ogeListesi(grup, ogeler, onek, ipucu) {
    aktifOgeler = ogeler;
    aktifOnek = onek;
    app.innerHTML = `
      <div class="set-baslik"><b>${esc(grup.baslik)}</b><span>${esc(grup.baslik_fr)}</span></div>
      <p class="ipucu">${ipucu}</p>
      <ul class="ogeler">` + ogeler.map((o, i) => `
        <li class="oge" data-i="${i}">
          <button class="dinle" data-i="${i}">
            <span class="fr">🔊 ${frHtml(o.fr)}</span>
            <span class="tr">${esc(o.tr)}</span>
          </button>
          ${o.haller ? `<div class="haller">${o.haller.map(([ad, m], j) =>
            `<button class="hal-dinle" data-i="${i}" data-j="${j}"><small>${esc(ad)}</small> ${esc(m)}</button>`).join('')}</div>` : ''}
          <div class="alt"${o.cekim || sonDurum(onek + i) !== undefined ? '' : ' hidden'}>
            ${o.cekim ? `<button class="cekim-ac" data-i="${i}">Çekim ▾</button>` : ''}
            <span class="sonuc"></span>
          </div>
          ${o.cekim ? `<div class="cekim" hidden>${cekimSatirlari(o.cekim).map(([g], j) =>
            `<button class="cekim-dinle" data-i="${i}" data-j="${j}">🔊 ${esc(g)}</button>`).join('')}</div>` : ''}
        </li>`).join('') + '</ul>';
    app.querySelectorAll('.oge').forEach(li => {
      sonucGoster(li.querySelector('.sonuc'), sonDurum(onek + li.dataset.i));
    });
  }

  function sayilar(blok) {
    blok = Math.min(10, Math.max(1, blok || 1));
    ust('1–1000 Sayılar', '');
    const bas = (blok - 1) * 100 + 1, son = blok * 100;
    let sekmeler = '';
    for (let b = 1; b <= 10; b++) {
      const a = (b - 1) * 100 + 1, z = b * 100;
      sekmeler += `<a class="sekme${b === blok ? ' secili' : ''}" href="#/sayilar/${b}">${a}–${z}</a>`;
    }
    let satirlar = '';
    for (let n = bas; n <= son; n++) {
      satirlar += `<li><button class="sayi${hafiza['s' + n] ? ' dinlendi' : ''}" data-n="${n}">
          <span class="rakam">${n}</span>
          <span class="sayi-yazi"><span class="fr">${frNum(n)}</span><span class="tr">${trNum(n)}</span></span>
          <span class="hoparlor">🔊</span>
        </button></li>`;
    }
    app.innerHTML = `<div class="sekmeler">${sekmeler}</div><ul class="sayilar">${satirlar}</ul>`;
    const secili = app.querySelector('.sekme.secili');
    if (secili) secili.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  // ---------- Alıştırma ----------
  let oyun = null;  // { sorular, i, cevaplar: [{oge, dogru}], cevaplandi }

  function alistirmaGiris() {
    ust('Alıştırma', '');
    const ogeler = hafizaOgeleri();
    const n = ogeler.length;
    const say = t => ogeler.filter(o => o.tur === t).length;
    if (n < ALISTIRMA_KILIDI) {
      const yuzde = Math.round((n / ALISTIRMA_KILIDI) * 100);
      app.innerHTML = `
        <div class="kilit">
          <div class="kilit-ikon">🔒</div>
          <b>Alıştırma ${ALISTIRMA_KILIDI} öğe çalışınca açılır</b>
          <div class="cubuk"><div style="width:${yuzde}%"></div></div>
          <p class="kilit-sayi">${n} / ${ALISTIRMA_KILIDI}</p>
          <p class="ipucu">Hafızaya giren öğeler:<br>
            • <b>Kelime</b>, <b>cümle</b>, <b>soru kelimesi</b>, <b>zıt kelime</b> ve <b>fiillerde</b> dokunup dinlediklerin<br>
            • <b>Sayılarda</b> dokunup dinlediklerin</p>
          <p class="ipucu">Şu an: ${say('Kelime')} kelime · ${say('Cümle')} cümle · ${say('Soru')} soru · ${say('Fiil')} fiil · ${say('Tanıtım')} tanıtım · ${say('Zıt')} zıt çift · ${say('Sayı')} sayı</p>
        </div>`;
      return;
    }
    const sonlar = gecmis.slice(-5).reverse().map(g => {
      const t = new Date(g.t);
      const tarih = t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      return `<li><span>${tarih}</span><b>${g.dogru}/${g.toplam}</b></li>`;
    }).join('');
    const trYok = TTS && sesYuklendi && !sesTr;
    app.innerHTML = `
      <div class="alistirma-giris">
        <p class="ipucu">Türkçesi yazılır${trYok ? '' : ' ve okunur'}, sen <b>Fransızcasını hatırlarsın</b>; cevabı açıp <b>Bildim</b> ya da <b>Bilemedim</b> dersin. Hafızandaki öğelerden karışık ${SORU_SAYISI} soru; daha önce yanlış yaptıkların daha sık gelir.</p>
        <button class="basla">▶ Alıştırmayı başlat</button>
        <div class="istatistik">
          <div><b>${n}</b><span>hafızada</span></div>
          <div><b>${say('Kelime')}</b><span>kelime</span></div>
          <div><b>${say('Sayı')}</b><span>sayı</span></div>
          <div><b>${say('Cümle')}</b><span>cümle</span></div>
        </div>
        ${sonlar ? `<h3>Son alıştırmalar</h3><ul class="gecmis">${sonlar}</ul>` : ''}
        ${trYok ? '<p class="ipucu"><small>Not: Bu cihazda Türkçe ses yüklü olmadığı için sorular yalnızca yazılı gösterilecek.</small></p>' : ''}
      </div>`;
  }

  function soruSec(adet) {
    const kalan = hafizaOgeleri();
    // Yanlış oranı yüksek ve son denemesi yanlış olanlar daha sık seçilir
    const agirlik = o => {
      const h = hafiza[o.id], top = h.d + h.y;
      return 0.5 + (top ? h.y / top : 0.5) * 2 + (h.sd === false ? 1 : 0);
    };
    const secilen = [];
    while (secilen.length < adet && kalan.length) {
      const toplam = kalan.reduce((a, o) => a + agirlik(o), 0);
      let r = Math.random() * toplam, i = 0;
      for (; i < kalan.length - 1; i++) { r -= agirlik(kalan[i]); if (r <= 0) break; }
      secilen.push(kalan.splice(i, 1)[0]);
    }
    return secilen;
  }

  function alistirmaBaslat() {
    oyun = { sorular: soruSec(SORU_SAYISI), i: 0, cevaplar: [], cevaplandi: false };
    // Soruyu tıklamanın içinde doğrudan göster: iPhone sesli okumayı yalnızca dokunuşla başlatır
    if (location.hash !== '#/alistirma/oyun') history.pushState(null, '', '#/alistirma/oyun');
    soruGoster();
    window.scrollTo(0, 0);
  }

  function soruGoster() {
    const toplam = oyun.sorular.length;
    if (oyun.i >= toplam) return alistirmaSonu();
    const o = oyun.sorular[oyun.i];
    const dogruSay = oyun.cevaplar.filter(c => c.dogru).length;
    oyun.cevaplandi = false;
    ust('Alıştırma', 'alistirma');
    app.innerHTML = `
      <div class="oyun">
        <div class="cubuk"><div style="width:${(oyun.i / toplam) * 100}%"></div></div>
        <div class="oyun-ust">
          <span>Soru <b>${oyun.i + 1}</b>/${toplam}</span>
          <span class="etiket ${o.tur === 'Sayı' ? 'sayi-et' : o.tur === 'Cümle' ? 'cumle-et' : ''}">${o.tur}${o.tur === 'Sayı' ? '' : ' · ' + esc(o.konu)}</span>
          <span class="puan">✓ ${dogruSay}</span>
        </div>
        <div class="soru-kart">
          <p class="soru-ipucu">Fransızcası ne?</p>
          <div class="soru-tr${o.tur === 'Sayı' ? ' sayi-soru' : ''}">${esc(o.tr)}</div>
          ${o.tur === 'Sayı' ? `<div class="soru-alt">${esc(o.trSoz)}</div>` : ''}
          <button class="tr-dinle">🔊 Soruyu dinle</button>
        </div>
        <button class="cevap-goster">Cevabı göster</button>
        <div class="cevap" hidden>
          <div class="cevap-metin">
            <span class="cevap-baslik">Doğrusu:</span>
            <button class="cevap-dinle">🔊 ${frHtml(o.fr)}</button>
            ${(o.haller || []).map(([ad, m]) => `<span class="cevap-hal"><small>${esc(ad)}</small> ${esc(m)}</span>`).join('')}
          </div>
        </div>
        <div class="oyun-alt" hidden>
          <button class="bilemedim">✗ Bilemedim</button>
          <button class="bildim">✓ Bildim</button>
        </div>
      </div>`;
    konus(o.trSoz, 'tr');
  }

  function cevapGoster() {
    app.querySelector('.cevap-goster').hidden = true;
    app.querySelector('.cevap').hidden = false;
    app.querySelector('.oyun-alt').hidden = false;
    oku(oyun.sorular[oyun.i].fr, app.querySelector('.cevap-dinle'));
  }

  function cevapla(dogru) {
    if (oyun.cevaplandi) return;
    oyun.cevaplandi = true;
    const o = oyun.sorular[oyun.i];
    denemeKaydet(o.id, dogru);
    oyun.cevaplar.push({ oge: o, dogru });
    if (TTS) speechSynthesis.cancel();
    oyun.i++;
    soruGoster();
    window.scrollTo(0, 0);
  }

  function alistirmaSonu() {
    const toplam = oyun.cevaplar.length;
    const dogru = oyun.cevaplar.filter(c => c.dogru).length;
    if (!oyun.kaydedildi) {
      gecmis.push({ t: Date.now(), dogru, toplam });
      while (gecmis.length > 50) gecmis.shift();
      yaz_(GECMIS, gecmis);
      oyun.kaydedildi = true;
    }
    const yuzde = toplam ? Math.round((dogru / toplam) * 100) : 0;
    const yorum = yuzde >= 90 ? 'Harika! 🎉' : yuzde >= 70 ? 'Çok iyi! 👏' : yuzde >= 50 ? 'İyi gidiyorsun 💪' : 'Tekrar yapalım, gelişeceksin 📚';
    const yanlislar = oyun.cevaplar.filter(c => !c.dogru);
    aktifOgeler = yanlislar.map(c => c.oge);
    ust('Alıştırma Sonucu', 'alistirma');
    app.innerHTML = `
      <div class="sonuc-ekrani">
        <div class="skor ${yuzde >= 70 ? 'iyi' : yuzde >= 50 ? 'orta' : 'kotu'}">${dogru}<small>/${toplam}</small></div>
        <p class="yorum">${yorum}</p>
        <div class="sonuc-butonlar">
          <button class="basla">↻ Yeni alıştırma</button>
          <a class="ikincil" href="#/">Ana sayfa</a>
        </div>
        ${yanlislar.length ? `<h3>Yanlış yaptıkların (${yanlislar.length})</h3><p class="ipucu">Bunlar sonraki alıştırmalarda daha sık sorulacak.</p>
        <ul class="ogeler">${yanlislar.map((c, i) => `
          <li class="oge"><button class="dinle" data-i="${i}">
            <span class="fr">🔊 ${frHtml(c.oge.fr)}</span><span class="tr">${esc(c.oge.tr)}</span>
          </button></li>`).join('')}</ul>` : '<p class="ipucu">Hiç yanlışın yok!</p>'}
      </div>`;
  }

  // iPhone sesli okumayı yalnızca dokunuşla açar: dokunuş anında sessiz bir okuma yapıp kilidi aç
  function sesKilidiAc() {
    if (!TTS) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(' ');
    u.lang = 'fr-FR';
    u.volume = 0;
    speechSynthesis.speak(u);
  }

  document.addEventListener('touchend', sesKilidiAc, { capture: true, once: true });

  // ---------- Yönlendirme ----------
  function goster() {
    if (TTS) speechSynthesis.cancel();
    app.classList.remove('tr-gizli');
    const p = location.hash.replace(/^#\/?/, '').split('/');
    const no = parseInt(p[1], 10);

    if (p[0] === 'kelime' && no) {
      const s = SETLER.find(x => x.id === no);
      if (!s) return anaSayfa();
      ust('Set ' + (SETLER.indexOf(s) + 1), 'kelime');
      ogeListesi(s, s.kelimeler, 'k' + s.id + '-', 'Kelimeye dokun → dinle. Dişil veya çoğul hâlini dinlemek için ona dokun.');
    } else if (p[0] === 'kelime') {
      ust('Kelime Setleri', '');
      app.innerHTML = grupListesi(SETLER, 'kelimeler', 'kelime', 'k');
    } else if (p[0] === 'cumleler' && no) {
      const g = GRUPLAR.find(x => x.id === no);
      if (!g) return anaSayfa();
      ust('Cümleler ' + g.id, 'cumleler');
      ogeListesi(g, g.cumleler, 'c' + g.id + '-', 'Cümleye dokun → Fransızcasını dinle. <small>(e) = konuşan kadınsa sona -e eklenir.</small>');
    } else if (p[0] === 'cumleler') {
      ust('Günlük Cümleler', '');
      app.innerHTML = grupListesi(GRUPLAR, 'cumleler', 'cumleler', 'c');
    } else if (p[0] === 'sorular' && no) {
      const g = SORULAR.find(x => x.id === no);
      if (!g) return anaSayfa();
      ust('Sorular ' + g.id, 'sorular');
      ogeListesi(g, g.ogeler, 'q' + g.id + '-', 'Dokun → Fransızcasını dinle. <small>(e) eril, (d) dişil.</small>');
    } else if (p[0] === 'sorular') {
      ust('Soru Kelimeleri', '');
      app.innerHTML = grupListesi(SORULAR, 'ogeler', 'sorular', 'q');
    } else if (p[0] === 'zitlar' && no) {
      const g = ZITLAR.find(x => x.id === no);
      if (!g) return anaSayfa();
      ust('Zıtlar ' + g.id, 'zitlar');
      ogeListesi(g, g.ogeler, 'z' + g.id + '-', 'Dokun → iki kelimeyi arka arkaya dinle. Dişil veya çoğul hâlini dinlemek için ona dokun. <small><b>un</b> eril, <b>une</b> dişil, <b>des</b> çoğul.</small>');
    } else if (p[0] === 'zitlar') {
      ust('Zıt Kelimeler', '');
      app.innerHTML = grupListesi(ZITLAR, 'ogeler', 'zitlar', 'z');
    } else if (p[0] === 'tanitim' && p[1] === 'metin') {
      ust('Tam Metin', 'tanitim');
      aktifOgeler = TANITIM.map(g => ({ fr: g.ogeler.map(o => o.fr).join(' ') }));
      app.innerHTML = '<p class="ipucu">Paragrafa dokun → baştan sona dinle. Türkçesini kapatıp kendini dene: <button class="tr-gizle">Türkçeyi gizle</button></p>' +
        TANITIM.map((g, i) => `
        <div class="paragraf-kutu">
          <h3>${g.id}. ${esc(g.baslik)}</h3>
          <button class="dinle paragraf" data-i="${i}">
            <span class="fr">🔊 ${esc(aktifOgeler[i].fr)}</span>
            <span class="tr">${esc(g.ogeler.map(o => o.tr).join(' '))}</span>
          </button>
        </div>`).join('');
    } else if (p[0] === 'tanitim' && no) {
      const g = TANITIM.find(x => x.id === no);
      if (!g) return anaSayfa();
      ust('Tanıtım ' + g.id, 'tanitim');
      ogeListesi(g, g.ogeler, 't' + g.id + '-', 'Cümleye dokun → dinle.');
    } else if (p[0] === 'tanitim') {
      ust('Kendimi Tanıtıyorum', '');
      app.innerHTML = '<a class="tam-metin" href="#/tanitim/metin">📜 Tam metni gör ve dinle</a>' + grupListesi(TANITIM, 'ogeler', 'tanitim', 't');
    } else if (p[0] === 'fiiller' && no) {
      const g = FIILLER.find(x => x.id === no);
      if (!g) return anaSayfa();
      ust(g.id + '. grup', 'fiiller');
      ogeListesi(g, g.ogeler, 'f' + g.id + '-', 'Fiile dokun → mastarını dinle. <b>Çekim</b> → şimdiki zaman (présent) çekimini aç, her satıra dokunup dinle.');
    } else if (p[0] === 'fiiller') {
      ust('Fiiller ve Çekimler', '');
      app.innerHTML = '<p class="ipucu">Fransızca fiiller mastar ekine göre 3 gruba ayrılır: <b>1. grup</b> -er ile biter, düzenlidir. <b>2. grup</b> -ir ile biter, çoğulda -iss- alır. <b>3. grup</b> düzensizdir, ezberlenir.</p>' + grupListesi(FIILLER, 'ogeler', 'fiiller', 'f');
    } else if (p[0] === 'sayilar') {
      sayilar(no);
    } else if (p[0] === 'alistirma' && p[1] === 'oyun' && oyun) {
      soruGoster();
    } else if (p[0] === 'alistirma') {
      if (p[1]) { location.replace('#/alistirma'); return; }
      oyun = null;
      alistirmaGiris();
    } else {
      anaSayfa();
    }
    window.scrollTo(0, 0);
  }

  geri.addEventListener('click', () => {
    const h = geri.dataset.hedef;
    location.hash = h ? '#/' + h : '#/';
  });

  app.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const c = btn.classList;
    if (c.contains('sayi')) {
      const n = parseInt(btn.dataset.n, 10);
      dinlemeKaydet('s' + n);
      btn.classList.add('dinlendi');
      oku(frNum(n), btn);
    } else if (c.contains('dinle')) {
      if (btn.closest('.oge[data-i]')) dinlemeKaydet(aktifOnek + btn.dataset.i);
      oku(aktifOgeler[btn.dataset.i].fr, btn);
    } else if (c.contains('hal-dinle')) {
      oku(aktifOgeler[btn.dataset.i].haller[btn.dataset.j][1], btn);
    } else if (c.contains('tr-gizle')) {
      const gizli = app.classList.toggle('tr-gizli');
      btn.textContent = gizli ? 'Türkçeyi göster' : 'Türkçeyi gizle';
    } else if (c.contains('cekim-ac')) {
      const kutu = btn.closest('.oge').querySelector('.cekim');
      kutu.hidden = !kutu.hidden;
      btn.textContent = kutu.hidden ? 'Çekim ▾' : 'Çekim ▴';
    } else if (c.contains('cekim-dinle')) {
      oku(cekimSatirlari(aktifOgeler[btn.dataset.i].cekim)[btn.dataset.j][1], btn);
    } else if (c.contains('basla')) {
      alistirmaBaslat();
    } else if (!oyun) {
      return;
    } else if (c.contains('tr-dinle')) {
      konus(oyun.sorular[oyun.i].trSoz, 'tr', btn);
      if (TTS && sesYuklendi && !sesTr) bildir('Bu cihazda Türkçe ses yüklü değil.');
    } else if (c.contains('cevap-goster')) {
      cevapGoster();
    } else if (c.contains('bildim')) {
      cevapla(true);
    } else if (c.contains('bilemedim')) {
      cevapla(false);
    } else if (c.contains('cevap-dinle')) {
      oku(oyun.sorular[oyun.i].fr, btn);
    }
  });

  window.addEventListener('hashchange', goster);
  goster();
})();
