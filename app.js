(function () {
  'use strict';
  const { frNum, trNum, temizFr, kontrol } = window.Mantik;
  const SETLER = window.KELIME_SETLERI;
  const GRUPLAR = window.CUMLE_GRUPLARI;
  const SORULAR = window.SORU_GRUPLARI || [];
  const FIILLER = window.FIIL_GRUPLARI || [];
  const TANITIM = window.TANITIM_GRUPLARI || [];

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
  // id: k<set>-<sıra> (kelime), c<grup>-<sıra> (cümle), q<grup>-<sıra> (soru kelimesi), f<grup>-<sıra> (fiil), t<grup>-<sıra> (tanıtım), s<sayı> (sayı)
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
      return o && { id, tur: 'Kelime', fr: o.fr, tr: o.tr, trSoz: o.tr, konu: s.baslik };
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
  function sesSec() {
    const v = speechSynthesis.getVoices();
    sesYuklendi = v.length > 0;
    sesFr = v.find(x => /^fr[-_]FR$/i.test(x.lang)) || v.find(x => /^fr/i.test(x.lang)) || null;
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
    if (window.okumaBasladi) {
      window.okumaBasladi();
      u.addEventListener('end', window.okumaBitti);
      u.addEventListener('error', window.okumaBitti);
    }
    speechSynthesis.speak(u);
    return u;
  }
  const oku = (fr, el) => konus(fr, 'fr', el);

  // ---------- Konuşma tanıma ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let aktifDinleme = null;
  const HATA_MESAJ = {
    'not-allowed': 'Mikrofon izni verilmedi. Ayarlar\'dan mikrofon ve konuşma tanıma iznini aç.',
    'service-not-allowed': 'Konuşma tanıma kapalı. iPhone\'da Ayarlar > Siri\'den "Siri ve Dikte"yi aç.',
    'no-speech': 'Ses duyulmadı, tekrar dene.',
    'network': 'Konuşma tanıma için internet bağlantısı gerekiyor.',
    'audio-capture': 'Mikrofon bulunamadı.',
    'aborted': ''
  };

  // Fransızca dinler; olay sırası: basla() -> sonuc(metin, guven) | hata(mesaj) -> bitti()
  function tani({ basla, sonuc, hata, bitti }) {
    if (!SR) {
      bildir('Bu tarayıcıda konuşma tanıma yok. iPhone\'da Safari, bilgisayarda Chrome kullan.');
      return;
    }
    if (aktifDinleme) { aktifDinleme.abort(); aktifDinleme = null; }
    komutDuraklat();
    siraDurdur();
    if (TTS) speechSynthesis.cancel();
    const rec = new SR();
    rec.lang = 'fr-FR';
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let cevapGeldi = false;
    rec.onresult = e => {
      cevapGeldi = true;
      const ilk = e.results[0][0];
      sonuc(ilk.transcript, ilk.confidence);
    };
    rec.onerror = e => {
      cevapGeldi = true;
      const m = e.error in HATA_MESAJ ? HATA_MESAJ[e.error] : 'Bir sorun oldu (' + e.error + '), tekrar dene.';
      if (m) hata(m);
    };
    rec.onend = () => {
      if (!cevapGeldi) hata(HATA_MESAJ['no-speech']);
      if (aktifDinleme === rec) aktifDinleme = null;
      bitti();
      if (!aktifDinleme) komutDevam();
    };
    aktifDinleme = rec;
    basla();
    try { rec.start(); } catch (err) { aktifDinleme = null; bitti(); komutDevam(); bildir('Mikrofon başlatılamadı, tekrar dene.'); }
  }

  const guvenYazi = g => (g > 0 ? ' (güven %' + Math.round(g * 100) + ')' : '');

  // Kelime/cümle listesindeki "Sen söyle"
  function listedeDinle(hedef, id, kartEl) {
    const mikBtn = kartEl.querySelector('.mik');
    const duyulanEl = kartEl.querySelector('.duyulan');
    const sonucEl = kartEl.querySelector('.sonuc');
    tani({
      basla() {
        mikBtn.classList.add('dinliyor');
        mikBtn.textContent = '🎙️ Dinliyorum…';
        sonucGoster(sonucEl, undefined);
        duyulanEl.textContent = '';
      },
      sonuc(metin, guven) {
        const { dogru, sebep } = kontrol(hedef, metin, guven);
        denemeKaydet(id, dogru);
        sonucGoster(sonucEl, dogru);
        duyulanEl.textContent = 'Duyulan: ' + metin + guvenYazi(guven) + (sebep === 'emin-degil' ? ' — net anlaşılmadı' : '');
      },
      hata(m) { duyulanEl.textContent = m; },
      bitti() {
        mikBtn.classList.remove('dinliyor');
        mikBtn.textContent = '🎤 Sen söyle';
      }
    });
  }

  function sonucGoster(el, dogru) {
    if (dogru === undefined) { el.className = el.className.replace(/ ?(iyi|kotu)/g, ''); el.textContent = ''; return; }
    el.classList.remove('iyi', 'kotu');
    el.classList.add(dogru ? 'iyi' : 'kotu');
    el.textContent = dogru ? '✓' : '✗';
    el.setAttribute('aria-label', dogru ? 'Doğru' : 'Yanlış');
  }

  // ---------- Ekranlar ----------
  let aktifOgeler = [];  // açık listedeki kelime/cümleler
  let aktifOnek = '';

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
          <span class="ana-yazi"><b>KELİME</b><span>60 set · 720 kelime</span></span>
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
        <a class="ana-kart camgobegi" href="#/kamera">
          <span class="ana-ikon">📷</span>
          <span class="ana-yazi"><b>GÖRÜNTÜLEME AÇMA</b><span>Kamerayı Fransızca yazıya tut, okunuşunu ve Türkçesini dinle</span></span>
        </a>
        <a class="ana-kart beyaz" href="#/komutlar">
          <span class="ana-ikon">🎙️</span>
          <span class="ana-yazi"><b>SESLİ KOMUT</b><span>Düğmesiz, sürekli dinler: “Sayılara geç”, “dur”… Komut listesi</span></span>
        </a>
        <a class="ana-kart lacivert" href="#/alistirma">
          <span class="ana-ikon">🎯</span>
          <span class="ana-yazi"><b>ALIŞTIRMA</b><span>${alt}</span></span>
        </a>
      </nav>`;
  }

  function grupListesi(gruplar, alan, yol, onekHarf) {
    return '<ul class="setler">' + gruplar.map(g => {
      const adet = g[alan].length;
      const d = dogruSayisi(onekHarf + g.id + '-', adet);
      return `<li><a class="set" href="#/${yol}/${g.id}">
          <span class="set-no">${g.id}</span>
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
          <div class="alt">
            <button class="mik" data-i="${i}">🎤 Sen söyle</button>
            ${o.cekim ? `<button class="cekim-ac" data-i="${i}">Çekim ▾</button>` : ''}
            <span class="duyulan"></span>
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
  let oyun = null;  // { sorular, i, cevaplar: [{oge, dogru, duyulan}], cevaplandi }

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
            • <b>Kelime</b>, <b>cümle</b>, <b>soru kelimesi</b> ve <b>fiillerde</b> “🎤 Sen söyle” ile denediklerin<br>
            • <b>Sayılarda</b> dokunup dinlediklerin</p>
          <p class="ipucu">Şu an: ${say('Kelime')} kelime · ${say('Cümle')} cümle · ${say('Soru')} soru · ${say('Fiil')} fiil · ${say('Tanıtım')} tanıtım · ${say('Sayı')} sayı</p>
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
        <p class="ipucu">Türkçesi yazılır${trYok ? '' : ' ve okunur'}, sen <b>Fransızcasını söylersin</b>. Hafızandaki öğelerden karışık ${SORU_SAYISI} soru; daha önce yanlış yaptıkların daha sık gelir.</p>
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
          <p class="soru-ipucu">Fransızcasını söyle:</p>
          <div class="soru-tr${o.tur === 'Sayı' ? ' sayi-soru' : ''}">${esc(o.tr)}</div>
          ${o.tur === 'Sayı' ? `<div class="soru-alt">${esc(o.trSoz)}</div>` : ''}
          <button class="tr-dinle">🔊 Soruyu dinle</button>
        </div>
        <button class="buyuk-mik">🎤 Söyle</button>
        <div class="cevap" hidden>
          <div class="sonuc buyuk"></div>
          <div class="cevap-metin">
            <span class="cevap-baslik"></span>
            <button class="cevap-dinle">🔊 ${frHtml(o.fr)}</button>
            <span class="duyulan"></span>
          </div>
        </div>
        <div class="oyun-alt">
          <button class="gec">Bilmiyorum</button>
          <button class="sonraki" hidden>Sonraki ›</button>
        </div>
      </div>`;
    konus(o.trSoz, 'tr');
  }

  function cevapla(dogru, duyulanMetin) {
    if (oyun.cevaplandi) return;
    oyun.cevaplandi = true;
    const o = oyun.sorular[oyun.i];
    denemeKaydet(o.id, dogru);
    oyun.cevaplar.push({ oge: o, dogru, duyulan: duyulanMetin });
    const cevapEl = app.querySelector('.cevap');
    cevapEl.hidden = false;
    sonucGoster(cevapEl.querySelector('.sonuc'), dogru);
    cevapEl.querySelector('.cevap-baslik').textContent = dogru ? 'Doğru!' : 'Doğrusu:';
    cevapEl.classList.toggle('iyi', dogru);
    cevapEl.classList.toggle('kotu', !dogru);
    if (duyulanMetin) cevapEl.querySelector('.duyulan').textContent = 'Duyulan: ' + duyulanMetin;
    app.querySelector('.buyuk-mik').hidden = true;
    app.querySelector('.gec').hidden = true;
    const sonraki = app.querySelector('.sonraki');
    sonraki.hidden = false;
    sonraki.textContent = oyun.i + 1 >= oyun.sorular.length ? 'Sonucu gör ›' : 'Sonraki ›';
    if (!dogru) oku(o.fr, cevapEl.querySelector('.cevap-dinle'));
  }

  function oyundaDinle() {
    const o = oyun.sorular[oyun.i];
    const btn = app.querySelector('.buyuk-mik');
    const bilgi = app.querySelector('.soru-ipucu');
    tani({
      basla() { btn.classList.add('dinliyor'); btn.textContent = '🎙️ Dinliyorum…'; },
      sonuc(metin, guven) {
        const { dogru, sebep } = kontrol(o.fr, metin, guven);
        cevapla(dogru, metin + guvenYazi(guven) + (sebep === 'emin-degil' ? ' — net anlaşılmadı' : ''));
      },
      hata(m) { bilgi.textContent = m; },
      bitti() { btn.classList.remove('dinliyor'); btn.textContent = '🎤 Tekrar söyle'; }
    });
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

  // ---------- Görüntüleme açma (kamera ile Fransızca yazı okuma) ----------
  const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
  let kamAkis = null;        // MediaStream
  let ocrIsci = null;        // Tesseract worker (Promise)
  let kamTur = 0;            // ekran değişince eski işlerin sonucunu yok saymak için
  let kamSonuc = { fr: '', tr: '' };

  // Uygulamadaki tüm Fransızca öğeler: yazı birebir tutarsa çeviri internetsiz ve doğru gelir
  let sozluk = null;
  const anahtar = s => temizFr(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’`´]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
  function sozlukBul(fr) {
    if (!sozluk) {
      sozluk = new Map();
      const ekle = o => { const k = anahtar(o.fr); if (k && !sozluk.has(k)) sozluk.set(k, o.tr); };
      SETLER.forEach(s => s.kelimeler.forEach(ekle));
      [GRUPLAR.map(g => g.cumleler), SORULAR.map(g => g.ogeler), FIILLER.map(g => g.ogeler), TANITIM.map(g => g.ogeler)]
        .forEach(l => l.forEach(a => a.forEach(ekle)));
    }
    return sozluk.get(anahtar(fr));
  }

  function kameraKapat() {
    kamTur++;
    if (kamAkis) { kamAkis.getTracks().forEach(t => t.stop()); kamAkis = null; }
  }

  function kameraEkrani() {
    ust('Görüntüleme Açma', '');
    kamSonuc = { fr: '', tr: '' };
    app.innerHTML = `
      <div class="kamera">
        <div class="vizor">
          <video playsinline muted autoplay></video>
          <div class="cerceve"><span class="kose" data-k="lt"></span><span class="kose" data-k="rt"></span><span class="kose" data-k="lb"></span><span class="kose" data-k="rb"></span></div>
          <div class="vizor-mesaj">Kamera açılıyor…</div>
        </div>
        <div class="vizor-alt">
          <div class="vizor-tutamak">⇕ Kamerayı büyüt / küçült</div>
          <button class="kam-sifirla">↺ Sıfırla</button>
        </div>
        <p class="ipucu">Fransızca yazıyı <b>çerçevenin içine</b> al, sabit tut ve <b>📸 Oku</b>'ya dokun. Önce Fransızca okunuşunu, sonra Türkçesini söylerim.<br>
          <small>Kamera alanını alttaki çubuğu sürükleyerek, çerçeveyi <b>köşelerinden</b> sürükleyerek boyutlandır; ortasından tutup taşıyabilirsin.</small></p>
        <div class="kamera-butonlar">
          <button class="cek">📸 Oku</button>
          <label class="galeri">🖼️ Fotoğraftan<input type="file" accept="image/*" hidden></label>
        </div>
        <div class="kam-durum" hidden></div>
        <div class="okuma" hidden>
          <span class="okuma-baslik">Okunan Fransızca <small>(yanlış okunduysa düzeltebilirsin)</small></span>
          <textarea class="okunan" rows="3" lang="fr" spellcheck="false"></textarea>
          <button class="kam-fr">🔊 Fransızca okunuşunu dinle</button>
          <span class="okuma-baslik">Türkçesi</span>
          <div class="ceviri-tr"></div>
          <div class="okuma-alt">
            <button class="kam-tr">🔊 Türkçesini dinle</button>
            <button class="kam-cevir">↻ Düzelttim, çevir</button>
          </div>
        </div>
      </div>`;
    boyutlandirmaKur();
    kameraAc();
  }

  // Kamera alanı yüksekliği (px) ve çerçeve konumu/boyutu (% olarak); telefonda saklanır
  const KAM_AYAR = 'fkh-kamera';
  const MIN_CERCEVE = 10;
  const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
  const varsayilanAyar = () => ({ y: Math.round(window.innerHeight * 0.5), l: 6, t: 34, w: 88, h: 32 });
  let kamA = null;

  function vizorUygula() {
    const v = app.querySelector('.vizor'), c = app.querySelector('.cerceve');
    if (!v) return;
    v.style.height = kamA.y + 'px';
    Object.assign(c.style, { left: kamA.l + '%', top: kamA.t + '%', width: kamA.w + '%', height: kamA.h + '%' });
  }

  function boyutlandirmaKur() {
    kamA = Object.assign(varsayilanAyar(), oku_(KAM_AYAR) || {});
    kamA.y = sinirla(kamA.y, 160, window.innerHeight * 0.85);
    vizorUygula();
    const v = app.querySelector('.vizor');
    let s = null;
    const bas = (e, tur) => {
      e.preventDefault();
      s = { tur, x: e.clientX, y: e.clientY, o: Object.assign({}, kamA), r: v.getBoundingClientRect() };
      e.currentTarget.setPointerCapture(e.pointerId);
    };
    const hareket = e => {
      if (!s) return;
      const o = s.o, dx = (e.clientX - s.x) / s.r.width * 100, dy = (e.clientY - s.y) / s.r.height * 100;
      if (s.tur === 'yukseklik') {
        kamA.y = Math.round(sinirla(o.y + e.clientY - s.y, 160, window.innerHeight * 0.85));
      } else if (s.tur === 'tasi') {
        kamA.l = sinirla(o.l + dx, 0, 100 - o.w);
        kamA.t = sinirla(o.t + dy, 0, 100 - o.h);
      } else {
        const k = s.tur;
        let { l, t, w, h } = o;
        if (k[0] === 'l') { l = sinirla(o.l + dx, 0, o.l + o.w - MIN_CERCEVE); w = o.w + o.l - l; }
        else { w = sinirla(o.w + dx, MIN_CERCEVE, 100 - o.l); }
        if (k[1] === 't') { t = sinirla(o.t + dy, 0, o.t + o.h - MIN_CERCEVE); h = o.h + o.t - t; }
        else { h = sinirla(o.h + dy, MIN_CERCEVE, 100 - o.t); }
        Object.assign(kamA, { l, t, w, h });
      }
      vizorUygula();
    };
    const bit = () => { if (s) { s = null; yaz_(KAM_AYAR, kamA); } };
    const cerceve = app.querySelector('.cerceve'), tutamak = app.querySelector('.vizor-tutamak');
    cerceve.addEventListener('pointerdown', e => bas(e, e.target.dataset.k || 'tasi'));
    tutamak.addEventListener('pointerdown', e => bas(e, 'yukseklik'));
    [cerceve, tutamak].forEach(el => {
      el.addEventListener('pointermove', hareket);
      el.addEventListener('pointerup', bit);
      el.addEventListener('pointercancel', bit);
    });
  }

  async function kameraAc() {
    const tur = kamTur;
    const video = app.querySelector('.vizor video');
    const mesaj = app.querySelector('.vizor-mesaj');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      mesaj.textContent = 'Bu tarayıcıda canlı kamera yok. “🖼️ Fotoğraftan” ile fotoğraf çekebilirsin.';
      return;
    }
    try {
      const akis = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false
      });
      if (tur !== kamTur) { akis.getTracks().forEach(t => t.stop()); return; }
      kamAkis = akis;
      video.srcObject = akis;
      await video.play().catch(() => {});
      mesaj.hidden = true;
    } catch (err) {
      if (tur !== kamTur) return;
      mesaj.textContent = err && err.name === 'NotAllowedError'
        ? 'Kamera izni verilmedi. iPhone Ayarlar > Safari > Kamera\'dan izin ver ya da “🖼️ Fotoğraftan” kullan.'
        : 'Kamera açılamadı. “🖼️ Fotoğraftan” ile fotoğraf çekebilirsin.';
    }
  }

  function scriptYukle(src) {
    return new Promise((ok, hata) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => hata(new Error('yuklenemedi'));
      document.head.appendChild(s);
    });
  }

  function isciHazirla(durum) {
    if (!ocrIsci) {
      ocrIsci = (window.Tesseract ? Promise.resolve() : scriptYukle(TESSERACT_URL))
        .then(() => window.Tesseract.createWorker('fra', 1, {
          logger: m => {
            if (m.status === 'loading language traineddata') durum('Fransızca okuma paketi indiriliyor (ilk sefer)… %' + Math.round((m.progress || 0) * 100));
            else if (m.status === 'recognizing text') durum('Yazı okunuyor… %' + Math.round((m.progress || 0) * 100));
          }
        }))
        .catch(err => { ocrIsci = null; throw err; });
    }
    return ocrIsci;
  }

  // Kameradaki görüntünün yalnızca çerçeve içini al
  function kareAl() {
    const video = app.querySelector('.vizor video');
    const cerceve = app.querySelector('.cerceve');
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!kamAkis || !vw) return null;
    const vr = video.getBoundingClientRect(), cr = cerceve.getBoundingClientRect();
    const olcek = Math.max(vr.width / vw, vr.height / vh);       // object-fit: cover
    const ox = (vw * olcek - vr.width) / 2, oy = (vh * olcek - vr.height) / 2;
    const sx = (cr.left - vr.left + ox) / olcek, sy = (cr.top - vr.top + oy) / olcek;
    const sw = cr.width / olcek, sh = cr.height / olcek;
    return goruntuHazirla(video, sx, sy, sw, sh);
  }

  // Kırp, gerekirse büyüt/küçült, griye çevir (okuma doğruluğu artar)
  function goruntuHazirla(kaynak, sx, sy, sw, sh) {
    const hedefG = Math.min(2000, Math.max(1200, sw));
    const k = hedefG / sw;
    const c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(kaynak, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = g;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  // Tanıyıcının çıkardığı gürültüyü ayıkla, satırları birleştir
  function ocrTemizle(metin) {
    return metin.split('\n')
      .map(s => s.replace(/[|_~^<>{}\[\]\\=*#@$%]+/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(s => {
        const harf = (s.match(/[a-zàâäæçéèêëîïôöœùûüÿ]/gi) || []).length;
        return harf >= 2 && harf / s.replace(/\s/g, '').length >= 0.6;
      })
      .join(' ')
      .replace(/-\s+(?=[a-zà-ÿ])/g, '')  // satır sonunda bölünmüş kelime
      .replace(/\s+([,.!?;:])/g, '$1').replace(/([?!;:])(?=\S)/g, '$1 ')
      .trim();
  }

  async function cevir(fr) {
    const yerel = sozlukBul(fr);
    if (yerel) return yerel;
    try {
      const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=tr&dt=t&q=' + encodeURIComponent(fr));
      const j = await r.json();
      const t = j[0].map(p => p[0]).join('').trim();
      if (t) return t;
    } catch (e) { /* yedeğe geç */ }
    const r = await fetch('https://api.mymemory.translated.net/get?langpair=fr|tr&q=' + encodeURIComponent(fr.slice(0, 480)));
    const j = await r.json();
    const t = j && j.responseData && j.responseData.translatedText;
    if (!t) throw new Error('ceviri yok');
    return t;
  }

  function kamDurum(m) {
    const el = app.querySelector('.kam-durum');
    if (!el) return;
    el.hidden = !m;
    el.textContent = m || '';
  }

  // iPhone sesli okumayı yalnızca dokunuşla açar: dokunuş anında sessiz bir okuma yapıp kilidi aç
  function sesKilidiAc() {
    if (!TTS) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }

  async function goruntuOku(canvas) {
    const tur = kamTur;
    const btn = app.querySelector('.cek');
    btn.disabled = true;
    kamDurum('Yazı okunuyor…');
    try {
      const isci = await isciHazirla(m => { if (tur === kamTur) kamDurum(m); });
      if (tur !== kamTur) return;
      const { data } = await isci.recognize(canvas);
      if (tur !== kamTur) return;
      const fr = ocrTemizle(data.text || '');
      if (!fr) {
        kamDurum('Fransızca yazı bulunamadı. Yazıyı çerçeveye yaklaştır, ışığı artır ve tekrar dene.');
        return;
      }
      kamDurum('');
      app.querySelector('.okuma').hidden = false;
      app.querySelector('.okunan').value = fr;
      await cevirVeSoyle(fr, tur);
    } catch (err) {
      if (tur === kamTur) kamDurum('Okuma yapılamadı. İlk kullanımda internet bağlantısı gerekiyor; bağlantını kontrol edip tekrar dene.');
    } finally {
      if (tur === kamTur) btn.disabled = false;
    }
  }

  async function cevirVeSoyle(fr, tur) {
    const trEl = app.querySelector('.ceviri-tr');
    kamSonuc = { fr, tr: '' };
    trEl.textContent = 'Çevriliyor…';
    // Çeviri gelene kadar Fransızcayı okumaya başla
    let frBitti = false, trHazir = null;
    const sonraTr = () => { frBitti = true; if (trHazir) konus(trHazir, 'tr', app.querySelector('.kam-tr')); };
    konus(fr, 'fr', app.querySelector('.kam-fr'), sonraTr);
    try {
      const tr = await cevir(fr);
      if (tur !== kamTur) return;
      kamSonuc.tr = tr;
      trEl.textContent = tr;
      trHazir = tr;
      if (frBitti) konus(tr, 'tr', app.querySelector('.kam-tr'));
    } catch (e) {
      if (tur === kamTur) trEl.textContent = 'Çeviri için internet bağlantısı gerekiyor.';
    }
  }

  function fotograftanOku(dosya) {
    const url = URL.createObjectURL(dosya);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      goruntuOku(goruntuHazirla(img, 0, 0, img.naturalWidth, img.naturalHeight));
    };
    img.onerror = () => { URL.revokeObjectURL(url); kamDurum('Fotoğraf açılamadı.'); };
    img.src = url;
  }

  app.addEventListener('change', e => {
    if (e.target.matches('.galeri input') && e.target.files[0]) {
      sesKilidiAc();
      fotograftanOku(e.target.files[0]);
      e.target.value = '';
    }
  });

  // ---------- Sıralı okuma (sesli komutlar için) ----------
  // liste: [{ metin, dil, el | once() -> el, sonra(), ara }]
  let siraTur = 0, siraAktif = false;
  function siraOku(liste) {
    const tur = ++siraTur;
    siraAktif = true;
    komutButonGuncelle();
    let i = 0;
    const adim = () => {
      if (tur !== siraTur) return;
      if (i >= liste.length) { siraAktif = false; komutButonGuncelle(); okumaBitti(); return; }
      const o = liste[i++];
      const el = o.once ? o.once() : o.el;
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      const u = konus(o.metin, o.dil || 'fr', el);
      if (o.sonra) o.sonra();
      if (!u) { setTimeout(adim, 50); return; }
      let gecti = false;
      u.onend = u.onerror = () => {
        if (gecti) return;
        gecti = true;
        if (el) el.classList.remove('caliyor');
        setTimeout(adim, o.ara || 350);
      };
    };
    adim();
  }
  function siraDurdur() {
    siraTur++;
    if (!siraAktif) return;
    siraAktif = false;
    if (TTS) speechSynthesis.cancel();
    if (calanEl) calanEl.classList.remove('caliyor');
    komutButonGuncelle();
    okumaBitti();
  }

  // ---------- Sesli komut (Türkçe, düğmesiz: uygulama açıkken sürekli dinler) ----------
  const komutDurumEl = document.getElementById('komut');
  let dinlemeAcik = !!SR;     // sürekli dinleme istenen durum
  let duraklat = false;       // "Sen söyle" Fransızca dinlerken komut dinleme bekler
  let dokunusGerek = false;   // tarayıcı izin vermedi: ilk dokunuşta yeniden başlat
  let komutRec = null;
  let sonDuyulan = '', sonDuyulanZaman;

  function komutButonGuncelle() {
    const el = komutDurumEl;
    if (!el) return;
    el.hidden = !SR;
    let t, c = '';
    if (dokunusGerek) { t = '👆 Dinlemem için ekrana bir kez dokun'; c = 'uyari'; }
    else if (duraklat) { t = '⏸ Senin Fransızcanı dinliyorum'; }
    else if (sonDuyulan) { t = '🎙️ “' + sonDuyulan + '”'; }
    else if (siraAktif && okurken) { t = '🔊 Okuyorum · durdurmak için ekrana dokun'; c = 'okuyor'; }
    else if (siraAktif && komutRec) { t = '🔊 Okuyorum · durdurmak için “dur” de'; c = 'okuyor'; }
    else if (komutRec && !mikAcik) { t = '🎙️ Mikrofon açılıyor…'; }
    else if (komutRec) { t = '🎙️ Dinliyorum · komut söyle'; c = 'dinliyor'; }
    else { t = '🎙️ …'; }
    el.textContent = t;
    el.className = 'komut-durum ' + c;
  }
  function duyulanGoster(m) {
    sonDuyulan = m.trim().slice(0, 60);
    clearTimeout(sonDuyulanZaman);
    sonDuyulanZaman = setTimeout(() => { sonDuyulan = ''; komutButonGuncelle(); }, 2500);
    komutButonGuncelle();
  }

  const kelimeler = s => s.toLocaleLowerCase('tr-TR')
    .replace(/[’`´]/g, "'").replace(/'[a-zçğıöşüâîû]+/g, '')       // 60'tan -> 60, oturmak'ı -> oturmak
    .split(/[^a-zçğıöşüâîûéèêàôœ0-9]+/).filter(Boolean);

  // Tanıyıcının küçük yazım farklarını tolere et: Türkçe harfleri sadeleştir, çift harfleri teke indir
  const sade = s => s.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g')
    .replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/[âà]/g, 'a').replace(/[îï]/g, 'i').replace(/û/g, 'u').replace(/(.)\1+/g, '$1');
  function lev(a, b) {
    let o = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const y = [i];
      for (let j = 1; j <= b.length; j++) y[j] = Math.min(o[j] + 1, y[j - 1] + 1, o[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      o = y;
    }
    return o[b.length];
  }
  // w kelimesi h ile başlıyor mu (4+ harfte 1 harf hataya izin ver)
  function basliyor(w, h) {
    const a = sade(w), b = sade(h);
    if (a.startsWith(b)) return true;
    if (b.length < 5 || a.length < b.length || a[0] !== b[0]) return false;
    return Math.min(lev(a.slice(0, b.length), b), lev(a.slice(0, b.length + 1), b), lev(a.slice(0, b.length - 1), b)) <= 1;
  }
  const ayni = (w, h) => sade(w) === sade(h);
  const yakin = (w, h) => { const a = sade(w), b = sade(h); return b.length >= 5 && a[0] === b[0] && lev(a, b) <= 1; };

  const DUR = ['dur', 'durdur', 'sus', 'yeter', 'dursun', 'kes', 'stop', 'bekle'];
  const durMu = k => k.some(w => DUR.includes(w) || sade(w) === 'dur');
  const sayMi = k => k.some(w => w === 'say' || w === 'saysana' || w === 'sayın' || w.startsWith('sayar') || w === 'sayabilir');
  const okuMu = k => sayMi(k) || k.some(w => /^(oku|söyle|dinlet|seslendir|tekrarla)/.test(w));
  const turkceMi = k => k.some(w => w.startsWith('türkçe'));

  // Türkçe sayıları çöz: "60 100", "altmıştan yüze", "yüz yirmi beşe" -> [60, 100] ...
  const TR_SAYI = [['sıfır', 0], ['altmış', 60], ['yetmiş', 70], ['seksen', 80], ['doksan', 90], ['dokuz', 9], ['sekiz', 8],
    ['yirmi', 20], ['otuz', 30], ['kırk', 40], ['elli', 50], ['bir', 1], ['iki', 2], ['üç', 3], ['dört', 4], ['beş', 5],
    ['altı', 6], ['yedi', 7], ['yüz', 100], ['bin', 1000], ['on', 10]];
  function sayilariBul(k) {
    const sonuc = [];
    let deger = null;
    const bitir = () => { if (deger !== null) sonuc.push(deger); deger = null; };
    for (const w of k) {
      const d = /^(\d+)/.exec(w);
      if (d) { bitir(); sonuc.push(+d[1]); continue; }
      const es = TR_SAYI.find(([s]) => w === s || (w.startsWith(s) && w.length - s.length <= 4));
      if (!es) { bitir(); continue; }
      const v = es[1];
      if (v === 100) deger = (deger || 1) * 100;
      else if (v === 1000) deger = (deger || 1) * 1000;
      else deger = (deger || 0) + v;
      if (w !== es[0]) bitir();   // ek aldıysa (altmış-tan) sayı burada biter
    }
    bitir();
    return sonuc;
  }

  // Komut cümlesindeki dolgu kelimeleri
  const DOLGU = /^(fiil.*|çekim.*|tüm|bütün|hepsi.*|tamam|ile|söyle(r|sene|yin|yebilir.*)?|oku(r|sana|yun)?|çek(er|sene)?|de|da|bana|onu|lütfen|şimdiki|zaman|şimdi|oradan|sonra|dinlet.*|seslendir.*|say|aç|geç|git|göster|başlı.*|bölüm.*|set.*|gru[pb].*|türkçe.*|kadar|mısın|misin|musun|bir|ve|tekrarla.*)$/;

  function fiilBul(k) {
    const icerik = k.filter(w => !DOLGU.test(w));
    if (!icerik.length) return null;
    const ifade = icerik.join(' ');
    let en = null;
    FIILLER.forEach(g => g.ogeler.forEach((o, i) => {
      const anlamlar = o.tr.replace(/\([^)]*\)/g, '').split(',').map(s => s.trim().toLocaleLowerCase('tr-TR')).filter(Boolean);
      const fr = o.fr.toLowerCase();
      let p = 0;
      if (ifade === fr || icerik.includes(fr)) p = 5;
      else if (icerik.some(w => yakin(w, fr))) p = 3.5;
      anlamlar.forEach((a, j) => {
        if (ayni(ifade, a)) p = Math.max(p, j === 0 ? 4 : 3);
        else if ((' ' + sade(ifade) + ' ').includes(' ' + sade(a) + ' ')) p = Math.max(p, 2);
        else if (!a.includes(' ') && icerik.some(w => ayni(w, a))) p = Math.max(p, 2.5);
        else if (icerik.some(w => yakin(w, a)) || yakin(ifade, a)) p = Math.max(p, 2);
        else {
          const kok = a.replace(/m[ae]k$/, '');
          if (!a.includes(' ') && kok.length >= 3 && icerik.some(w => basliyor(w, kok))) p = Math.max(p, 1);
        }
      });
      if (p && (!en || p > en.p)) en = { p, g, o, i };
    }));
    return en;
  }

  function tumGruplar() {
    const l = [];
    SETLER.forEach(g => l.push({ yol: 'kelime', g, ogeler: g.kelimeler }));
    GRUPLAR.forEach(g => l.push({ yol: 'cumleler', g, ogeler: g.cumleler }));
    SORULAR.forEach(g => l.push({ yol: 'sorular', g, ogeler: g.ogeler }));
    FIILLER.forEach(g => l.push({ yol: 'fiiller', g, ogeler: g.ogeler }));
    TANITIM.forEach(g => l.push({ yol: 'tanitim', g, ogeler: g.ogeler }));
    return l;
  }

  // "ayları say" -> Aylar seti; başlığın bütün kelimeleri komutta geçmeli
  function grupBul(k) {
    const icerik = k.filter(w => !/^\d+$/.test(w));
    const bolum = location.hash.replace(/^#\/?/, '').split('/')[0];
    let en = null;
    tumGruplar().forEach(x => {
      const bk = kelimeler(x.g.baslik).filter(w => w.length >= 3 && !/^\d+$/.test(w) && w !== 'ile');
      if (!bk.length) return;
      const tutan = bk.filter(b => icerik.some(w => basliyor(w, b) ||
        (basliyor(b, w) && w.length >= 4 && w.length >= b.length - 2))).length;
      if (tutan < bk.length) return;
      const p = bk.length * 2 + (x.yol === bolum ? 1 : 0);
      if (!en || p > en.p) en = Object.assign({ p }, x);
    });
    return en;
  }

  const BOLUMLER = [
    [w => w === 'anasayfa' || w === 'menü' || w === 'başa', '#/'],
    [w => basliyor(w, 'soru'), '#/sorular'],
    [w => basliyor(w, 'fiil') || basliyor(w, 'çekim'), '#/fiiller'],
    [w => basliyor(w, 'kelime'), '#/kelime'],
    [w => basliyor(w, 'sayı') && w.length > 3, '#/sayilar/1'],
    [w => basliyor(w, 'cümle'), '#/cumleler'],
    [w => basliyor(w, 'tanıt') || w === 'kendimi', '#/tanitim'],
    [w => basliyor(w, 'kamera') || basliyor(w, 'görüntü'), '#/kamera'],
    [w => basliyor(w, 'alıştırma'), '#/alistirma'],
    [w => basliyor(w, 'komut') || basliyor(w, 'yardım'), '#/komutlar']
  ];

  function git(hash) {
    if (location.hash !== hash) history.pushState(null, '', hash);
    goster();
  }

  function fiilCekimOku(b, turkce) {
    const { g, o, i } = b;
    git('#/fiiller/' + g.id);
    const li = app.querySelector(`.oge[data-i="${i}"]`);
    if (!li) return;
    const kutu = li.querySelector('.cekim'), ac = li.querySelector('.cekim-ac');
    if (kutu) { kutu.hidden = false; if (ac) ac.textContent = 'Çekim ▴'; }
    const liste = [{ metin: o.fr, el: li.querySelector('.dinle'), ara: 700 }];
    if (turkce) liste.push({ metin: o.tr, dil: 'tr', el: li.querySelector('.dinle'), ara: 600 });
    cekimSatirlari(o.cekim || []).forEach(([, s], j) => liste.push({ metin: s, el: li.querySelector(`.cekim-dinle[data-j="${j}"]`) }));
    siraOku(liste);
  }

  function sayiSay(a, b) {
    a = sinirla(a, 0, 1000); b = sinirla(b, 0, 1000);
    const adim = a <= b ? 1 : -1, liste = [];
    for (let n = a; n !== b + adim; n += adim) {
      liste.push({
        metin: frNum(n), ara: 250,
        once() {
          const blok = Math.min(10, Math.max(1, Math.ceil(n / 100)));
          if (location.hash !== '#/sayilar/' + blok) { history.replaceState(null, '', '#/sayilar/' + blok); sayilar(blok); }
          return app.querySelector(`.sayi[data-n="${n}"]`);
        },
        sonra() {
          if (n < 1) return;
          dinlemeKaydet('s' + n);
          const el = app.querySelector(`.sayi[data-n="${n}"]`);
          if (el) el.classList.add('dinlendi');
        }
      });
    }
    if (!location.hash.startsWith('#/sayilar')) history.pushState(null, '', '#/sayilar/' + Math.max(1, Math.ceil(a / 100)));
    goster();
    siraOku(liste);
  }

  // Açık sayfadaki her şeyi sırayla oku
  function sayfaOku(turkce) {
    const sayiEl = app.querySelectorAll('.sayi');
    if (sayiEl.length) {
      const ns = Array.from(sayiEl, el => +el.dataset.n);
      sayiSay(ns[0], ns[ns.length - 1]);
      return true;
    }
    const dugmeler = app.querySelectorAll('.ogeler .dinle, .paragraf');
    if (!dugmeler.length || !aktifOgeler.length) return false;
    const liste = [];
    dugmeler.forEach(el => {
      const o = aktifOgeler[el.dataset.i];
      if (!o) return;
      liste.push({ metin: o.fr, el });
      if (turkce && o.tr) liste.push({ metin: o.tr, dil: 'tr', el, ara: 600 });
    });
    siraOku(liste);
    return true;
  }

  // Bir komut cümlesini çöz; anlaşılırsa yapılacak işi döndür
  function komutCoz(metin) {
    const k = kelimeler(metin);
    if (!k.length) return null;
    const tr = turkceMi(k);

    if (durMu(k)) return () => { siraDurdur(); bildir('⏹ Durdum.'); };
    if (k.includes('geri') && !sayMi(k)) return () => history.back();

    // "oturmak fiilini tüm çekimleri ile söyle"
    const fiilKelimesi = k.some(w => basliyor(w, 'fiil') || basliyor(w, 'çekim'));
    const f = (fiilKelimesi || okuMu(k)) ? fiilBul(k) : null;
    if (f && (fiilKelimesi ? f.p >= 1 : f.p >= 3)) return () => fiilCekimOku(f, tr);

    // "60'tan 100'e kadar say"
    if (sayMi(k)) {
      const s = sayilariBul(k);
      if (s.length >= 2) return () => sayiSay(s[0], s[1]);
      if (s.length === 1) return () => sayiSay(1, s[0]);
    }

    // "ayları say", "renkleri oku"
    const g = grupBul(k);
    if (g && okuMu(k)) return () => { git('#/' + g.yol + '/' + g.g.id); sayfaOku(tr); };

    // "fiiller ve çekimler başlığını aç", "kelimelere geç"
    for (const [test, hash] of BOLUMLER) if (k.some(test) || (hash === '#/' && k.join(' ').includes('ana sayfa'))) return () => git(hash);

    // "aylar setini aç", "set 5", "3. grup"
    if (g) return () => git('#/' + g.yol + '/' + g.g.id);
    const no = sayilariBul(k)[0];
    if (no && k.some(w => w.startsWith('set'))) return () => git('#/kelime/' + no);
    if (no && k.some(w => /^gru[pb]/.test(w))) {
      const bolum = location.hash.replace(/^#\/?/, '').split('/')[0] || 'fiiller';
      return () => git('#/' + (['cumleler', 'sorular', 'tanitim', 'kelime'].includes(bolum) ? bolum : 'fiiller') + '/' + no);
    }

    // "hepsini oku", "say", "başla"
    if (okuMu(k) || k.some(w => w.startsWith('başla') || w.startsWith('hepsi') || w.startsWith('tümü') || w === 'devam')) {
      return () => { if (!sayfaOku(tr)) bildir('Bu sayfada okunacak liste yok. Önce bir set aç.'); };
    }
    return null;
  }

  const duyulanlar = [];   // son duyulan komutlar (Komutlar ekranında listelenir)
  function komutIsle(secenekler, sonMu) {
    for (const s of secenekler) {
      const is = komutCoz(s);
      if (is) { kaydet(s, true); duyulanGoster(s); is(); return true; }
    }
    if (sonMu) kaydet(secenekler[0] || '', false);
    return false;
  }
  function kaydet(m, ok) {
    m = m.trim();
    if (!m) return;
    duyulanlar.unshift({ m, ok });
    if (duyulanlar.length > 15) duyulanlar.pop();
    const ul = app.querySelector('.duyulan-liste');
    if (ul) ul.innerHTML = duyulanListesiHtml();
  }
  const duyulanListesiHtml = () => duyulanlar.length
    ? duyulanlar.map(d => `<li class="${d.ok ? 'iyi' : 'kotu'}">${d.ok ? '✓' : '✗'} “${esc(d.m)}”</li>`).join('')
    : '<li>Henüz bir şey duymadım.</li>';

  // iPhone/iPad: mikrofon yalnızca dokunuşla gerçekten açılır; açılmazsa kullanıcıdan bir dokunuş iste
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let mikAcik = false;   // mikrofondan ses gerçekten geliyor mu

  function komutDinle() {
    if (!SR || !dinlemeAcik || duraklat || okurken || komutRec || document.hidden) return;
    const rec = new SR();
    rec.lang = 'tr-TR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    let hata = '', bekle = null, islenen = 0;   // islenen: bu oturumda işlenmiş kelime sayısı
    mikAcik = false;
    const sesGeldi = () => { if (!mikAcik) { mikAcik = true; komutButonGuncelle(); } };
    rec.onaudiostart = rec.onsoundstart = rec.onspeechstart = sesGeldi;
    // Mikrofon 3 sn içinde açılmazsa (iPhone dokunuşsuz başlatmayı sessizce yok sayar) dokunuş iste
    const bekci = setTimeout(() => {
      if (komutRec === rec && !mikAcik) { komutRec = null; dokunusGerek = true; try { rec.abort(); } catch (e) { /* yoksay */ } komutButonGuncelle(); }
    }, 3000);
    rec.onresult = e => {
      sesGeldi();
      // iPhone sürekli modda sözleri tek bir sonuçta biriktirir: yalnızca yeni kelimelere bak
      const metin = Array.from(e.results, r => r[0].transcript).join(' ');
      const k = kelimeler(metin);
      if (k.length < islenen) islenen = k.length;
      const yeni = k.slice(islenen);
      if (!yeni.length) return;
      const son = e.results[e.results.length - 1];
      const secenekler = [yeni.join(' ')];
      if (islenen === 0 && e.results.length === 1) Array.from(son).slice(1).forEach(a => secenekler.push(a.transcript));
      clearTimeout(bekle);
      if (durMu(yeni)) {          // "dur" cümle bitmeden yakalansın
        if (siraAktif) siraDurdur();
        kaydet(yeni.join(' '), true); duyulanGoster(yeni.join(' '));
        islenen = k.length;
        return;
      }
      if (!siraAktif) duyulanGoster(yeni.join(' '));
      const dene = sonMu => {
        if (komutIsle(secenekler, sonMu) || sonMu) islenen = k.length;
      };
      if (son.isFinal) dene(true);
      else bekle = setTimeout(() => dene(yeni.length > 16), 1100);   // kısa sessizlik: anlaşıldıysa çalıştır
    };
    rec.onerror = e => { hata = e.error; };
    rec.onend = () => {
      clearTimeout(bekci); clearTimeout(bekle);
      if (komutRec !== rec) return;
      komutRec = null;
      if (hata && hata !== 'aborted' && hata !== 'no-speech') kaydet('⚠ hata: ' + hata, false);
      if (hata === 'not-allowed' || hata === 'service-not-allowed' || !mikAcik) {
        dokunusGerek = true;
        if (hata === 'service-not-allowed') bildir(HATA_MESAJ[hata]);
      } else {
        setTimeout(komutDinle, hata === 'network' ? 3000 : 250);
      }
      komutButonGuncelle();
    };
    komutRec = rec;
    try { rec.start(); dokunusGerek = false; } catch (err) { komutRec = null; dokunusGerek = true; clearTimeout(bekci); }
    komutButonGuncelle();
  }

  function komutDuraklat() {
    duraklat = true;
    if (komutRec) { const r = komutRec; komutRec = null; try { r.abort(); } catch (e) { /* yoksay */ } }
    komutButonGuncelle();
  }
  // iPhone'da mikrofon açıkken sesli okuma çalmıyor/kısık çalıyor: okurken mikrofonu kapat, bitince yeniden aç
  let okurken = false, okumaZaman = null;
  function okumaBasladi() {
    if (!IOS) return;
    clearTimeout(okumaZaman);
    if (!okurken) {
      okurken = true;
      if (komutRec) { const r = komutRec; komutRec = null; try { r.abort(); } catch (e) { /* yoksay */ } }
      komutButonGuncelle();
    }
  }
  function okumaBitti() {
    if (!okurken) return;
    clearTimeout(okumaZaman);
    okumaZaman = setTimeout(() => {
      if (siraAktif || (TTS && speechSynthesis.speaking)) return;
      okurken = false;
      komutDinle();
      komutButonGuncelle();
    }, 600);
  }
  window.okumaBasladi = okumaBasladi;
  window.okumaBitti = okumaBitti;

  function komutDevam() {
    duraklat = false;
    setTimeout(komutDinle, 300);
    komutButonGuncelle();
  }

  // iPhone sesli okumayı ve (gerekirse) mikrofonu ilk dokunuşta açar
  let ilkDokunus = true;
  let sonBaslatma = 0;
  const dokunus = () => {
    if (ilkDokunus) { ilkDokunus = false; sesKilidiAc(); }
    if (siraAktif && okurken) {   // iPhone: okurken ekrana dokununca dur ve mikrofonu hemen (dokunuşla) aç
      siraDurdur();
      clearTimeout(okumaZaman); okurken = false;
      sonBaslatma = Date.now();
      komutDinle();
      return;
    }
    if (Date.now() - sonBaslatma < 1500) return;   // touchend + click aynı dokunuş
    sonBaslatma = Date.now();
    // Dokunuş anında başlat: iPhone mikrofonu ancak böyle açar
    if (dokunusGerek || (komutRec && !mikAcik)) {
      dokunusGerek = false;
      if (komutRec) { const r = komutRec; komutRec = null; try { r.abort(); } catch (e) { /* yoksay */ } }
      komutDinle();
    } else if (!komutRec) komutDinle();
  };
  document.addEventListener('touchend', dokunus, true);
  document.addEventListener('click', dokunus, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (komutRec) { const r = komutRec; komutRec = null; try { r.abort(); } catch (e) { /* yoksay */ } } }
    else komutDinle();
    komutButonGuncelle();
  });
  if (IOS) { dokunusGerek = true; komutButonGuncelle(); } else setTimeout(komutDinle, 500);

  function komutlarEkrani() {
    ust('Sesli Komutlar', '');
    const ornek = (b, l) => `<h3>${b}</h3><ul class="komut-liste">${l.map(s => `<li>“${s}”</li>`).join('')}</ul>`;
    app.innerHTML = `
      <p class="ipucu">Düğmeye gerek yok: uygulama açıkken <b>sürekli dinlerim</b>. Komutu <b>Türkçe</b> söylemen yeter; okurken <b>“dur”</b> dersen dururum. Alttaki çubukta ne duyduğumu görürsün.<br>
      <small>iPhone kuralı: uygulamayı açtıktan sonra ekrana <b>bir kez</b> dokunman gerekebilir (sesli okuma ve mikrofon izni için). İlk seferde mikrofon izni sorulur, “İzin ver” de.</small></p>
      ${ornek('Bölüm açma', ['Fiiller ve çekimler başlığını aç', 'Sayılara geç', 'Kelimelere geç', 'Cümlelere geç', 'Soru kelimelerini aç', 'Kendimi tanıtıyorum', 'Alıştırmaya geç', 'Ana sayfa', 'Geri', 'Komutlar'])}
      ${ornek('Fiil çekimi', ['Oturmak fiilini tüm çekimleri ile söyle', 'Gitmek fiilini çek', 'Olmak fiilinin çekimini Türkçesiyle söyle'])}
      ${ornek('Sayma', ["60'tan 100'e kadar say", "1'den 20'ye kadar say", "50'ye kadar say", "100'den 90'a geri say"])}
      ${ornek('Set / grup okuma', ['Ayları say', 'Renkleri oku', 'Meyveleri Türkçesiyle oku', 'Aylar setini aç', "Set 5'i aç", '3. grubu aç', 'Hepsini oku'])}
      ${ornek('Durdurma', ['Dur', 'Durdur', 'Sus', 'Yeter'])}
      <p class="ipucu"><small>Cihaz: ${navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'ana ekran uygulaması' : 'tarayıcı'} · konuşma tanıma ${SR ? 'var' : 'yok'} · Türkçe ses ${sesTr ? 'var' : 'yok'} · Fransızca ses ${sesFr ? 'var' : 'yok'}</small></p>
      <h3>Son duyduklarım</h3><p class="ipucu"><small>✗ olanları anlayamadım. Hangi komutun tutmadığını buradan görebilirsin.</small></p>
      <ul class="komut-liste duyulan-liste">${duyulanListesiHtml()}</ul>`;
  }

  // ---------- Yönlendirme ----------
  function goster() {
    if (aktifDinleme) { aktifDinleme.abort(); aktifDinleme = null; }
    siraDurdur();
    if (TTS) speechSynthesis.cancel();
    kameraKapat();
    app.classList.remove('tr-gizli');
    const p = location.hash.replace(/^#\/?/, '').split('/');
    const no = parseInt(p[1], 10);

    if (p[0] === 'kelime' && no) {
      const s = SETLER.find(x => x.id === no);
      if (!s) return anaSayfa();
      ust('Set ' + s.id, 'kelime');
      ogeListesi(s, s.kelimeler, 'k' + s.id + '-', 'Kelimeye dokun → Fransızcasını dinle. <b>Sen söyle</b> → telaffuzunu kontrol et.');
    } else if (p[0] === 'kelime') {
      ust('Kelime Setleri', '');
      app.innerHTML = grupListesi(SETLER, 'kelimeler', 'kelime', 'k');
    } else if (p[0] === 'cumleler' && no) {
      const g = GRUPLAR.find(x => x.id === no);
      if (!g) return anaSayfa();
      ust('Cümleler ' + g.id, 'cumleler');
      ogeListesi(g, g.cumleler, 'c' + g.id + '-', 'Cümleye dokun → Fransızcasını dinle. <b>Sen söyle</b> → telaffuzunu kontrol et. <small>(e) = konuşan kadınsa sona -e eklenir.</small>');
    } else if (p[0] === 'cumleler') {
      ust('Günlük Cümleler', '');
      app.innerHTML = grupListesi(GRUPLAR, 'cumleler', 'cumleler', 'c');
    } else if (p[0] === 'sorular' && no) {
      const g = SORULAR.find(x => x.id === no);
      if (!g) return anaSayfa();
      ust('Sorular ' + g.id, 'sorular');
      ogeListesi(g, g.ogeler, 'q' + g.id + '-', 'Dokun → Fransızcasını dinle. <b>Sen söyle</b> → telaffuzunu kontrol et. <small>(e) eril, (d) dişil.</small>');
    } else if (p[0] === 'sorular') {
      ust('Soru Kelimeleri', '');
      app.innerHTML = grupListesi(SORULAR, 'ogeler', 'sorular', 'q');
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
      ogeListesi(g, g.ogeler, 't' + g.id + '-', 'Cümleye dokun → dinle. <b>Sen söyle</b> → ezberini ve telaffuzunu kontrol et.');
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
    } else if (p[0] === 'kamera') {
      kameraEkrani();
    } else if (p[0] === 'komutlar') {
      komutlarEkrani();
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
    siraDurdur();
    const c = btn.classList;
    if (c.contains('sayi')) {
      const n = parseInt(btn.dataset.n, 10);
      dinlemeKaydet('s' + n);
      btn.classList.add('dinlendi');
      oku(frNum(n), btn);
    } else if (c.contains('dinle')) {
      oku(aktifOgeler[btn.dataset.i].fr, btn);
    } else if (c.contains('tr-gizle')) {
      const gizli = app.classList.toggle('tr-gizli');
      btn.textContent = gizli ? 'Türkçeyi göster' : 'Türkçeyi gizle';
    } else if (c.contains('cekim-ac')) {
      const kutu = btn.closest('.oge').querySelector('.cekim');
      kutu.hidden = !kutu.hidden;
      btn.textContent = kutu.hidden ? 'Çekim ▾' : 'Çekim ▴';
    } else if (c.contains('cekim-dinle')) {
      oku(cekimSatirlari(aktifOgeler[btn.dataset.i].cekim)[btn.dataset.j][1], btn);
    } else if (c.contains('mik')) {
      const i = btn.dataset.i;
      listedeDinle(aktifOgeler[i].fr, aktifOnek + i, btn.closest('.oge'));
    } else if (c.contains('basla')) {
      alistirmaBaslat();
    } else if (c.contains('kam-sifirla')) {
      try { localStorage.removeItem(KAM_AYAR); } catch (err) { /* yoksay */ }
      kamA = varsayilanAyar();
      vizorUygula();
    } else if (c.contains('cek')) {
      const kare = kareAl();
      if (!kare) { bildir('Kamera hazır değil. “🖼️ Fotoğraftan” ile deneyebilirsin.'); return; }
      sesKilidiAc();
      goruntuOku(kare);
    } else if (c.contains('kam-fr')) {
      const fr = app.querySelector('.okunan').value.trim();
      if (fr) oku(fr, btn);
    } else if (c.contains('kam-tr')) {
      if (kamSonuc.tr) konus(kamSonuc.tr, 'tr', btn);
      if (TTS && sesYuklendi && !sesTr) bildir('Bu cihazda Türkçe ses yüklü değil.');
    } else if (c.contains('kam-cevir')) {
      const fr = app.querySelector('.okunan').value.trim();
      if (fr) { sesKilidiAc(); cevirVeSoyle(fr, kamTur); }
    } else if (!oyun) {
      return;
    } else if (c.contains('tr-dinle')) {
      konus(oyun.sorular[oyun.i].trSoz, 'tr', btn);
      if (TTS && sesYuklendi && !sesTr) bildir('Bu cihazda Türkçe ses yüklü değil.');
    } else if (c.contains('buyuk-mik')) {
      oyundaDinle();
    } else if (c.contains('gec')) {
      cevapla(false, '');
    } else if (c.contains('cevap-dinle')) {
      oku(oyun.sorular[oyun.i].fr, btn);
    } else if (c.contains('sonraki')) {
      oyun.i++;
      soruGoster();
      window.scrollTo(0, 0);
    }
  });

  window.addEventListener('hashchange', goster);
  goster();
})();
