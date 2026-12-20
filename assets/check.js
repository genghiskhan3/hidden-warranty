/* Receipt checker: reads a repair invoice in the browser (pasted text, or a PDF read by the bundled pdf.js),
   finds the VIN, date, mileage, amount and parts, and matches them to programs in data.json.
   Nothing leaves the browser, except the optional NHTSA VIN lookup, which runs only when its button is pressed. */
"use strict";
(function () {
  const $ = id => document.getElementById(id);
  const text = $("rc-text"), file = $("rc-file"), out = $("rc-results"), facts = $("rc-facts"), vinBox = $("rc-vin"), vinBtn = $("rc-vin-lookup");
  const BASE = (document.currentScript && document.currentScript.src) || document.baseURI;
  if (!text) return;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  let data = null, decoded = null;
  fetch("data.json").then(r => r.json()).then(d => { data = d; run(); }).catch(() => { out.textContent = "Could not load the program list."; });

  // --- VIN: find, validate (check digit), decode year and make offline -------------------------------------
  const VALS = {A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9};
  const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
  function vinOk(v) {
    let sum = 0;
    for (let i = 0; i < 17; i++) { const c = v[i]; sum += (/\d/.test(c) ? +c : VALS[c]) * WEIGHTS[i]; }
    const check = sum % 11 === 10 ? "X" : String(sum % 11);
    return v[8] === check;
  }
  function findVin(t) {
    const all = (t.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g) || []).filter(v => /\d/.test(v) && /[A-Z]/.test(v));
    return all.find(vinOk) || all[0] || "";
  }
  const YEAR_CODES = "ABCDEFGHJKLMNPRSTVWXY123456789";
  function vinYear(v) {
    const i = YEAR_CODES.indexOf(v[9]);
    if (i < 0) return null;
    const now = new Date().getFullYear() + 1;
    // codes repeat every 30 years; for cars built since 2010 position 7 is a letter in North America
    let y = 1980 + i;
    while (y + 30 <= now) y += 30;
    if (/\d/.test(v[6]) && y >= 2010) y -= 30;
    return y >= 1981 ? y : null;
  }
  // world manufacturer identifiers (first 3 characters) for the makes on the site
  const WMI = {"1FA": "FORD", "1FB": "FORD", "1FC": "FORD", "1FD": "FORD", "1FM": "FORD", "1FT": "FORD", "1ZV": "FORD", "2FA": "FORD", "2FM": "FORD", "2FT": "FORD", "3FA": "FORD", "3FT": "FORD", "3FM": "FORD",
    "1LN": "LINCOLN", "2LM": "LINCOLN", "5LM": "LINCOLN", "1G1": "CHEVROLET", "1GC": "CHEVROLET", "1GN": "CHEVROLET", "2G1": "CHEVROLET", "3G1": "CHEVROLET", "3GN": "CHEVROLET", "3GC": "CHEVROLET", "KL7": "CHEVROLET", "KL8": "CHEVROLET",
    "1GT": "GMC", "1GK": "GMC", "2GT": "GMC", "3GT": "GMC", "3GK": "GMC", "1G4": "BUICK", "KL4": "BUICK", "5GA": "BUICK", "1G6": "CADILLAC", "1GY": "CADILLAC",
    "1C4": "JEEP", "1J4": "JEEP", "1J8": "JEEP", "ZAC": "JEEP", "1C3": "CHRYSLER", "2C3": "CHRYSLER", "2C4": "CHRYSLER", "1B3": "DODGE", "2B3": "DODGE", "2D3": "DODGE", "3D4": "DODGE", "1C6": "RAM", "3C6": "RAM", "3C7": "RAM", "1D7": "RAM", "3D7": "RAM",
    "JTD": "TOYOTA", "JTE": "TOYOTA", "JTM": "TOYOTA", "JTN": "TOYOTA", "JTK": "TOYOTA", "4T1": "TOYOTA", "4T3": "TOYOTA", "5TD": "TOYOTA", "5TF": "TOYOTA", "5TN": "TOYOTA", "2T1": "TOYOTA", "2T3": "TOYOTA", "3TM": "TOYOTA",
    "JTH": "LEXUS", "JTJ": "LEXUS", "2T2": "LEXUS", "58A": "LEXUS", "1HG": "HONDA", "2HG": "HONDA", "2HK": "HONDA", "5FN": "HONDA", "5J6": "HONDA", "7FA": "HONDA", "JHM": "HONDA", "19X": "HONDA", "19U": "ACURA", "5J8": "ACURA", "JH4": "ACURA",
    "1N4": "NISSAN", "1N6": "NISSAN", "3N1": "NISSAN", "5N1": "NISSAN", "JN1": "NISSAN", "JN8": "NISSAN", "3N6": "NISSAN", "JNK": "INFINITI", "5N3": "INFINITI",
    "KMH": "HYUNDAI", "5NP": "HYUNDAI", "5NM": "HYUNDAI", "KM8": "HYUNDAI", "KNA": "KIA", "KND": "KIA", "5XX": "KIA", "5XY": "KIA", "JF1": "SUBARU", "JF2": "SUBARU", "4S3": "SUBARU", "4S4": "SUBARU",
    "JM1": "MAZDA", "JM3": "MAZDA", "3MZ": "MAZDA", "3MV": "MAZDA", "3VW": "VOLKSWAGEN", "1VW": "VOLKSWAGEN", "WVW": "VOLKSWAGEN", "WVG": "VOLKSWAGEN", "WAU": "AUDI", "WA1": "AUDI",
    "WBA": "BMW", "WBS": "BMW", "WBX": "BMW", "5UX": "BMW", "5YM": "BMW", "WDD": "MERCEDES-BENZ", "WDC": "MERCEDES-BENZ", "W1K": "MERCEDES-BENZ", "W1N": "MERCEDES-BENZ", "4JG": "MERCEDES-BENZ", "55S": "MERCEDES-BENZ",
    "YV1": "VOLVO", "YV4": "VOLVO", "5YJ": "TESLA", "7SA": "TESLA", "SAL": "LAND ROVER", "SAJ": "JAGUAR", "ZFA": "FIAT", "3C3": "FIAT", "ZAR": "ALFA ROMEO", "JA4": "MITSUBISHI", "JA3": "MITSUBISHI", "ML3": "MITSUBISHI"};

  // --- invoice facts -----------------------------------------------------------------------------------
  function findAmount(t) {
    const lines = t.split(/\n/);
    const money = s => (s.match(/\$?\s?(\d{1,3}(?:,\d{3})*|\d+)\.\d{2}\b/g) || []).map(m => +m.replace(/[$,\s]/g, ""));
    for (const re of [/(grand|invoice|amount due|balance due|total due|customer pay|total)/i]) {
      const hits = lines.filter(l => re.test(l) && !/sub\s*-?total|tax/i.test(l)).flatMap(money);
      if (hits.length) return Math.max(...hits);
    }
    const all = money(t);
    return all.length ? Math.max(...all) : null;
  }
  function findDate(t) {
    const m = t.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/) || null;
    // US invoices: month/day/year. Returned as YYYY-MM-DD for the letter's date field.
    if (m) { let y = +m[3]; if (y < 100) y += 2000; if (+m[1] <= 12 && +m[2] <= 31) return `${y}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`; }
    const n = t.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2}),? (\d{4})\b/i);
    if (!n) return "";
    const mo = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(n[1].toLowerCase()) / 3 + 1;
    return `${n[3]}-${String(mo).padStart(2, "0")}-${n[2].padStart(2, "0")}`;
  }
  function findMiles(t) {
    const m = t.match(/(?:mileage|odometer|odo|miles?\s*in|in\s*miles|mi\s*in)[^0-9]{0,12}(\d{1,3}(?:,\d{3})+|\d{3,7})/i);
    return m ? m[1].replace(/,/g, "") : "";
  }
  const STOP = new Set("the and for with from this that are was has have not all any per new used labor parts part each total tax shop fee fees warranty extension program coverage covered customer vehicle repair replace replaced replacement assembly assy inspect check service".split(" "));
  const words = s => (s.toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !STOP.has(w));

  // --- matching ------------------------------------------------------------------------------------------
  function findModel(make, t) {
    const m = data.makes[make];
    if (!m) return "";
    const up = " " + t.toUpperCase().replace(/[^A-Z0-9]+/g, " ") + " ";
    let best = "";
    Object.keys(m.models).forEach(k => { const n = " " + k.replace(/[^A-Z0-9]+/g, " ") + " "; if (up.includes(n) && k.length > best.length) best = k; });
    return best;
  }
  function run() {
    if (!data) return;
    const t = text.value;
    const vin = (vinBox.value || findVin(t)).toUpperCase().trim();
    if (!vinBox.value && vin) vinBox.value = vin;
    let make = decoded && decoded.make ? decoded.make : (vin.length === 17 ? WMI[vin.slice(0, 3)] || "" : "");
    if (!make) make = Object.keys(data.makes).find(k => new RegExp("\\b" + k.replace(/[^A-Z]/g, ".?") + "\\b", "i").test(t)) || "";
    let year = decoded && decoded.year ? decoded.year : (vin.length === 17 ? vinYear(vin) : null);
    if (!year) { const y = t.match(/\b(19[89]\d|20[0-3]\d)\b/); year = y ? +y[1] : null; }
    let model = decoded && decoded.model ? Object.keys((data.makes[make] || {}).models || {}).find(k => k === decoded.model.toUpperCase()) || "" : "";
    if (!model) model = findModel(make, t);
    const f = {vin, make, model, year, amount: findAmount(t), date: findDate(t), miles: findMiles(t)};
    const m = data.makes[make];
    facts.innerHTML = t.trim() || vin ? `<p class="meta">Found: ${[
      vin ? "VIN " + esc(vin) + (vin.length === 17 && !vinOk(vin) ? " (check digit doesn't match: check for a typo)" : "") : "no VIN",
      m ? esc(m.n) + (model ? " " + esc(m.models[model].n) : "") : "make not recognised",
      year ? "model year " + year : "", f.date ? "date " + esc(f.date) : "", f.miles ? esc(f.miles) + " miles" : "",
      f.amount ? "total $" + f.amount.toFixed(2) : ""].filter(Boolean).join(" · ")}</p>` : "";
    if (!m) { out.innerHTML = t.trim() ? "<p>Choose or paste text that names the make, or add the VIN.</p>" : ""; return; }
    const ids = new Map();
    Object.entries(m.models).forEach(([k, mod]) => {
      if (model && k !== model) return;
      Object.entries(mod.y).forEach(([y, list]) => { if (!year || !y || +y === year) list.forEach(i => ids.set(i, (ids.get(i) || 0) + (y ? 1 : 0))); });
    });
    const inv = new Set(words(t));
    const scored = [...ids.keys()].map(i => {
      const p = data.programs[i];
      if (!p) return null;
      const hits = [...new Set(words(p.t + " " + (p.c || "")))].filter(w => inv.has(w));
      return {i, p, hits, score: hits.length * 10 + (p.r === "yes" ? 3 : 0)};
    }).filter(Boolean).sort((a, b) => b.score - a.score || b.p.d.localeCompare(a.p.d));
    const strong = scored.filter(x => x.hits.length);
    const list = (strong.length ? strong : scored).slice(0, 15);
    const what = `${year || ""} ${m.n}${model ? " " + m.models[model].n : ""}`.trim();
    if (!list.length) { out.innerHTML = `<p>No warranty extension on file for the ${esc(what)}.</p>`; return; }
    const prefill = new URLSearchParams();
    if (vin) prefill.set("vin", vin);
    if (f.date) prefill.set("date", f.date);
    if (f.miles) prefill.set("miles", f.miles);
    if (f.amount) prefill.set("amount", f.amount.toFixed(2));
    prefill.set("vehicle", what);
    const badge = r => r === "yes" ? '<span class="badge yes">Refunds past repairs</span>' : r === "no" ? '<span class="badge no">No refund for past repairs</span>' : '<span class="badge maybe">Refund: see the bulletin</span>';
    out.innerHTML = `<p>${strong.length ? `${strong.length} program${strong.length > 1 ? "s" : ""} for the ${esc(what)} mention parts on this invoice:` :
      `Nothing on this invoice matches a program's parts by name. All programs for the ${esc(what)}:`}</p>` +
      list.map(x => `<article class="card"><h3><a href="p/${esc(x.i)}.html">${esc(x.p.t)}</a></h3><p>${badge(x.p.r)}` +
        (x.hits.length ? ` <span class="meta">matches: ${esc(x.hits.slice(0, 5).join(", "))}</span>` : "") + `</p>` +
        (x.p.r === "yes" ? `<p><a class="button" href="p/${esc(x.i)}.html#letter?${esc(withWork(prefill, x.hits, t))}">Write the refund letter with these details</a></p>` : "") +
        `</article>`).join("");
  }

  // the invoice line that names the matched part, without prices, becomes "what was repaired"
  function withWork(params, hits, t) {
    const q = new URLSearchParams(params);
    const line = t.split(/\n/).find(l => hits.some(h => l.toLowerCase().includes(h)));
    if (line) q.set("work", line.replace(/\$?\s?\d[\d,]*\.\d{2}/g, "").replace(/\s+/g, " ").trim().slice(0, 120));
    return q.toString();
  }

  // --- OCR for photos and scans: the bundled Tesseract (English), loaded only when needed ------------------
  const say = html => { facts.innerHTML = '<p class="meta">' + html + "</p>"; };
  let ocrWorker = null;
  async function ocr(images) {
    if (!window.Tesseract) {
      say("Loading the text reader (about 7 MB, once)…");
      await new Promise((ok, bad) => { const s = document.createElement("script"); s.src = new URL("ocr/tesseract.min.js", BASE).href; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
    }
    if (!ocrWorker) {
      ocrWorker = await window.Tesseract.createWorker("eng", 1, {
        workerPath: new URL("ocr/worker.min.js", BASE).href, corePath: new URL("ocr/", BASE).href,
        langPath: new URL("ocr/", BASE).href, gzip: true, workerBlobURL: false, cacheMethod: "none",
        logger: m => { if (m.status === "recognizing text") say(`Reading the image in your browser… ${Math.round(m.progress * 100)}%`); }});
    }
    const out = [];
    for (const img of images) out.push((await ocrWorker.recognize(img)).data.text);
    return out.join("\n");
  }

  // --- PDF: the text layer with the bundled pdf.js; scanned pages go through OCR (no upload) -----------------
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    let fromImage = false;
    try {
      if (f.type.startsWith("image/")) {
        fromImage = true;
        text.value = await ocr([f]);
      } else {
        say("Reading the PDF in your browser…");
        const pdfjs = await import(new URL("pdfjs/pdf.min.js", BASE).href);
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs/pdf.worker.min.js", BASE).href;
        const doc = await pdfjs.getDocument({data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false}).promise;
        const pages = [];
        for (let n = 1; n <= Math.min(doc.numPages, 10); n++) {
          const c = await (await doc.getPage(n)).getTextContent();
          let line = [], lastY = null;
          const rows = [];
          c.items.forEach(it => { const y = Math.round(it.transform[5]); if (lastY !== null && Math.abs(y - lastY) > 2) { rows.push(line.join(" ")); line = []; } line.push(it.str); lastY = y; });
          rows.push(line.join(" "));
          pages.push(rows.join("\n"));
        }
        text.value = pages.join("\n");
        if (!text.value.replace(/\s/g, "").length) {          // a scan: draw up to 3 pages and read them
          const imgs = [];
          for (let n = 1; n <= Math.min(doc.numPages, 3); n++) {
            const page = await doc.getPage(n), vp = page.getViewport({scale: 2});
            const cv = document.createElement("canvas");
            cv.width = vp.width; cv.height = vp.height;
            await page.render({canvasContext: cv.getContext("2d"), viewport: vp}).promise;
            imgs.push(cv);
          }
          fromImage = true;
          text.value = await ocr(imgs);
        }
      }
      if (!text.value.trim()) say("No text found. Type the VIN, date and total instead.");
      else facts.innerHTML = "";
      run();
      if (fromImage && text.value.trim()) facts.insertAdjacentHTML("beforeend", '<p class="meta">Read from an image: check these numbers against your invoice, and fix the text above if needed.</p>');
    } catch (e) {
      say("Couldn't read that file here. Paste the invoice text instead.");
    }
  };

  // --- optional VIN lookup at NHTSA: the only thing that leaves the browser, and only on request -----------
  vinBtn.onclick = async () => {
    const vin = vinBox.value.toUpperCase().trim();
    const msg = $("rc-vin-msg");
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) { msg.textContent = "A VIN has 17 letters and numbers (no I, O or Q)."; return; }
    msg.textContent = "Asking NHTSA…";
    try {
      const r = await fetch("https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/" + encodeURIComponent(vin) + "?format=json");
      const row = ((await r.json()).Results || [])[0] || {};
      if (!row.Make) throw new Error("no answer");
      decoded = {make: (row.Make || "").toUpperCase(), model: row.Model || "", year: +row.ModelYear || null};
      msg.textContent = `NHTSA says: ${row.ModelYear || ""} ${row.Make || ""} ${row.Model || ""}${row.Trim ? " " + row.Trim : ""}.`;
      run();
    } catch (e) {
      msg.textContent = "NHTSA's VIN service didn't answer from this page. The year and make below come from the VIN itself; choose the model by pasting more of the invoice.";
    }
  };
  let timer;
  [text, vinBox].forEach(el => el.addEventListener("input", () => { decoded = null; clearTimeout(timer); timer = setTimeout(run, 250); }));
})();
