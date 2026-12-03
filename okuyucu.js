// Swiss Ödev – tarayıcıda dosya okuma + kontrol (okuyucu.py ve akis.py'nin birebir karşılığı).
// Tarayıcıda window.SW, node'da module.exports. Dosyadan satır çıkarma (PDF/XLS) dışarıdan verilir.
(function (kok) {
  'use strict';
  const SONUC_YAZI = { '1-0': '1 - 0', '0-1': '0 - 1', '½-½': '½ - ½', '+-': '+ - -', '-+': '- - +', '--': '- - -' };
  const kucuk = s => String(s).replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
  const CEVIR = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
  const cevir = s => s.replace(/[çğıöşüâîû]/g, c => CEVIR[c]);
  function katla(s) {
    s = String(s).normalize('NFD').replace(/\s*[̀-ͯ]/g, '');
    s = cevir(kucuk(s));
    return s.replace(/[^a-z0-9]+/g, ' ').trim();
  }
  const gorunen = s => s.soyad ? `${s.soyad.toUpperCase().replace(/i/g, 'İ')} ${s.ad}`.trim() : s.ad;

  // Harf harf katlanmış metin + ham metindeki konumlar
  function Katli(ham) {
    const h = String(ham).normalize('NFC');
    const out = [], poz = [];
    let i = 0;
    for (const c of h) {
      if (!/\p{M}/u.test(c)) {
        let k = cevir(kucuk(c).slice(0, 1)).normalize('NFD').slice(0, 1);
        out.push(/[a-z0-9]/.test(k) ? k : ' '); poz.push(i);
      }
      i += c.length;
    }
    poz.push(h.length);
    return { h, s: out.join(''), ham: (a, b) => h.slice(poz[a], poz[b === undefined ? out.length : b]) };
  }

  const kac = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function desenler(sp) {
    const d = [];
    for (const s of sp) {
      const so = katla(s.soyad), a = katla(s.ad);
      for (const m of [`${so} ${a}`, `${a} ${so}`])
        d.push([new RegExp('(?<![a-z0-9])' + kac(m).replace(/ /g, '[\\s,]+') + '(?![a-z0-9])', 'g'), s.id]);
    }
    return d;
  }
  function bul(s, des) {
    const aday = [];
    for (const [rx, id] of des) { rx.lastIndex = 0; let m; while ((m = rx.exec(s))) { aday.push([m.index, m.index + m[0].length, id]); if (!m[0].length) rx.lastIndex++; } }
    aday.sort((x, y) => x[0] - y[0] || (y[1] - y[0]) - (x[1] - x[0]));
    const out = []; let son = -1;
    for (const a of aday) if (a[0] >= son) { out.push(a); son = a[1]; }
    return out;
  }
  const SONUC_RX = /(?<![\d½/])(1\s*-\s*0|0\s*-\s*1|½\s*-\s*½|1\/2\s*-\s*1\/2|0[.,]5\s*-\s*0[.,]5|\+\s*-\s*-|-\s*-\s*\+|-\s*-\s*-|0\s*-\s*0)(?![\d½/])/;
  const TAM = /(?<![\d.,½])\d+(?![\d½]|[.,]\d)/g;
  const SAYI = /(?<![\p{L}\p{N}_½])(\d+(?:[.,]\d+)?½?|½)(?![\p{L}\p{N}_½])/gu;
  function sonucKodu(x) {
    x = x.replace(/\s/g, '').replaceAll('1/2', '½').replaceAll('0,5', '½').replaceAll('0.5', '½');
    return { '1-0': '1-0', '0-1': '0-1', '½-½': '½-½', '+--': '+-', '--+': '-+', '---': '--', '0-0': '--' }[x] || null;
  }
  const sayi = t => { t = t.replace(',', '.'); return t.endsWith('½') ? (parseFloat(t.slice(0, -1)) || 0) + 0.5 : parseFloat(t); };
  const tumu = (rx, s) => [...s.matchAll(rx)].map(m => m[1] !== undefined ? m[1] : m[0]);

  function oku(sat, sporcular) {
    const des = desenler(sporcular);
    let turNo = null, baslikSira = false, iki = 0, bir = 0;
    const masalar = [], bay = [], sira = [], tanimsiz = [];
    for (const ham of sat) {
      const K = Katli(ham), s = K.s;
      const f = bul(s, des);
      if (!f.length) {
        const sk = s.replace(/\s+/g, ' ').trim();
        const m = sk.match(/(?:^| )(?:tur|round|rd) ?(\d{1,2})(?: |$)/) || sk.match(/(\d{1,2}) ?tur(?: |$)/) || sk.match(/siralama listesi ?(\d{1,2})/) || sk.match(/(\d{1,2}) ?turdan sonra/);
        if (m && turNo === null) turNo = parseInt(m[1]);
        if (/siralama|standings|ranking/.test(sk)) baslikSira = true;
        if (/^\d+ /.test(sk) && /[a-z]{3,}/.test(sk) && !/\btur|sirala|liste|tablo|round|program|e posta/.test(sk)) tanimsiz.push(ham.trim());
        continue;
      }
      const once = tumu(TAM, K.ham(0, f[0][0])).map(Number);
      if (f.length >= 2) {
        iki++;
        const r = K.ham(f[0][1], f[1][0]).match(SONUC_RX);
        masalar.push({ masa: once.length ? once[0] : null, b: f[0][2], s: f[1][2], sonuc: r ? sonucKodu(r[1]) : null });
      } else {
        bir++;
        const sonra = K.ham(f[0][1]);
        const sk = s.slice(f[0][1]).replace(/\s+/g, ' ');
        if (/\b(tur|bay|bye|spielfrei)\b/.test(sk) || /(?:^|\s)(?:1|\+)\s*-\s*-/.test(sonra)) bay.push(f[0][2]);
        sira.push({ id: f[0][2], once, sayilar: tumu(SAYI, sonra).map(sayi) });
      }
    }
    const tip = iki && iki >= Math.floor(bir / 2) ? 'esl' : (baslikSira || sira.some(r => r.sayilar.length >= 3) ? 'sira' : 'alfa');
    masalar.forEach((m, i) => { if (m.masa === null) m.masa = i + 1; });
    return { tip, tur_no: turNo, masalar: tip === 'esl' ? masalar : [], bay: tip === 'esl' ? bay : [], sira: tip !== 'esl' ? sira : [], tanimsiz: tanimsiz.slice(0, 8), satir_sayisi: sat.length };
  }

  // ---------------------------------------------------------------- kontrol (akis.py)
  const ciftKey = t => JSON.stringify([t.masalar.map(m => [m.b, m.s]), [...(t.bay || [])].sort((a, b) => a - b)]);
  function ipucu(dogru, gelen, ad, ayrinti) {
    const h = [];
    const dm = new Map(dogru.masalar.map(m => [m.masa, m])), gm = new Map(gelen.masalar.map(m => [m.masa, m]));
    const ters = [], farkli = [], eksik = [];
    for (const no of [...dm.keys()].sort((a, b) => a - b)) {
      const d = dm.get(no), g = gm.get(no);
      if (!g) { eksik.push(no); continue; }
      if (g.b === d.b && g.s === d.s) continue;
      if (g.b === d.s && g.s === d.b) ters.push(no); else farkli.push(no);
      if (ayrinti) h.push(`Masa ${no}: doğrusu ${ad[d.b]} – ${ad[d.s]}, gelen ${ad[g.b]} – ${ad[g.s]}`);
    }
    const fazla = [...gm.keys()].filter(x => !dm.has(x)).sort((a, b) => a - b);
    if (ayrinti) {
      eksik.forEach(no => h.push(`Masa ${no} yok (doğrusu ${ad[dm.get(no).b]} – ${ad[dm.get(no).s]})`));
      fazla.forEach(no => h.push(`Fazladan masa ${no}: ${ad[gm.get(no).b]} – ${ad[gm.get(no).s]}`));
    } else {
      if (ters.length) h.push(`Masa ${ters.join(', ')}: sporcular doğru ama renkler (1. / 2. başlayan) ters.`);
      if (farkli.length) h.push(`Masa ${farkli.join(', ')}: eşleşme farklı.`);
      if (eksik.length || fazla.length) h.push(`Masa sayısı farklı: olması gereken ${dm.size} masa, dosyanızda ${gm.size}.`);
    }
    const db = new Set(dogru.bay || []), gb = new Set(gelen.bay || []);
    const esit = db.size === gb.size && [...db].every(x => gb.has(x));
    if (!esit) {
      if (ayrinti) { [...db].filter(x => !gb.has(x)).forEach(i => h.push(`Bay ${ad[i]} olmalıydı`)); [...gb].filter(x => !db.has(x)).forEach(i => h.push(`${ad[i]} bay olmamalıydı`)); }
      else h.push(db.size && gb.size ? 'Bay alan sporcu farklı.' : (db.size ? 'Bu turda bir sporcu bay almalı.' : 'Bu turda bay olmamalı.'));
    }
    const yok = new Set(dogru.yok || []);
    const oynayan = new Set([...gelen.masalar.flatMap(m => [m.b, m.s]), ...gb]);
    const giren = [...yok].filter(x => oynayan.has(x));
    if (giren.length) h.push(ayrinti ? 'Çekilen sporcu eşlendirilmiş: ' + giren.map(i => ad[i]).join(', ') : 'Turnuvadan çekilen sporcu eşlendirmeye girmiş.');
    return h;
  }

  const fmt = x => { const t = Math.trunc(x); if (x === t) return String(t); if (Math.abs(x - t - 0.5) < 1e-9) return `${t || ''}½`; return x.toFixed(2).replace('.', ','); };

  // od = window.ODEV; durum = {lot, onay:{}}; adim = od.adimlar[i]; r = oku() çıktısı
  // Dönüş: {onay, ipucu:[], ayrinti:[], lot?}
  function kontrol(od, durum, adim, r) {
    const ad = Object.fromEntries(od.sporcular.map(s => [s.id, gorunen(s)]));
    const gelen = { masalar: r.masalar, bay: r.bay };
    if (adim.tip === 'esl' || adim.tip === 'duzelt') {
      if (r.tip !== 'esl' || !r.masalar.length) {
        const ip = ['Bu dosyada eşlendirme bulunamadı. <b>Listeler → Eşlendirme</b> listesini yükleyin.' + (r.tip === 'sira' ? ' (Yüklediğiniz dosya sıralama listesi gibi görünüyor.)' : '')];
        if (r.tanimsiz.length) ip.push('Tanınmayan satırlar var; isimler listeyle aynı mı? ' + r.tanimsiz.slice(0, 3).join('; '));
        return { onay: false, ipucu: ip, ayrinti: ['Eşlendirme okunamadı (tip: ' + r.tip + ')'] };
      }
      if (r.tur_no && r.tur_no !== adim.tur) return { onay: false, ipucu: [`Bu dosya ${r.tur_no}. tura ait görünüyor; şu an <b>${adim.tur}. tur</b> bekleniyor.`], ayrinti: [`Yanlış tur dosyası (${r.tur_no}. tur)`] };
    }
    if (adim.tip === 'esl') {
      if (adim.tur === 1 && !durum.lot) {
        for (const L of ['B', 'S']) if (ciftKey(od.yol[L].e1) === ciftKey(gelen)) return { onay: true, ipucu: [], ayrinti: [`Renk no.1 kurası: ${L === 'B' ? 'Beyaz' : 'Siyah'}`], lot: L };
        for (const L of ['B', 'S']) if (ciftKey(od.kayit1[L]) === ciftKey(gelen))
          return { onay: false, ipucu: ['Eşlendirme, başlangıç listesi sıralanmadan yapılmış. <b>Giriş → Başlangıç listesini sırala</b> (alfabetik) yapıp 1. turu yeniden eşlendirin.'], ayrinti: ['Kayıt sırasıyla eşlendirmiş (alfabetik sıralamamış)'] };
        const yakin = ['B', 'S'].map(L => od.yol[L].e1).sort((x, y) => ipucu(x, gelen, ad, true).length - ipucu(y, gelen, ad, true).length)[0];
        return { onay: false, ipucu: ['1. tur eşlendirmesi doğru değil.', ...ipucu(yakin, gelen, ad, false), 'Kontrol edin: bütün sporcular yüklendi mi, başlangıç listesi alfabetik sıralandı mı, eşlendirme sistemi FIDE (JaVaFo) mu?'], ayrinti: ipucu(yakin, gelen, ad, true) };
      }
      const d = od.yol[durum.lot][adim.id];
      const masaNo = t => JSON.stringify(t.masalar.map(m => m.masa));
      if (ciftKey(d) === ciftKey(gelen) && masaNo(d) === masaNo(gelen)) return { onay: true, ipucu: [], ayrinti: [] };
      const n = adim.tur;
      return { onay: false, ipucu: [`${n}. tur eşlendirmesi doğru değil.`, ...ipucu(d, gelen, ad, false), `Kontrol edin: ${n - 1}. tur sonuçları doğru girildi mi (sonuçlu eşlendirme listesine bakın)?`], ayrinti: ipucu(d, gelen, ad, true) };
    }
    if (adim.tip === 'duzelt') {
      const n = adim.tur, hedef = od.yol[durum.lot][adim.id];
      if (ciftKey(hedef) !== ciftKey(gelen)) return { onay: false, ipucu: [`Bu dosya ${n}. turun eşlendirmesiyle uyuşmuyor. ${n}. turun sonuçlu eşlendirme listesini yükleyin.`], ayrinti: ipucu(hedef, gelen, ad, true) };
      const yanlis = hedef.masalar.filter((m, i) => !gelen.masalar[i] || gelen.masalar[i].sonuc !== m.sonuc).map(m => m.masa);
      if (!yanlis.length) return { onay: true, ipucu: [], ayrinti: [] };
      const it = od.itiraz, h = [`Masa ${yanlis.join(', ')}: sonuç beklenenden farklı.`];
      if (yanlis.includes(it.masa)) h.push(`İtiraz edilen masa ${it.masa} düzeltilmemiş görünüyor.`);
      if (gelen.masalar.some(g => !g.sonuc)) h.push('Dosyada sonuçlar yok: sonuçlu eşlendirme listesini yükleyin.');
      return { onay: false, ipucu: h, ayrinti: yanlis.map(x => `Masa ${x}: doğrusu ${SONUC_YAZI[hedef.masalar[x - 1].sonuc]}, gelen ${(gelen.masalar[x - 1] && SONUC_YAZI[gelen.masalar[x - 1].sonuc]) || 'boş'}`) };
    }
    // final sıralaması
    if (r.tip !== 'sira') return { onay: false, ipucu: ['Bu dosyada sıralama bulunamadı. <b>Listeler → Final sıralaması</b> listesini yükleyin.'], ayrinti: ['Sıralama okunamadı (tip: ' + r.tip + ')'] };
    const S = od.yol[durum.lot].son;
    function karsilastir(liste) {
      const dog = new Map(liste.map(x => [x.id, x]));
      const kis = [], ayr = [], gorulen = new Set();
      for (const y of r.sira) {
        const d = dog.get(y.id); if (!d) continue;
        gorulen.add(y.id);
        const bek = [d.puan, ...d.eb], sy = y.sayilar;
        let uyar = false;
        for (let i = 0; i + bek.length <= sy.length && !uyar; i++) uyar = bek.every((v, j) => Math.abs(sy[i + j] - v) < 1e-6);
        if (y.once.length && y.once[0] !== d.sira) { kis.push(`${y.once[0]}. sıradaki sporcunun yeri farklı.`); ayr.push(`${ad[y.id]}: sıra doğrusu ${d.sira}, gelen ${y.once[0]}`); }
        if (!uyar) ayr.push(`${ad[y.id]}: doğrusu ${bek.map(fmt).join(' · ')}, gelen ${sy.map(fmt).join(' · ') || '(boş)'}`);
      }
      return { kis, ayr, dog, gorulen };
    }
    let K = karsilastir(S.sira);
    for (const A of [S.alt, S.alt2]) if (K.ayr.length && A) { const K2 = karsilastir(A); if (K2.ayr.length <= K.ayr.length) K = K2; }
    const { kis, ayr, dog, gorulen } = K;
    if (ayr.some(x => x.includes('doğrusu') && x.includes('gelen') && !x.includes('sıra doğrusu')))
      kis.push('Bazı puan / eşitlik bozma değerleri farklı. Eşitlik bozma sırasını kontrol edin: BH/C1 (Buchholz −1), SB, BHs, aralarındaki maç, galibiyet.');
    const eksik = [...dog.keys()].filter(x => !gorulen.has(x));
    if (eksik.length) { kis.push(`Sıralamada ${eksik.length} sporcu eksik.`); eksik.forEach(i => ayr.push(`${ad[i]} yok`)); }
    if (!r.sira.length) return { onay: false, ipucu: ['Dosyada sıralama satırı bulunamadı. Listeler → Final sıralaması listesini yükleyin.'], ayrinti: ayr };
    return { onay: !ayr.length, ipucu: kis, ayrinti: ayr };
  }

  // ---------------------------------------------------------------- yönergeler (sunucu.py adim_bilgi)
  const PDF = 'Listeyi açın → <b>Yazdır</b> → yazıcı: <b>Microsoft Print to PDF</b> → kaydedin. Ya da yazdırma ekranındaki <b>Excel olarak sakla</b> ile .xls kaydedin. Dosyayı aşağıya yükleyin.';
  function cekilenAd(od, durum) {
    const ce = od.cekilme; if (!durum.lot) return 'gelmeyen sporcu';
    const m = od.yol[durum.lot]['e' + ce.tur].masalar[ce.masa - 1];
    const s = od.sporcular.find(x => x.id === m[ce.renk === 's' ? 's' : 'b']);
    return gorunen(s);
  }
  function adimBilgi(od, durum, a) {
    const it = od.itiraz, ce = od.cekilme, n = a.tur;
    if (a.tip === 'esl' && n === 1) return ['1. tur eşlendirmesi', [
      '<b>Hazırlık:</b> <i>Katılımcı listesi</i> Excel\'ini indirin, <b>NAT Oluşturucu</b> ile NAT dosyasına çevirin.',
      `Swiss Manager: <b>Dosya → Yeni turnuva → İsviçre sistemi</b>. Turnuva adı: <b>${od.ad}</b>, tur sayısı <b>${od.tur_sayisi}</b>.`,
      '<b>Eşitlik bozma</b> (TAZOF sırası): Buchholz −1 (en kötü atılır) → Sonneborn-Berger → Buchholz toplamı → aralarındaki maç → galibiyet sayısı.',
      'NAT dosyasını yükleyin (<b>Rating listeleri → Kuvvet derecesi yükle</b>, Unicode işaretli), sporcuları çekin, <b>Giriş → Başlangıç listesini sırala</b> (alfabetik).',
      '<b>Eşlendirme → 1. tur</b>: sistem <b>FIDE (Gacrux) local</b> (varsayılan; JaVaFo bazı bilgisayarlarda hata verir). <b>Renk no.1</b> için kurayı siz çekin: <b>Beyaz ya da Siyah</b>, ikisi de olur; sistem hangisini seçtiğinizi kendisi anlar.',
      '<b>Listeler → Eşlendirme</b>. ' + PDF]];
    if (a.tip === 'esl' && a.ilk) return [`${n}. tur eşlendirmesi`, [`${n - 1}. tur sonuçlarını girdiniz. Şimdi <b>${n}. turu eşlendirin</b>.`, '<b>Listeler → Eşlendirme</b>. ' + PDF]];
    if (a.tip === 'duzelt') return [`İTİRAZ: ${n}. tur sonucunu düzeltin`, [
      `<b>${n}. tur masa ${it.masa}</b> için itiraz geldi. Hakem kâğıdına bakıldı: doğru sonuç <b>${SONUC_YAZI[it.dogru]}</b>.`,
      `${n + 1}. tur eşlendirmesini <b>silin</b>: üstteki tur kutusundan <b>${n}. tura</b> dönün, <b>Diğer → Seçenekler → Turları sil</b> (${n + 1}. tur silinir).`,
      `${n}. tur masa ${it.masa} sonucunu <b>${SONUC_YAZI[it.dogru]}</b> yapın.`,
      `<b>Listeler → Sonuçlar</b> (F9; ${n}. tur, sonuçlu, düzeltilmiş). ` + PDF]];
    if (a.tip === 'esl') {
      const ek = [];
      if (it && n === it.tur + 1) ek.push(`Düzelttiğiniz ${it.tur}. tura göre <b>${n}. turu yeniden eşlendirin</b>.`);
      else if (ce && n === ce.tur + 1) {
        const kim = cekilenAd(od, durum);
        ek.push(`Önce <b>${kim}</b> turnuvadan çıkarılır: <b>Eşlendirme → Sporcu çıkart</b> → ${kim} → <b>Kalan turları eşlendirme</b> → Tamam. <b>Giriş → Sporcular → Sil</b> kullanmayın; oynadığı turlar da silinir.`);
        ek.push(`Sonra <b>${n}. turu eşlendirin</b>.`);
      } else ek.push(`${n - 1}. tur sonuçlarını girdiyseniz <b>${n}. turu eşlendirin</b>.`);
      return [`${n}. tur eşlendirmesi`, [...ek, '<b>Listeler → Eşlendirme</b>. ' + PDF]];
    }
    return ['Final sıralaması', [`${od.tur_sayisi}. tur sonuçlarını girin.`, '<b>Listeler → Final sıralaması</b> (puan ve eşitlik bozma sütunlarıyla). ' + PDF]];
  }
  function sonucNotu(od, durum, tur) {
    const it = od.itiraz, ce = od.cekilme, notlar = [];
    if (ce && tur.tur === ce.tur) {
      const kim = cekilenAd(od, durum);
      notlar.push(`Masa ${ce.masa}: <b>${kim}</b> maça gelmedi → sonucu <b>hükmen</b> girin (${ce.renk === 's' ? '2. oyuncu gelmedi, kısayol 4' : '1. oyuncu gelmedi, kısayol 5'}). ${kim} turnuvadan çekildi.`);
    }
    if (it && tur.tur === it.tur && durum.onay['d' + it.tur]) notlar.push(`Masa ${it.masa}: itiraz sonrası doğru sonuç <b>${SONUC_YAZI[it.dogru]}</b> (düzeltildi).`);
    return notlar;
  }
  // onaylı adımlara göre açılan sonuç tabloları
  function acikSonuclar(od, durum) {
    if (!durum.lot) return [];
    const turlar = od.adimlar.filter(a => a.tip === 'esl' && !a.ilk && durum.onay[a.id]).map(a => a.tur);
    return od.acik[durum.lot].filter(t => turlar.includes(t.tur));
  }

  // ---------------------------------------------------------------- dosyadan satırlar (okuyucu.py satirlar)
  function hucre(v) {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return `${String(v.getDate()).padStart(2, '0')}.${String(v.getMonth() + 1).padStart(2, '0')}.${v.getFullYear()}`;
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
    return String(v).trim();
  }
  function tur(b) {
    const u = new Uint8Array(b.slice(0, 8));
    if (String.fromCharCode(...u.slice(0, 5)) === '%PDF-') return 'pdf';
    if (u[0] === 0x50 && u[1] === 0x4b) return 'xlsx';
    if ([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((x, i) => u[i] === x)) return 'xls';
    return null;
  }
  async function satirlar(buf, ad, lib) {
    let t = tur(buf); ad = (ad || '').toLowerCase();
    if (!t) {
      if (/\.(png|jpe?g|heic|webp)$/.test(ad)) throw new Error("Ekran görüntüsü okunamıyor. Swiss Manager'da Yazdır → PDF ya da Excel olarak sakla ile kaydedin");
      if (/\.(txt|csv)$/.test(ad)) return new TextDecoder().decode(buf).split(String.fromCharCode(10)).map(x => x.replace(String.fromCharCode(13), "")).filter(x => x.trim());
      throw new Error('Desteklenmeyen dosya türü. PDF, XLS ya da XLSX yükleyin.');
    }
    if (t === 'pdf') {
      const doc = await lib.pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
      const out = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const c = await (await doc.getPage(p)).getTextContent();
        const sat = [];
        for (const it of c.items) {
          if (!it.str || !it.str.trim()) continue;
          const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || 10;
          let s = sat.find(q => Math.abs(q.y - y) < Math.max(2, h * 0.35));
          if (!s) { s = { y, p: [] }; sat.push(s); }
          s.p.push({ x, w: it.width, t: it.str, h });
        }
        sat.sort((a, b) => b.y - a.y);
        for (const s of sat) {
          s.p.sort((a, b) => a.x - b.x);
          let m = '', son = null;
          for (const q of s.p) { if (son !== null && q.x - son > q.h * 0.15) m += '   '; m += q.t; son = q.x + q.w; }
          if (m.trim()) out.push(m);
        }
      }
      return out;
    }
    const wb = lib.XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: t === 'xlsx' });
    const out = [];
    for (const n of wb.SheetNames) {
      const rows = lib.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: false });
      for (const r of rows) { const x = r.map(hucre).join('   '); if (x.trim()) out.push(x); }
    }
    return out;
  }

  const SW = { satirlar, katla, gorunen, Katli, desenler, bul, oku, kontrol, ipucu, adimBilgi, sonucNotu, acikSonuclar, fmt, SONUC_YAZI };
  if (typeof module !== 'undefined' && module.exports) module.exports = SW; else kok.SW = SW;
})(typeof window !== 'undefined' ? window : globalThis);
