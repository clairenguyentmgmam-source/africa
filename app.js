/*
 * Trang pitch MIB/IB cùng TMGM: render toàn bộ từ window.MIB (content.js).
 * - Bản Africa: chỉ tiếng Anh
 * - Đối tượng MIB/IB: trong danh sách slide (nút menu) hoặc ?a=ib
 * - Trình bày: nút "Present", phím P, hoặc ?present
 * Logic tính toán nằm ở calc.js, dates.js (có test trong tests/).
 */
(function () {
  const D = window.MIB, C = window.MIBCalc, Dt = window.MIBDates, S = D.sections, P = D.presenter;
  const PR = window.PROMOS; // dữ liệu trang ưu đãi (promotions/promos-data.js)
  const ORDER = ["bia", "phap-ly", "co-che", "nam-dong", "tai-khoan", "ecn-q4", "ecn-calc", "lich-tien", "m4", "uu-dai", "km-khac", "bat-dau", "khong-ho-tro"];
  const RISK = new Set(["co-che", "nam-dong", "tai-khoan", "ecn-q4", "ecn-calc", "m4", "uu-dai", "km-khac", "bat-dau"]);
  const LOCALE = { en: "en-US", vi: "vi-VN", zh: "zh-TW" };
  const app = document.getElementById("app");
  const $ = (sel) => document.querySelector(sel);

  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* trình duyệt chặn storage: bỏ qua */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } },
  };
  const qs = new URLSearchParams(location.search);
  const pick = (v, ok, dflt) => (ok.includes(v) ? v : dflt);

  // "Hôm nay": meta.today (YYYY-MM-DD) cho phép cố định ngày khi test; để trống thì dùng giờ máy.
  const now = () => (D.meta.today ? new Date(`${D.meta.today}T12:00:00`) : new Date());
  const pad2 = (n) => String(n).padStart(2, "0");
  const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const daysLeft = () => Math.ceil((new Date(`${D.meta.ecnQ4End}T23:59:59`) - now()) / 864e5);
  const ecnActive = () => daysLeft() > 0;

  const state = {
    lang: "en",
    aud: pick(qs.get("a") || store.get("mib-aud"), ["mib", "ib"], "mib"),
    present: qs.has("present"),
    idx: 0, step: 0, notes: false, started: 0, cur: null, menu: false,
    ecn: { ...D.ecn.defaults }, metal: "fx",
    client: { ...D.clientCashback.defaults }, extra: { filter: "all" },
    pay: { trade: isoOf(now()), apply: null, on: {}, calMonth: null },
    ns: "", // ô kiểm tra quốc gia ở slide Không hỗ trợ
    // Slide "IB/MIB là gì": sơ đồ theo vai trò (mặc định theo đối tượng) và loại tài khoản của ví dụ 1 lot
    how: { role: (qs.get("a") || store.get("mib-aud")) === "ib" ? "ib" : "mib", acc: "STD" },
    banner: true, first: true,
  };

  // ---------- helpers ----------
  const L = (x) => {
    if (x == null) return "";
    if (typeof x !== "object" || Array.isArray(x)) return x;
    if ("mib" in x || "ib" in x) return L(x[state.aud] ?? x.mib);
    return x[state.lang] ?? x.en;
  };
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ""));
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const loc = () => LOCALE[state.lang];
  const num = (n, d = 0) => new Intl.NumberFormat(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  const usd = (n, d = 0) => ({ vi: `${num(n, d)} USD`, zh: `${num(n, d)} 美元` })[state.lang] || `USD ${num(n, d)}`;
  const kf = (n) => num(n / 1000) + "k";
  const lot = (n) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 2 }).format(n);
  const dfmt = (iso) => new Intl.DateTimeFormat(loc(), { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const ic = (name, cls = "") => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  // Ảnh thật đặt trong mib-pitch/img/; thiếu file thì imgFail() thay bằng khung placeholder ghi tên file cần thêm.
  const img = (file, alt, cls = "", icon = "image", pos = "") =>
    `<img src="img/${file}" alt="${esc(alt)}" class="${cls}" data-f="${file}" data-ic="${icon}"${pos ? ` style="object-position:${pos}"` : ""} onerror="imgFail(this)">`;
  const logo = (file = "logo-tmgm-white.webp", cls = "") =>
    `<img src="img/${file}" alt="TMGM" class="logo ${cls}" data-wm="1" onerror="imgFail(this)">`;

  window.imgFail = (el) => {
    if (el.classList.contains("award")) return el.remove(); // huy hiệu chỉ hiện khi đã có award.webp
    if (el.classList.contains("avatar")) { // chưa có ảnh chân dung: hiện chữ cái đầu của tên
      const m = document.createElement("div");
      m.className = "ph " + el.className;
      m.setAttribute("role", "img");
      m.setAttribute("aria-label", el.alt);
      m.textContent = el.alt.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
      return el.replaceWith(m);
    }
    const d = document.createElement(el.dataset.wm ? "span" : "div");
    d.className = (el.dataset.wm ? "wordmark " : "ph ") + el.className;
    if (el.dataset.wm) d.innerHTML = "TMGM<i></i>";
    else {
      d.setAttribute("role", "img");
      d.setAttribute("aria-label", el.alt);
      d.innerHTML = ic(el.dataset.ic || "image") + "<span></span><code></code>";
      d.querySelector("span").textContent = el.alt;
      d.querySelector("code").textContent = "img/" + el.dataset.f;
    }
    el.replaceWith(d);
  };

  const visible = () => ORDER.filter((id) => !S[id].hidden && (state.aud === "mib" || S[id].part !== "mib"));
  const mainCount = () => visible().length;
  const numOf = (id) => String(visible().indexOf(id) + 1).padStart(2, "0");
  const menuLabel = (id) => (id === "bia" ? L(D.ui.menu) : `${numOf(id)} · ${L(S[id].label)}`);

  const head = (id, title) =>
    `<header class="sec-head"><p class="eyebrow">${numOf(id)} · ${L(S[id].label)}</p><h2 id="h-${id}" class="statement">${(title ?? L(S[id].title)).replace(/Sub-IB/g, '<span class="nw">Sub-IB</span>')}</h2></header>`;
  // Nút gập: ẩn đoạn chữ phụ, bấm mới mở (in PDF thì tự mở hết)
  const foldSum = (label, icon) => `<summary class="fold-sum"><span class="fold-ic">${ic(icon)}</span><span>${L(label)}</span>${ic("chevron", "fold-chev")}</summary>`;
  const fold = (label, inner, icon = "file") => `<details class="fold">${foldSum(label, icon)}<div class="fold-body">${inner}</div></details>`;
  const risk = () => `<p class="risk">${ic("alert")}<span>${L(D.ui.risk)}</span></p>`;
  const sec = (id, inner, cls = "", title) =>
    `<section id="${id}" class="sec ${cls}" aria-labelledby="h-${id}"><div class="wrap">${head(id, title)}${inner}${RISK.has(id) ? risk() : ""}</div></section>`;
  const countdown = () => {
    const n = daysLeft();
    return n > 0 ? `<p class="badge badge--lime">${ic("zap")}${fill(L(D.ui.countdown), { n })}</p>` : "";
  };
  // Đăng ký đối tác: một link duy nhất (meta.register.global), mở tab mới
  const regLink = (cls, inner) =>
    `<a class="${cls}" href="${esc(D.meta.register.global)}" target="_blank" rel="noopener" data-reg="global">${inner}<span class="sr-only"> (${L(D.ui.reg.newTab)})</span></a>`;
  // Nút đăng ký ở bìa, slide cuối, footer
  const registerPair = (size = "") => `<div class="reg-pair" role="group" aria-label="${esc(L(D.ui.reg.choose))}">${regLink(`btn btn--lime ${size}`, `${ic("globe")}<span>${fill(L(D.ui.reg.btn), { r: L(D.ui.reg.global) })}</span>${ic("ext", "reg-ext")}`)}</div>`;
  // Header
  const registerMenu = () => regLink("btn btn--lime btn--sm", `${ic("user-plus")}<span>${L(D.ui.register)}</span>${ic("ext", "reg-ext")}`);
  const segBtns = (act, opts, cur, label) =>
    `<div class="seg" role="group" aria-label="${esc(label)}">${opts
      .map(([v, t]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`)
      .join("")}</div>`;

  // ---------- đồ họa ----------
  const rays = () => {
    let r = "";
    for (let i = 0; i < 5; i++) {
      const a = ((-90 + i * 72) * Math.PI) / 180;
      const x = (200 + 150 * Math.cos(a)).toFixed(1), y = (200 + 150 * Math.sin(a)).toFixed(1);
      r += `<line class="ray" style="--d:${i * 0.18}s" x1="200" y1="200" x2="${x}" y2="${y}"/><circle class="ray-end" style="--d:${i * 0.18}s" cx="${x}" cy="${y}" r="8"/>`;
    }
    return `<svg viewBox="0 0 400 400"><defs><radialGradient id="glow"><stop offset="0" stop-color="#2EA3F2" stop-opacity=".55"/><stop offset="1" stop-color="#2EA3F2" stop-opacity="0"/></radialGradient></defs><circle cx="200" cy="200" r="120" fill="url(#glow)"/>${r}<circle class="ray-core" cx="200" cy="200" r="24"/></svg>`;
  };

  const night = () => {
    const stars = [[40, 40], [90, 70], [150, 30], [260, 50], [370, 140], [60, 110], [190, 80], [350, 30]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff" opacity=".7"/>`).join("");
    return `<svg viewBox="0 0 400 300" aria-hidden="true">
      <rect width="400" height="300" rx="20" fill="#0B1F4D"/>${stars}
      <circle cx="320" cy="64" r="26" fill="#F3E7B3"/><circle cx="333" cy="55" r="24" fill="#0B1F4D"/>
      <line x1="220" y1="26" x2="220" y2="222" stroke="#2EA3F2" stroke-width="2" stroke-dasharray="5 6" opacity=".8"/>
      <text x="227" y="42" fill="#2EA3F2" font-size="13" font-family="inherit">00:00</text>
      <polyline points="16,170 56,150 92,162 128,128 164,140 200,112 236,124 272,98 308,110 344,86 384,96" fill="none" stroke="#E8C46A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      <text x="18" y="196" fill="#E8C46A" font-size="12" font-family="inherit">XAUUSD</text>
      <g fill="#E8C46A" stroke="#B8932F" stroke-width="1.5"><circle cx="220" cy="146" r="7"/><circle cx="213" cy="176" r="7"/><circle cx="226" cy="204" r="7"/></g>
      <rect x="176" y="226" width="88" height="50" rx="10" fill="#1F5FD6"/><rect x="238" y="240" width="26" height="20" rx="5" fill="#2EA3F2"/>
      <text x="190" y="258" fill="#fff" font-size="17" font-weight="700" font-family="inherit">IB</text>
    </svg>`;
  };

  // TMGM Points (luôn bật): USD/lot khách nhận lại, mặc định trừ vào chi phí khách
  const ptsLot = () => C.pointsPerLot(D.points);
  const ptsRef = () => D.points.cashback.find((c) => c.usd === D.points.refUsd);

  // Cặp thanh rebate / chi phí khách, cùng thang đo; đoạn sọc cuối thanh chi phí = phần Points trả lại khách
  const pairs = () => {
    const [kr, kc] = state.metal === "fx" ? ["fx", "costFx"] : ["gold", "costGold"];
    const top = Math.max(...D.accounts.map((a) => a[kc]));
    return D.accounts.map((a) => `<div class="pair"><span class="pair-name">${a.name}</span><div class="pair-bars">
      <div class="hbar hbar--rebate" style="width:${(a[kr] / top) * 100}%"><span>${num(a[kr])}</span></div>
      <div class="hbar hbar--cost" style="width:${(a[kc] / top) * 100}%"><span>~${num(a[kc])}</span></div></div></div>`).join("");
  };

  // Bậc thang ECN Q4; bậc đang sáng theo net deposit nhập ở slide "Cách tính Q4"
  const q4stairs = () => {
    const s = S["ecn-q4"], E = D.ecn, qi = C.ecnTier(E.tiers, state.ecn.deposit), last = E.tiers.length - 1;
    const fx = (t) => C.ecnRate(E.base.fx, t.fxUp), lo = fx(E.tiers[0]), hi = fx(E.tiers[last]);
    return E.tiers.map((t, i) => `<div class="stair${i === qi ? " is-on" : ""}${i === last ? " is-top" : ""}" style="--h:${40 + ((fx(t) - lo) / (hi - lo)) * 55}%">
      <div class="stair-val"><b>${num(fx(t), 1)}</b><small>${L(s.gold)} ${num(C.ecnRate(E.base.gold, t.goldUp), 1)}</small></div>
      <div class="stair-bar"></div><span class="stair-x">${kf(t.min)}${i === last ? "+" : ""}</span></div>`).join("");
  };

  const ecnStep2 = () => {
    const s = S["ecn-calc"], r = C.ecnMonth(state.ecn, D.ecn);
    return r.tier < 0 ? L(s.noTier) : fill(L(s.tierLine), { d: usd(state.ecn.deposit), fx: r.fxUp, g: r.goldUp });
  };
  const ecnOut = () => {
    const s = S["ecn-calc"], r = C.ecnMonth(state.ecn, D.ecn);
    return `<p class="ecn-row"><span>${L(s.base)}</span><b>${usd(r.base)}</b></p>
      <p class="ecn-row ecn-row--add"><span>${L(s.add)}</span><b>+${usd(r.add)}</b></p>
      <p class="total"><span>${L(s.total)}</span><b>${usd(r.total)}</b></p>
      <p class="ecn-up">${r.add ? `${ic("arrow")} ${fill(L(s.uplift), { p: r.uplift })}` : L(s.noTier)}</p>`;
  };

  // ---------- slide 7: lịch nộp đơn và nhận tiền ----------
  const PAY_ADDONS = ["wed", "day13", "bd5", "bonus", "gift"]; // rebate cơ bản (base) luôn hiện; còn lại là add-on
  const payOn = () => PAY_ADDONS.filter((k) => state.pay.on[k]);
  const paySchedule = () => Dt.schedule({ trade: state.pay.trade, apply: state.pay.apply || undefined, ecnPeriod: D.ecn.period });
  const payMeta = (key) => D.payouts.find((p) => p.key === key);

  const payApplyCell = (r, s) => {
    const a = r.apply;
    if (a.type === "none") return L(s.applyNone);
    if (a.type === "am") return L(s.applyAm);
    if (a.type === "redeem") return fill(L(s.redeemOn), { d: dfmt(a.date) });
    return `${fill(L(s.applyBy), { d: dfmt(a.date) })}${a.weekend ? `<small>${fill(L(s.applyWeekend), { r: dfmt(a.recommended) })}</small>` : ""}${r.late ? `<small class="late">${L(s.late)}</small>` : ""}`;
  };
  const payWhenCell = (r, s) => {
    if (!r.applicable || !r.payout) return `<span class="na">${L(s.outside)}</span>`;
    const p = r.payout;
    if (p.type === "window") return `<b>${dfmt(p.from)} – ${dfmt(p.to)}</b>`;
    if (p.type === "before") return `<b>${fill(L(s.payBefore), { d: dfmt(p.date) })}</b>`;
    return `<b>${dfmt(p.date)}</b>${r.key === "bonus" ? `<small>${fill(L(s.payLatest), { d: dfmt(p.date) })}</small>` : ""}`;
  };
  const payTable = () => {
    const s = S["lich-tien"], on = ["base", ...payOn()];
    const rows = paySchedule().rows.filter((r) => on.includes(r.key));
    return `<table class="tbl tbl--pay"><thead><tr><th scope="col">${L(s.colItem)}</th><th scope="col">${L(s.colApply)}</th><th scope="col">${L(s.colPayout)}</th></tr></thead><tbody>${rows.map((r) => {
      const m = payMeta(r.key);
      return `<tr data-row="${r.key}"><th scope="row"><span class="mark mark--${r.key}">${ic(m.icon)}</span><span><b>${L(m.name)}</b>${r.unconfirmed ? `<small class="pending">${L(s.pending)}</small>` : ""}</span></th><td>${payApplyCell(r, s)}</td><td class="pay-when">${payWhenCell(r, s)}</td></tr>`;
    }).join("")}</tbody></table>`;
  };
  const calFocus = () => {
    const sch = paySchedule();
    return state.pay.calMonth || Dt.focusMonth(sch.rows, ["base", ...payOn()]) || sch.tradeMonth;
  };
  const calendar = () => {
    const s = S["lich-tien"], sch = paySchedule(), on = ["base", ...payOn()], today = isoOf(now());
    const marks = {};
    for (const r of sch.rows) if (on.includes(r.key) && r.applicable) for (const m of r.marks) (marks[m.date] ||= []).push(m.cls);
    const { y, m } = calFocus();
    const off = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let cells = '<span class="day is-empty"></span>'.repeat(off);
    for (let d = 1; d <= days; d++) {
      const iso = `${y}-${pad2(m)}-${pad2(d)}`, wd = Dt.weekday(iso);
      const cls = [...(marks[iso] || []), iso === today && "is-today", (wd === 0 || wd === 6) && "is-weekend"].filter(Boolean).join(" ");
      cells += `<span class="day ${cls}"><span>${d}</span></span>`;
    }
    const t = new Intl.DateTimeFormat(loc(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
    return `<div class="cal-head">
        <button type="button" data-act="cal" data-v="-1" aria-label="${esc(L(D.ui.prev))}">${ic("left")}</button>
        <h3>${t.charAt(0).toUpperCase() + t.slice(1)}</h3>
        <button type="button" data-act="cal" data-v="1" aria-label="${esc(L(D.ui.next))}">${ic("right")}</button>
      </div>
      <div class="cal-grid">${L(s.weekdays).map((w) => `<span class="wd">${w}</span>`).join("")}${cells}</div>`;
  };
  const calLegend = () => ["base", ...payOn()].map((k) => `<li><span class="mark mark--${k}">${ic(payMeta(k).icon)}</span>${L(payMeta(k).name)}</li>`).join("");

  // ---------- section ----------
  const R = {};

  R.bia = () => {
    const s = S.bia;
    return `<section id="bia" class="hero" aria-labelledby="h-bia">
      <div class="hero-mesh" aria-hidden="true"></div>
      <div class="wrap hero-inner">
        <div class="hero-copy">
          ${logo()}
          <h1 id="h-bia" class="hero-title">${L(s.title1)}<br><span class="hl">${L(s.title2)}</span></h1>
          <p class="hero-sub">${L(s.sub)}</p>
          <div class="hero-cta">${registerPair("btn--lg")}${countdown()}</div>
          <div class="presenter">
            ${img("presenter.webp", P.name, "avatar", "user")}
            <div class="presenter-txt"><strong>${P.name}</strong><span>${L(P.title)}</span></div>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">${rays()}</div>
      </div>
    </section>`;
  };

  R["phap-ly"] = () => {
    const s = S["phap-ly"];
    const verify = (r) => `<a class="btn btn--verify" href="${r.url}" target="_blank" rel="noopener"${r.copy ? ` data-copy="${esc(r.copy)}"` : ""} title="${esc(r.entity)}">${ic("shield")}<span>${fill(L(r.copy ? D.ui.verifyOnCopy : D.ui.verifyOn), { r: r.name })}</span>${ic("ext")}</a>`;
    return sec("phap-ly", `<div class="trust">
      <div class="trust-panel mesh">
        <div class="stats">${s.stats.map((x) => `<div class="stat">${ic(x.icon)}<b>${L(x.num)}</b><span>${L(x.label)}</span></div>`).join("")}</div>
        <ul class="regs">${s.regulators.map((r) => `<li class="reg"><b>${r.name}</b><span>${r.id}</span><em>${r.entity}</em>${verify(r)}</li>`).join("")}</ul>
        <p class="regs-hint">${L(s.verifyHint)}</p>
        <p class="platforms">${L(s.platforms)}</p>
      </div>
      <div class="bento">${s.photos.map((p, i) => `<figure class="shot shot--${i}"><a class="shot-link" href="${p.href}" target="_blank" rel="noopener" aria-label="${esc(L(p.caption))}">${img(p.file, L(p.caption), "shot-img", "image", p.pos)}</a><figcaption>${L(p.caption)}</figcaption>${p.credit ? `<small class="credit">${L(p.credit)}</small>` : ""}${i === 0 ? `<a class="award-link" href="${s.awardHref}" target="_blank" rel="noopener" aria-label="${esc(L(s.award))}">${img("award.webp", L(s.award), "award", "trophy")}</a>` : ""}</figure>`).join("")}</div>
    </div>
    ${s.entity ? `<p class="note">${ic("shield")}<span>${L(s.entity)}</span></p>` : ""}`);
  };

  // Slide 03: các nhóm ưu đãi khác (đếm theo ưu đãi đang chạy), bấm ô thì sang slide Ưu đãi khác với bộ lọc tương ứng
  const otherPromos = () => {
    const s = S["nam-dong"], live = xpLive();
    const groups = [
      ["small", "coins", s.otherSmall, live.filter((x) => x.p.group === "small")],
      ["marketing", "trophy", s.otherMkt, live.filter((x) => x.p.group === "marketing" && x.p.share !== "private")],
      ["private", "users", s.otherPriv, live.filter((x) => x.p.share === "private")],
    ].filter((g) => g[3].length);
    if (!groups.length) return "";
    return `<div class="otherp" data-step="5"><p class="otherp-h">${L(s.otherTitle)}</p><div class="otherp-row">${groups.map(([k, icon, label, items]) =>
      `<a class="otherp-card${k === "private" ? " otherp-card--private" : ""}" href="#km-khac" data-act="xp-jump" data-v="${k}"><span class="otherp-top">${ic(icon)}<b>${L(label)}</b><em>${items.length}</em></span>
        <small>${items.slice(0, 3).map((x) => L(x.p.name)).join(", ")}${items.length > 3 ? "…" : ""}</small></a>`).join("")}</div></div>`;
  };

  // ---------- slide "IB/MIB là gì": sơ đồ dòng tiền (SVG) + ví dụ 1 lot Forex ----------
  const calmMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const howIcon = (name, x, y, size) => `<use href="#i-${name}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
  const howNode = (x, y, w, h, label, cls, icon) => `<g class="how-node how-node--${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>${icon ? howIcon(icon, x + 12, y + h / 2 - 11, 22) : ""}<text x="${x + w / 2 + (icon ? 12 : 0)}" y="${y + h / 2 + 6}" text-anchor="middle">${label}</text></g>`;
  const howUsers = (cx, y, n) => Array.from({ length: n }, (_, i) => howIcon("user", cx - (n * 22) / 2 + i * 22 + 2, y, 18)).join("");
  const howBadge = (x, y, n) => `<g class="how-badge"><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y + 5}" text-anchor="middle">${n}</text></g>`;
  const howCoin = (path, delay) => (calmMotion() ? "" : `<circle class="how-coin" r="5"><animateMotion dur="2.6s" begin="${delay}s" repeatCount="indefinite" path="${path}"/></circle>`);
  const howDefs = `<defs>${[["pay", "#8DC63F"], ["trade", "#0B1F4D"], ["refer", "#1F5FD6"]].map(([k, c]) => `<marker id="how-a-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join("")}</defs>`;
  const howDiagram = (role) => {
    const n = S["co-che"].nodes, edge = (k, d) => `<path class="how-e how-e--${k}" d="${d}" marker-end="url(#how-a-${k})"/>`;
    if (role === "ib") {
      const pay = "M208 44 C150 44 95 130 95 210";
      return `<svg viewBox="0 0 560 290" role="img" aria-label="${esc(`${L(n.ib)} → ${L(n.clients)} → ${L(n.tmgm)} → ${L(n.ib)}`)}">${howDefs}
        ${edge("refer", "M172 240 L386 240")}${edge("trade", "M470 210 C470 130 420 44 354 44")}${edge("pay", pay)}${howCoin(pay, 0)}${howCoin(pay, 1.3)}
        ${howNode(210, 14, 140, 52, L(n.tmgm), "tmgm", "building")}${howNode(20, 212, 150, 56, L(n.ib), "you")}
        <g class="how-node how-node--client"><rect x="390" y="212" width="150" height="56" rx="14"/>${howUsers(465, 220, 3)}<text x="465" y="258" text-anchor="middle">${L(n.clients)}</text></g>
        ${howBadge(279, 240, 1)}${howBadge(437, 97, 2)}${howBadge(130, 97, 3)}</svg>`;
    }
    const subs = [90, 280, 470], payTop = "M280 58 L280 98", paySubs = subs.map((c) => `M280 152 C280 176 ${c} 172 ${c} 196`);
    return `<svg viewBox="0 0 560 340" role="img" aria-label="${esc(`${L(n.tmgm)} → ${L(n.mib)} → ${L(n.sub)} → ${L(n.clients)}`)}">${howDefs}
      ${subs.map((c) => edge("refer", `M${c} 244 L${c} 274`)).join("")}${edge("trade", "M530 298 C556 298 556 34 354 34")}
      ${edge("pay", payTop)}${paySubs.map((d) => edge("pay", d)).join("")}${howCoin(payTop, 0)}${howCoin(paySubs[1], 1.2)}${howCoin(paySubs[0], 1.8)}
      ${howNode(210, 10, 140, 48, L(n.tmgm), "tmgm", "building")}${howNode(195, 100, 170, 52, L(n.mib), "you")}
      <g class="how-node how-node--bonus"><rect x="382" y="113" width="150" height="26" rx="13"/><text x="457" y="131" text-anchor="middle">${L(n.bonus)}</text></g>
      ${subs.map((c) => howNode(c - 60, 198, 120, 46, L(n.sub), "sub")).join("")}
      ${subs.map((c) => `<g class="how-node how-node--client"><rect x="${c - 60}" y="276" width="120" height="48" rx="14"/>${howUsers(c, 282, 2)}<text x="${c}" y="317" text-anchor="middle">${L(n.clients)}</text></g>`).join("")}
      ${howBadge(90, 259, 1)}${howBadge(527, 166, 2)}${howBadge(298, 78, 3)}${howBadge(280, 175, 4)}</svg>`;
  };
  const howMoney = () => {
    const s = S["co-che"], role = state.how.role, acc = D.accounts.find((a) => a.name === state.how.acc) || D.accounts[0], share = D.example.share;
    const total = acc.fx, sub = (total * share) / 100, keep = total - sub, d = (v) => usd(v, Number.isInteger(v) ? 0 : 2);
    const rows = role === "ib"
      ? [["you", L(s.ibKeep), total, 100]]
      : [["sub", fill(L(s.subGets), { v: share }), sub, share], ["you", L(s.mibKeeps), keep, 100 - share]];
    return `<div class="how-money card" data-step="4"><h3>${ic("coins")} ${L(s.moneyTitle)}</h3>
      <div class="how-acc"><span class="addons-l">${L(s.accLabel)}</span>${segBtns("how-acc", D.accounts.map((a) => [a.name, a.name]), acc.name, L(s.accLabel))}</div>
      <p class="how-paid"><span>${ic("building")} ${L(s.paid)}</span><b>${d(total)}</b></p>
      <div class="how-bar" role="img" aria-label="${esc(rows.map((r) => `${r[1]}: ${d(r[2])}`).join("; "))}">${rows.map(([k, , , pct]) => `<i class="how-seg how-seg--${k}" style="flex:${pct}"></i>`).join("")}</div>
      <ul class="how-split">${rows.map(([k, label, v]) => `<li><i class="sw how-sw--${k}"></i><span>${label}</span><b>${d(v)}</b></li>`).join("")}</ul>
      <p class="fine">${L(s.moneyNote)}</p></div>`;
  };
  R["co-che"] = () => {
    const s = S["co-che"], role = state.how.role, r = s.roles[role], legend = s.legend.slice(0, role === "ib" ? 3 : 4);
    return sec("co-che", `<div class="how-top"><span class="addons-l">${L(s.roleLabel)}</span>${segBtns("how-role", [["ib", "IB"], ["mib", "MIB"]], role, L(s.roleLabel))}</div>
      <div class="how">
        <div class="how-left card"><div class="how-diagram" data-step="0">${howDiagram(role)}</div>
          <ol class="how-legend">${legend.map((t, i) => `<li><b>${i + 1}</b><span>${L(t)}</span></li>`).join("")}</ol></div>
        <aside class="how-role card--navy mesh"><b class="how-tag">${r.tag}</b><h3>${L(r.full)}</h3><p>${L(r.def)}</p>
          <ul class="elig how-gets">${r.gets.map((g) => `<li>${ic("check")}<span>${L(g)}</span></li>`).join("")}</ul></aside>
      </div>
      <h3 class="how-h">${L(s.stepsTitle)}</h3>
      <ol class="how-steps">${s.steps.map((st, i) => `<li data-step="${i + 1}"><span class="how-step-ic">${ic(st.icon)}</span><em>${i + 1}</em><span>${L(st.what)}</span></li>`).join("")}</ol>
      ${howMoney()}
      ${visible().includes("nam-dong") ? `<p class="more-link"><a href="#nam-dong" data-go="nam-dong">${L(s.more)} →</a></p>` : ""}`, "mesh mesh--light");
  };

  R["nam-dong"] = () => {
    const s = S["nam-dong"], pts = [[50, 16.7], [83.3, 50], [83.3, 83.3], [16.7, 83.3], [16.7, 50]];
    const cards = s.streams.map((st, i) => {
      const tgt = L(st.link), link = visible().includes(tgt) ? `<a href="#${tgt}" data-go="${tgt}">${L(D.ui.see)}: ${L(S[tgt].label)} →</a>` : "";
      return `<div class="stream stream--${i + 1}${st.base ? " is-base" : ""}${st.client ? " is-client" : ""}" data-step="${i}">
        <button class="stream-btn" type="button" data-act="stream" aria-expanded="false">
          <span class="stream-top"><span class="stream-ic">${ic(st.icon)}</span><em class="stream-who">${L(st.who)}</em></span><b class="stream-val">${L(st.value)}</b><span class="stream-lbl">${i + 1}. ${L(st.label)}</span>
        </button>
        <div class="stream-more" hidden><p>${L(st.detail)}</p>${link}</div>
      </div>`;
    }).join("");
    return sec("nam-dong", `<div class="radial">
      <svg class="radial-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${pts.map(([x, y], i) => `<line x1="50" y1="50" x2="${x}" y2="${y}" data-step="${i}"/>`).join("")}</svg>
      <div class="radial-core">${ic("user")}<b>${L(s.core)}</b></div>${cards}
    </div>
    <p class="legend legend--end"><span><i class="sw sw--navy"></i>${L(s.legendBase)}</span><span><i class="sw sw--outline"></i>${L(s.legendAdd)}</span><span><i class="sw sw--dashed"></i>${L(s.legendClient)}</span></p>${otherPromos()}`, "mesh mesh--light");
  };

  R["tai-khoan"] = () => {
    const s = S["tai-khoan"], c = s.cols, u = `<small>${L(s.unit)}</small>`;
    const rebate = (a, k) => `<span><b>${num(a[k])}</b>${a[k + "Q4"] ? `<small>Q4: ${L(a[k + "Q4"])}</small>` : ""}</span>`;
    const rows = D.accounts.map((a) => `<tr${a.q4 ? ' class="is-q4"' : ""}>
      <th scope="row">${a.name}${a.q4 ? '<span class="badge badge--lime badge--sm">Q4 ↑</span>' : ""}</th>
      <td data-label="${esc(L(c.fx))}">${rebate(a, "fx")}</td>
      <td data-label="${esc(L(c.gold))}">${rebate(a, "gold")}</td>
      <td class="cost" data-label="${esc(L(c.costFx))}"><span>~${num(a.costFx)}</span></td>
      <td class="cost" data-label="${esc(L(c.costGold))}"><span>~${num(a.costGold)}</span></td>
      <td data-label="${esc(L(c.fit))}"><span class="fit"><span class="fit-ic">${a.fit.map((f) => ic(f)).join("")}</span><span>${L(a.fitText)}</span></span></td>
    </tr>`).join("");
    return sec("tai-khoan", `<div class="acc">
      <div class="acc-main">
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th scope="col">${L(c.account)}</th><th scope="col">${L(c.fx)}${u}</th><th scope="col">${L(c.gold)}${u}</th><th scope="col">${L(c.costFx)}${u}</th><th scope="col">${L(c.costGold)}${u}</th><th scope="col">${L(c.fit)}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
      <div class="acc-side">
        <div class="callout"><p class="callout-h">${ic("headset")}${L(s.adviceTitle)}</p><p>${L(s.advice)}</p></div>
        <div class="card pairs-card">
          <div class="pairs-head"><h3>${L(s.barsTitle)} <small>(${L(s.unit)})</small></h3>${segBtns("metal", [["fx", L(s.metalFx)], ["gold", L(s.metalGold)]], state.metal, L(s.barsTitle))}</div>
          <p class="legend"><span><i class="sw sw--blue"></i>${L(s.barRebate)}</span><span><i class="sw sw--muted"></i>${L(s.barCost)}</span></p>
          <div id="pairs">${pairs()}</div>
        </div>
        ${fold(s.costFold, `<p class="insight">${L(s.insight)}</p><p class="fine">${L(s.footnote)}</p>`)}
      </div>
    </div>`, "sec--soft");
  };

  R["ecn-q4"] = () => {
    const s = S["ecn-q4"], c = s.cols, E = D.ecn, u = `<small>${L(s.unit)}</small>`, qi = C.ecnTier(E.tiers, state.ecn.deposit);
    const range = (t) => (t.max ? `${num(t.min)} – ${num(t.max)}` : `≥ ${num(t.min)}`);
    const rate = (b, up) => `<span><b>${num(C.ecnRate(b, up), 1)}</b><small>= ${b} × (1 + ${up}%)</small></span>`;
    const rows = E.tiers.map((t, i) => `<tr data-tier="${i}"${i === qi ? ' class="is-on"' : ""}>
      <th scope="row">${range(t)} <small>USD</small></th>
      <td data-label="${esc(L(c.fx))}">${rate(E.base.fx, t.fxUp)}</td>
      <td data-label="${esc(L(c.gold))}">${rate(E.base.gold, t.goldUp)}</td>
      <td class="cost" data-label="${esc(L(c.oil))}"><span>${num(E.oil, 1)}</span></td>
      <td class="cost" data-label="${esc(L(c.index))}"><span>${num(E.index, 1)}</span></td>
    </tr>`).join("");
    return sec("ecn-q4", `<p class="dates">${ic("calendar")}${L(s.dates)}</p>
    <div class="ecn">
      <div class="ecn-main">
        <div class="table-wrap"><table class="tbl tbl--ecn">
          <thead><tr><th scope="col">${L(c.deposit)}</th><th scope="col">${L(c.fx)}${u}</th><th scope="col">${L(c.gold)}${u}</th><th scope="col">${L(c.oil)}${u}</th><th scope="col">${L(c.index)}${u}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
        <p class="fine">${L(s.formulaNote)} ${L(s.below)}</p>
        ${fold(s.eligTitle, `<ul class="elig">${s.elig.map((x) => `<li>${ic("check")}<span>${L(x)}</span></li>`).join("")}</ul>`, "users")}
        <p class="warn">${ic("alert")}<span>${L(s.transfer)}</span></p>
      </div>
      <aside class="card--navy q4 mesh">
        <p class="eyebrow eyebrow--sky">${L(s.label)}</p>
        <div class="stairs" id="q4stairs">${q4stairs()}</div>
        <p class="stairs-note">${L(s.stairsNote)}</p>
        <ul class="ticks">${s.ticks.map((t) => `<li>${ic("check")}${L(t)}</li>`).join("")}</ul>
        <a class="q4-example" href="#ecn-calc" data-go="ecn-calc">${ic("arrow")}<span>${L(s.example)}<small>${L(s.toCalc)} →</small></span></a>
      </aside>
    </div>`);
  };

  R["ecn-calc"] = () => {
    const s = S["ecn-calc"], e = D.ecn.example, x = C.ecnMonth(e, D.ecn), p = s.ndParts.map((v) => L(v));
    const ex = [usd(e.deposit), num(e.lotsFx), num(e.lotsGold),
      `${num(e.lotsFx)} × 2 = ${num(x.baseFx)}`, `${num(e.lotsGold)} × 2 = ${num(x.baseGold)}`,
      `${num(x.baseFx)} × ${x.fxUp}% + ${num(x.baseGold)} × ${x.goldUp}% = ${num(x.add)}`, usd(x.total)];
    const field = (k, step) => `<label class="field"><span>${L(s.inputs[k])}</span><input type="number" min="0" step="${step}" data-ecn="${k}" value="${state.ecn[k]}" inputmode="numeric"></label>`;
    return sec("ecn-calc", `<details class="steps-fold">${foldSum(s.foldBtn, "chart")}
    <ol class="steps3">
      <li class="step"><span class="step-n">1</span><div><h3>${L(s.step1)}</h3>
        <div class="eq eq--nd"><span class="blk blk--in">${p[0]}</span><i>+</i><span class="blk blk--in">${p[1]}</span><i>−</i><span class="blk blk--out">${p[2]}</span><i>−</i><span class="blk blk--reb">${p[3]}</span><i>=</i><span class="blk blk--net">${p[4]}</span></div></div></li>
      <li class="step"><span class="step-n">2</span><div><h3>${L(s.step2)}</h3><p id="ecn-step2">${ecnStep2()}</p></div></li>
      <li class="step"><span class="step-n">3</span><div><h3>${L(s.step3)}</h3><p class="formula">${L(s.formula)}</p></div></li>
    </ol></details>
    <div class="ecn-calc">
      <div class="ecn-ex">
        <h3>${L(s.exampleTitle)}</h3>
        <table class="tbl tbl--kv"><tbody>${ex.map((v, i) => `<tr${i === 6 ? ' class="is-total"' : ""}><th scope="row">${L(s.exCols[i])}</th><td>${v}</td></tr>`).join("")}</tbody></table>
        ${fold(s.settleTitle, `<ul class="elig">${s.settle.map((v) => `<li>${ic("check")}<span>${L(v)}</span></li>`).join("")}</ul>`, "coins")}
        <p class="fine">${L(s.source)}</p>
      </div>
      <form class="card calc" onsubmit="return false"><h3>${L(s.calcTitle)}</h3>
        <p class="fine">${L(s.defaultNote)}</p>
        ${field("deposit", 10000)}${field("lotsFx", 50)}${field("lotsGold", 50)}
        <div id="ecn-out" class="ecn-out" aria-live="polite">${ecnOut()}</div>
        <button type="button" class="btn btn--ghost" data-act="reset-ecn">${L(s.reset)}</button>
      </form>
    </div>`, "sec--soft");
  };

  R["lich-tien"] = () => {
    const s = S["lich-tien"], needApply = state.pay.on.bonus || state.pay.on.gift;
    const chips = PAY_ADDONS.map((k) => `<button type="button" class="chip-toggle" data-act="pay-addon" data-v="${k}" aria-pressed="${!!state.pay.on[k]}">${ic(payMeta(k).icon)}<span>${L(payMeta(k).name)}</span></button>`).join("");
    return sec("lich-tien", `<p class="lead">${L(s.lead)}</p><div class="pay">
      <div class="pay-main card">
        <div class="pay-inputs">
          <label class="field"><span>${L(s.tradeDate)}</span><input type="date" data-pay="trade" value="${state.pay.trade}"></label>
          ${needApply ? `<label class="field"><span>${L(s.applyDate)}</span><input type="date" data-pay="apply" value="${state.pay.apply || paySchedule().recommendedApply}"></label>` : ""}
        </div>
        <p class="pay-sub"><b>${L(s.addonsTitle)}</b><small>${L(s.addonsHint)}</small></p>
        <div class="pay-chips">${chips}</div>
        <div class="table-wrap" id="pay-table">${payTable()}</div>
        <p class="note">${ic("alert")}<span>${L(s.holidays)}</span></p>
        <p class="fine">${L(s.t1note)}</p>
      </div>
      <div class="pay-side">
        <div class="cal-card"><div id="cal">${calendar()}</div><ul class="cal-legend" id="cal-legend">${calLegend()}</ul></div>
      </div>
    </div>`);
  };

  R.m4 = () => {
    const s = S.m4, last = D.swapTiers.length - 1;
    return sec("m4", `<div class="swap">
      <figure class="night" role="img" aria-label="${esc(L(s.art))}">${night()}</figure>
      <div class="swap-main">
        <div class="swap-chips"><span class="chip">${ic("calendar")}${L(s.weekly)}</span><span class="chip">${ic("moon")}${L(s.monthlyChip)}</span></div>
        <div class="stairs stairs--swap">${D.swapTiers.map((t, i) => `<div class="stair${i === last ? " is-top" : ""}" style="--h:${45 + i * 27}%">
          <div class="stair-val"><b>${t.pct}%</b><small>${L(s.monthly)}</small></div><div class="stair-bar"></div>
          <div class="stair-x"><span>${fill(L(s.ibLine), { v: usd(t.ib) })}</span></div></div>`).join("")}</div>
        <p class="note">${ic("shield")}<span>${L(s.policy)}</span></p>
        ${state.aud === "mib" ? fold(s.treeFold, `<p class="fine">${fill(L(s.treeRule), { t: D.swapTiers.map((x) => num(x.ib * 1.5)).join(" / ") })}</p>`, "users") : ""}
      </div>
    </div>`);
  };

  // ---------- slide Ưu đãi cho khách ----------
  const clientRes = () => C.clientBack(state.client, D.points, D.clientCashback.tiers);
  const cbStairs = () => {
    const s = S["uu-dai"], tiers = D.clientCashback.tiers, on = clientRes().tier, last = tiers.length - 1;
    return tiers.map((t, i) => `<div class="stair${i === last ? " is-top" : ""}${i === on ? " is-on" : ""}" style="--h:${30 + (t.total / tiers[last].total) * 70}%">
      <div class="stair-val"><b>${usd(t.total)}</b></div><div class="stair-bar"></div>
      <div class="stair-x"><span>${fill(L(s.cbStair), { d: usd(t.deposit), l: num(t.lots) })}</span></div></div>`).join("");
  };
  const clientOut = () => {
    const s = S["uu-dai"], r = clientRes(), edge = D.accounts.find((a) => a.q4) || D.accounts[0];
    const next = r.next ? fill(L(s.outNext), { t: r.tier + 2, u: usd(r.next.total - r.cashback), d: usd(r.needDeposit), l: num(r.needLots) }) : L(s.outMax);
    return `<p class="ecn-row"><span>${r.tier < 0 ? L(s.outCbNone) : fill(L(s.outCb), { t: r.tier + 1 })}</span><b>${usd(r.cashback)}</b></p>
      <p class="ecn-row ecn-row--add"><span>${fill(L(s.outPts), { p: num(r.pts) })}</span><b>+${usd(r.ptsUsd)}</b></p>
      <p class="total"><span>${L(s.outTotal)}</span><b>${usd(r.total)}</b></p>
      <p class="ecn-up">${ic("arrow")} ${fill(L(s.outPerLot), { r: lot(r.perLot) })} · ${fill(L(s.outEdge), { c: num(edge.costFx), n: lot(Math.max(0, edge.costFx - r.perLot)) })}</p>
      <p class="fine">${next}</p>`;
  };
  R["uu-dai"] = () => {
    const s = S["uu-dai"], ref = ptsRef(), li = (arr) => `<ul class="elig">${arr.map((v) => `<li>${ic("check")}<span>${L(v)}</span></li>`).join("")}</ul>`;
    const field = (k, step) => `<label class="field"><span>${L(s.inputs[k])}</span><input type="number" min="0" step="${step}" data-client="${k}" value="${state.client[k]}" inputmode="numeric"></label>`;
    return sec("uu-dai", `<p class="lead">${L(s.lead)}</p>
    <div class="offers">
      <div class="offers-main">
        <article class="card offer">
          <h3 class="offer-h">${ic("coins")}TMGM Points<span class="badge badge--lime badge--sm">${L(s.ptsBadge)}</span></h3>
          <p class="offer-big"><b>${L(s.ptsBig)}</b><span>${fill(L(s.ptsRate), { r: lot(ptsLot()), p: num(ref.pts), u: num(ref.usd) })}</span></p>
          <ul class="pts-cat">${D.points.cashback.map((c) => `<li${c === ref ? ' class="is-ref"' : ""}><b>${usd(c.usd)}</b><small>${num(c.pts)} ${L(s.ptsUnit)}</small></li>`).join("")}</ul>
          ${li(s.ptsRules)}
        </article>
        <article class="card offer offer--split">
          <h3 class="offer-h">${ic("gift")}${L(s.cbTitle)}<span class="badge badge--lime badge--sm">${L(s.cbBadge)}</span></h3>
          <p class="fine">${L(s.cbPeriod)}</p>
          <div class="stairs stairs--swap stairs--cb" id="cb-stairs">${cbStairs()}</div>
          ${li(s.cbRules)}
          <p class="warn warn--sm">${ic("alert")}<span>${L(s.cbAsk)}</span></p>
        </article>
      </div>
      <form class="card calc" onsubmit="return false"><h3>${L(s.calcTitle)}</h3>
        ${field("deposit", 1000)}${field("lots", 10)}
        <div id="cb-out" class="ecn-out" aria-live="polite">${clientOut()}</div>
        <p class="fine">${L(s.calcNote)}</p>
        <button type="button" class="btn btn--ghost" data-act="reset-client">${L(s.reset)}</button>
      </form>
    </div>
    ${visible().includes("km-khac") ? `<p class="more-link"><a href="#km-khac" data-go="km-khac">${L(s.moreLink)} →</a></p>` : ""}
    <p class="fine">${L(s.source)}</p>`, "mesh mesh--light");
  };

  // ---------- slide Ưu đãi khác: lưới thẻ; dữ liệu lấy từ trang ưu đãi (promotions/promos-data.js) + phần mã hóa ----------
  const dshort = (iso) => new Intl.DateTimeFormat(loc(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const GROUP_ORDER = { small: 0, marketing: 1, followup: 2 };
  const allPromos = () => (PR && PR.extraPromos) || [];
  const xpLive = () => allPromos().map((p) => ({ p, st: Dt.promoStatus(p, isoOf(now())) }))
    .filter((x) => x.st.state !== "ended" && !x.p.hidden)
    .sort((a, b) => (a.p.order ?? 999) - (b.p.order ?? 999) || (GROUP_ORDER[a.p.group] ?? 9) - (GROUP_ORDER[b.p.group] ?? 9) || a.p.until.localeCompare(b.p.until));
  const xpShown = (f) => xpLive().filter(({ p }) => f === "all" || p.group === f);
  const promoHref = (p) => `${D.meta.promotionsUrl}?lang=${state.lang}${p ? "#" + p.key : ""}`;
  const xpDue = (p, st, s) => {
    if (st.state === "upcoming") return `<em class="xp-tag">${fill(L(s.from), { d: dshort(p.from) })}</em>`;
    if (st.state === "closed") return `<em class="xp-tag xp-tag--closed">${fill(L(s.closed), { d: dshort(p.until) })}</em>`;
    const txt = st.daysLeft === 0 ? L(s.lastDay) : st.level === "ok" ? fill(L(s.until), { d: dshort(p.until) }) : fill(L(s.left), { n: st.daysLeft });
    return `<em class="xp-tag xp-tag--${st.level}">${txt}</em>`;
  };
  const xpCard = ({ p, st }) => {
    const s = S["km-khac"], priv = p.share === "private";
    return `<a class="xp-card xp-card--${p.group}${priv ? " xp-card--private" : ""}" href="${esc(promoHref(p))}" target="_blank" rel="noopener" data-xp="${p.key}">
      <span class="xp-ic">${ic(p.icon)}</span>
      <span class="xp-name"><b>${L(p.name)}</b><small>${L(p.headline || p.value)}</small></span>
      <span class="xp-tags"><em class="xp-tag xp-tag--seg">${L(p.seg)}</em>${priv ? `<em class="xp-tag xp-tag--priv">${L(s.private)}</em>` : ""}${xpDue(p, st, s)}</span>
      <span class="xp-go">${L(s.see)} ${ic("ext")}</span></a>`;
  };

  R["km-khac"] = () => {
    const s = S["km-khac"], f = state.extra.filter, items = xpShown(f), nPriv = items.filter((x) => x.p.share === "private").length;
    const chip = (v, label) => [v, `${L(label)} <small>${xpShown(v).length}</small>`];
    return sec("km-khac", `<p class="lead">${L(s.lead)}</p>
    <div class="xp-bar">${segBtns("xp-filter", [chip("all", s.fAll), chip("small", s.fSmall), chip("marketing", s.fMkt), chip("followup", s.fFollow)], f, L(s.filterLabel))}
      <a class="btn btn--blue btn--sm" href="${esc(promoHref())}" target="_blank" rel="noopener">${L(s.open)} ${ic("ext")}</a></div>
    ${nPriv ? `<p class="warn warn--sm xp-private-warn">${ic("alert")}<span>${L(s.privateWarn)}</span></p>` : ""}
    <div class="xp-grid">${items.length ? items.map(xpCard).join("") : `<p class="fine">${L(s.empty)}</p>`}</div>
    <p class="fine">${L(s.shared)} ${L(s.source)}</p>`, "sec--soft");
  };

  R["bat-dau"] = () => {
    const s = S["bat-dau"];
    return sec("bat-dau", `<ol class="timeline">${s.timeline.map((t, i) => `<li class="tl${t.key ? " is-key" : ""}" data-step="${i}">
        <span class="tl-dot">${ic(t.icon)}</span><b>${L(t.when)}</b>${t.key ? `<em class="badge badge--lime badge--sm">${L(s.firstPay)}</em>` : ""}<span class="tl-txt">${L(t.what)}</span></li>`).join("")}</ol>
      <div class="close2">
        <div class="cta-card card--navy mesh">
          <div class="contact-me">${img("presenter.webp", P.name, "avatar", "user")}<div><b>${P.name}</b><span>${L(P.title)}</span></div></div>
          ${registerPair("btn--lg")}
        </div>
      </div>`);
  };

  // ---------- slide Không hỗ trợ: quốc gia và vùng lãnh thổ TMGM chưa nhận khách, có ô kiểm tra nhanh ----------
  // Gõ có dấu (Mỹ) thì so có dấu, gõ không dấu (my) thì bỏ dấu cả hai bên; khớp từ đầu một từ, riêng chữ Hán khớp ở bất kỳ đâu.
  const nsFold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  const nsWords = (s) => " " + s.toLowerCase().normalize("NFC").replace(/[().,\-–/]+/g, " ").replace(/\s+/g, " ").trim();
  const nsMatch = (c, q) => {
    const key = nsWords(q).trim();
    if (!key) return false;
    const strict = nsFold(key) !== key, cjk = /[㐀-鿿]/.test(key);
    const norm = (s) => (strict ? nsWords(s) : nsFold(nsWords(s)));
    const k = strict ? key : nsFold(key);
    return [...Object.values(c.name), ...c.alias.split(",")].some((h) => (cjk ? norm(h).includes(k) : norm(h).includes(" " + k)));
  };
  const nsHits = () => S["khong-ho-tro"].regions.flatMap((r) => r.countries).filter((c) => nsMatch(c, state.ns));
  const nsGrid = () => {
    const hits = nsHits(), on = state.ns.trim() !== "";
    return S["khong-ho-tro"].regions.map((r) => {
      const any = r.countries.some((c) => hits.includes(c));
      return `<div class="ns-reg${on && !any ? " is-off" : ""}"><h3>${ic("globe")}<span>${L(r.name)}</span><small>${r.countries.length}</small></h3>
        <ul class="ns-list">${r.countries.map((c) => `<li${hits.includes(c) ? ' class="is-hit"' : ""}>${ic("ban")}<span>${L(c.name)}</span></li>`).join("")}</ul></div>`;
    }).join("");
  };
  const nsRes = () => {
    const s = S["khong-ho-tro"], q = state.ns.trim(), hits = nsHits();
    if (!q) return `<span class="ns-res-hint">${L(s.hint)}</span>`;
    if (hits.length) return `<span class="ns-res-hit">${ic("ban")}<span>${fill(L(s.hit), { c: hits.map((c) => esc(L(c.name))).join(", ") })}</span></span>`;
    return `<span class="ns-res-miss">${ic("globe")}<span>${fill(L(s.miss), { q: esc(q) })}</span></span>`;
  };
  R["khong-ho-tro"] = () => {
    const s = S["khong-ho-tro"], n = s.regions.reduce((t, r) => t + r.countries.length, 0);
    return sec("khong-ho-tro", `<p class="lead">${L(s.lead)}</p>
    <div class="ns-check">
      <label class="field ns-search"><span>${L(s.searchLabel)}</span><input type="search" data-ns="q" value="${esc(state.ns)}" placeholder="${esc(L(s.placeholder))}" autocomplete="off" spellcheck="false" maxlength="60"></label>
      <p id="ns-res" class="ns-res" aria-live="polite">${nsRes()}</p>
    </div>
    <div id="ns-grid" class="ns-grid${state.ns.trim() ? " is-filtering" : ""}">${nsGrid()}</div>
    <p class="note">${ic("alert")}<span>${L(s.ask)}</span></p>`, "sec--soft", fill(L(s.title), { n }));
  };
  function updateNs() {
    const g = $("#ns-grid");
    if (g) { g.innerHTML = nsGrid(); g.classList.toggle("is-filtering", state.ns.trim() !== ""); }
    if ($("#ns-res")) $("#ns-res").innerHTML = nsRes();
  }

  // ---------- khung trang ----------
  const banner = () => {
    const until = new Date(`${D.meta.validUntil}T23:59:59`);
    if (!state.banner || now() <= until) return "";
    const d = new Intl.DateTimeFormat(loc(), { day: "2-digit", month: "2-digit", year: "numeric" }).format(until);
    return `<div class="banner" role="status">${ic("alert")}<span>${fill(L(D.ui.expired), { p: L(D.meta.period), d })}</span>
      <button type="button" data-act="banner" aria-label="${esc(L(D.ui.dismiss))}">${ic("x")}</button></div>`;
  };

  // Thanh menu: logo · nút mở danh sách slide · ngôn ngữ · Register · Present. Đổi MIB/IB nằm trong danh sách slide.
  const header = () => {
    const ids = visible(), cur = ids.includes(state.cur) ? state.cur : ids[0];
    const items = ids.map((id) => `<a class="menu-item${id === cur ? " is-cur" : ""}" href="#${id}" data-go="${id}"${id === cur ? ' aria-current="true"' : ""}><b>${String(ids.indexOf(id) + 1).padStart(2, "0")}</b><span>${L(S[id].label)}</span></a>`).join("");
    return `<header class="top"><div class="wrap top-in">
      <a class="brand" href="#bia" data-go="bia">${logo("logo-tmgm.webp", "logo--dark")}<span class="brand-sub">${L(D.ui.brandSub)}</span></a>
      <button type="button" class="menu-btn" data-act="menu" data-menu="1" aria-expanded="${state.menu}" aria-controls="menu-panel"><span class="menu-label">${menuLabel(cur)}</span>${ic("chevron")}</button>
      <div class="top-ctl">
        ${registerMenu()}
        <button type="button" class="btn btn--blue btn--sm btn--icon" data-act="present" aria-label="${esc(L(D.ui.present))}" title="${esc(L(D.ui.present))}">${ic("play")}</button>
      </div>
      <nav id="menu-panel" class="menu-panel"${state.menu ? "" : " hidden"} data-menu="1" aria-label="${esc(L(D.ui.menu))}">
        <div class="menu-grid">${items}</div>
        <div class="menu-foot"><span>${L(D.ui.audience)}</span>${segBtns("aud", [["mib", "MIB"], ["ib", "IB"]], state.aud, L(D.ui.audience))}</div>
      </nav>
    </div><div class="top-progress" aria-hidden="true"><i style="width:${Math.round(((ids.indexOf(cur) + 1) / ids.length) * 100)}%"></i></div></header>`;
  };

  const footer = () => `<footer class="foot mesh"><div class="wrap">
    <div class="foot-support"><b>${L(D.ui.supportTitle)}</b><ul>${D.support.map((x) => `<li>${ic(x.icon)}${L(x.label)}</li>`).join("")}</ul></div>
    <div class="foot-row">${logo()}<span class="foot-me">${P.name} · ${L(P.title)}</span>${registerPair("btn--sm")}</div>
    <p class="foot-risk">${L(D.ui.risk)}</p>
    <p class="foot-period">${fill(L(D.ui.footerPeriod), { p: L(D.meta.period) })}</p>
  </div></footer>`;

  // Footer của slide: chỉ hiện khi trình bày (trừ bìa)
  // Khi trình bày: không còn thanh footer che nội dung, chỉ một cụm nút nhỏ mờ ở góc phải (rõ lên khi rê chuột)
  const pbar = () => `<div class="pbar">
    <div class="pbar-me">
      <button type="button" data-act="prev" aria-label="${esc(L(D.ui.prev))}">${ic("left")}</button><b id="pcount"></b>
      <button type="button" data-act="next" aria-label="${esc(L(D.ui.next))}">${ic("right")}</button>
      <button type="button" data-act="present" aria-label="Esc">${ic("x")}</button>
    </div>
  </div>
  <div class="notes-panel" id="notes" hidden></div>
  <div class="blank" id="blank" hidden></div>`;

  // ---------- render ----------
  const currentId = () => {
    let cur = visible()[0];
    for (const id of visible()) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= 140) cur = id;
    }
    return cur;
  };

  function render() {
    const keep = !state.first && !state.present ? currentId() : null;
    if (keep) state.cur = keep;
    document.documentElement.lang = state.lang === "zh" ? "zh-Hant" : state.lang;
    document.title = L(D.ui.docTitle);
    app.innerHTML = banner() + header() + `<main>${visible().map((id) => R[id]()).join("")}</main>` + footer() + pbar();
    if (state.first) setupReveal();
    applyPresent(false);
    if (keep && keep !== "bia") document.getElementById(keep).scrollIntoView({ behavior: "instant", block: "start" });
    updateNav();
  }

  // Giữ vị trí focus (bàn phím) khi thay HTML của một vùng
  function keepFocus(fn) {
    const a = document.activeElement, d = a && a.dataset;
    const sel = d && d.act ? `[data-act="${d.act}"]${d.v ? `[data-v="${d.v}"]` : ""}` : null;
    fn();
    const n = sel && $(sel);
    if (n && n.focus) n.focus();
  }
  // Vẽ lại một slide (khi cấu trúc thay đổi: bật add-on, chuyển chương trình, mở bảng sửa bậc...)
  function refresh(id) {
    if (!R[id]) return;
    keepFocus(() => { const el = document.getElementById(id); if (el) el.outerHTML = R[id](); applyPresent(false); });
  }
  const refreshHeader = () => keepFocus(() => { const el = $("header.top"); if (el) el.outerHTML = header(); });
  // Đóng menu: đổi trạng thái ngay, vẽ lại header sau một nhịp để không làm mất liên kết vừa bấm
  const closeMenu = () => { state.menu = false; setTimeout(refreshHeader, 0); };

  function setupReveal() {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll("main .sec .wrap > *").forEach((el) => { el.classList.add("rv"); io.observe(el); });
  }

  function updateNav() {
    if (state.present) return;
    const id = currentId();
    if (id === state.cur) return;
    state.cur = id;
    document.querySelectorAll(".menu-item").forEach((a) => {
      const on = a.dataset.go === id;
      a.classList.toggle("is-cur", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    const lab = $(".menu-label"), bar = $(".top-progress i"), ids = visible();
    if (lab) lab.textContent = menuLabel(id);
    if (bar) bar.style.width = `${Math.round(((ids.indexOf(id) + 1) / ids.length) * 100)}%`;
  }

  // ---------- chế độ trình bày ----------
  const stepCount = (i) => new Set([...document.getElementById(visible()[i]).querySelectorAll("[data-step]")].map((e) => e.dataset.step)).size;

  function applyPresent(sectionChanged) {
    const html = document.documentElement, ids = visible();
    html.classList.toggle("present", state.present);
    state.idx = Math.max(0, Math.min(state.idx, ids.length - 1));
    document.querySelectorAll("main > section").forEach((el, i) => el.classList.toggle("is-active", i === state.idx));
    if (!state.present) {
      html.classList.remove("on-cover");
      document.querySelectorAll(".step-hidden").forEach((e) => e.classList.remove("step-hidden"));
      $("#notes").hidden = true;
      $("#blank").hidden = true;
      return;
    }
    const id = ids[state.idx], el = document.getElementById(id);
    el.querySelectorAll("[data-step]").forEach((e) => e.classList.toggle("step-hidden", +e.dataset.step >= state.step));
    if (sectionChanged) el.scrollTop = 0;
    html.classList.toggle("on-cover", id === "bia");
    $("#pcount").textContent = `${numOf(id)} / ${String(mainCount()).padStart(2, "0")}`;
    try { history.replaceState(null, "", "#" + id); } catch (e) { /* file:// có thể chặn */ }
    renderNotes();
  }

  function go(i, step = 0) {
    if (i < 0 || i >= visible().length) return;
    state.idx = i;
    state.step = step;
    applyPresent(true);
  }
  function next() {
    if (state.step < stepCount(state.idx)) { state.step++; applyPresent(false); }
    else go(state.idx + 1);
  }
  function prev() {
    if (state.step > 0 && stepCount(state.idx) > 0) { state.step--; applyPresent(false); }
    else if (state.idx > 0) go(state.idx - 1, stepCount(state.idx - 1));
  }

  function togglePresent(on = !state.present) {
    if (on === state.present) return;
    if (on) {
      state.idx = Math.max(0, visible().indexOf(currentId()));
      state.step = 0;
      state.started = state.started || Date.now();
      state.menu = false;
      state.present = true;
      applyPresent(true);
    } else {
      const id = visible()[state.idx];
      state.present = false;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      applyPresent(false);
      document.getElementById(id).scrollIntoView({ behavior: "instant", block: "start" });
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* bỏ qua */ }
    }
  }

  function renderNotes() {
    const el = $("#notes");
    el.hidden = !(state.present && state.notes);
    if (el.hidden) return;
    const id = visible()[state.idx], part = D.parts[S[id].part];
    el.innerHTML = `<div class="notes-head"><b>${L(D.ui.notes)}</b><span>${L(part.label)} · ${L(D.ui.budget)} ${part.min} ${L(D.ui.minutes)}</span><span id="timer"></span></div>
      <div class="notes-body">${L(S[id].notes)}</div><p class="notes-keys">${L(D.ui.keys)}</p>`;
    tick();
  }
  function tick() {
    const t = $("#timer");
    if (!t || !state.started) return;
    const s = Math.floor((Date.now() - state.started) / 1000);
    t.textContent = `${L(D.ui.elapsed)} ${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }
  setInterval(tick, 1000);

  // ---------- hành động ----------
  function setAud(v) {
    const id = visible()[state.idx];
    state.aud = v;
    state.how.role = v === "ib" ? "ib" : "mib";
    store.set("mib-aud", v);
    state.idx = Math.max(0, visible().indexOf(id));
    state.menu = false;
    render();
  }

  function updateEcn() {
    const qi = C.ecnTier(D.ecn.tiers, state.ecn.deposit);
    $("#ecn-out").innerHTML = ecnOut();
    $("#ecn-step2").innerHTML = ecnStep2();
    $("#q4stairs").innerHTML = q4stairs();
    document.querySelectorAll("[data-tier]").forEach((r) => r.classList.toggle("is-on", +r.dataset.tier === qi));
  }
  function updateClient() {
    $("#cb-out").innerHTML = clientOut();
    $("#cb-stairs").innerHTML = cbStairs();
  }
  function updatePay() {
    state.pay.calMonth = null;
    $("#pay-table").innerHTML = payTable();
    $("#cal").innerHTML = calendar();
    $("#cal-legend").innerHTML = calLegend();
  }
  function setPay(k, v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
    try { Dt.addDays(v, 0); } catch (e) { return; } // ngày không có thật (vd 31/02)
    if (k === "trade") { state.pay.trade = v; state.pay.apply = null; } else state.pay.apply = v;
    updatePay();
  }

  // FSC không cho link thẳng tới kết quả tìm kiếm: copy sẵn tên để dán vào ô tìm.
  function copyText(v) {
    const done = () => toast(fill(L(D.ui.copied), { v }));
    const legacy = () => {
      const t = document.createElement("textarea");
      t.value = v;
      t.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(t);
      t.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { /* trình duyệt chặn */ }
      t.remove();
      if (ok) done();
      else toast(fill(L(D.ui.searchFor), { v })); // không copy được: vẫn cho biết cần gõ gì
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(v).then(done, legacy);
    else legacy();
  }
  function toast(msg) {
    let el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove("show"), 4000);
  }

  window.addEventListener("beforeprint", () => document.querySelectorAll("details.fold").forEach((d) => (d.open = true)));

  document.addEventListener("click", (e) => {
    const cp = e.target.closest("[data-copy]");
    if (cp) copyText(cp.dataset.copy); // link vẫn mở tab mới như bình thường
    const a = e.target.closest("[data-act]");
    if (a && a.dataset.act === "menu") { state.menu = !state.menu; refreshHeader(); return; }
    if (state.menu && !e.target.closest("[data-menu]")) closeMenu(); // bấm ra ngoài
    if (a) {
      const v = a.dataset.v;
      switch (a.dataset.act) {
        case "aud": setAud(v); break;
        case "present": togglePresent(); break;
        case "prev": prev(); break;
        case "next": next(); break;
        case "banner": state.banner = false; $(".banner").remove(); break;
        case "metal":
          state.metal = v;
          $("#pairs").innerHTML = pairs();
          document.querySelectorAll('[data-act="metal"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v));
          break;
        case "xp-filter":
          state.extra.filter = v;
          refresh("km-khac");
          break;
        case "xp-jump":
          state.extra.filter = v === "private" ? "marketing" : v;
          refresh("km-khac");
          if (state.present) { e.preventDefault(); go(visible().indexOf("km-khac")); }
          break;
        case "cal": {
          const cur = calFocus();
          let m = cur.m + +v, y = cur.y;
          if (m < 1) { m = 12; y--; } else if (m > 12) { m = 1; y++; }
          state.pay.calMonth = { y, m };
          $("#cal").innerHTML = calendar();
          break;
        }
        case "pay-addon":
          state.pay.on[v] = !state.pay.on[v];
          state.pay.calMonth = null;
          refresh("lich-tien");
          break;
        case "how-role": state.how.role = v; refresh("co-che"); break;
        case "how-acc": state.how.acc = v; refresh("co-che"); break;
        case "stream": {
          const open = a.getAttribute("aria-expanded") === "true";
          a.setAttribute("aria-expanded", String(!open));
          a.nextElementSibling.hidden = open;
          break;
        }
        case "reset-ecn":
          state.ecn = { ...D.ecn.defaults };
          document.querySelectorAll("[data-ecn]").forEach((i) => (i.value = state.ecn[i.dataset.ecn]));
          updateEcn();
          break;
        case "reset-client":
          state.client = { ...D.clientCashback.defaults };
          document.querySelectorAll("[data-client]").forEach((i) => (i.value = state.client[i.dataset.client]));
          updateClient();
          break;
      }
      return;
    }
    const g = e.target.closest("[data-go]");
    if (g && state.menu) closeMenu(); // chọn một slide trong danh sách
    if (g && state.present) { e.preventDefault(); go(visible().indexOf(g.dataset.go)); }
  });

  document.addEventListener("input", (e) => {
    const t = e.target, d = t.dataset;
    if (d.ecn) {
      state.ecn[d.ecn] = Math.max(0, +t.value || 0);
      updateEcn();
    } else if (d.client) {
      state.client[d.client] = Math.max(0, +t.value || 0);
      updateClient();
    } else if (d.pay) {
      setPay(d.pay, t.value);
    } else if (d.ns) {
      state.ns = t.value.slice(0, 60);
      updateNs();
    }
  });
  document.addEventListener("keydown", (e) => {
    const t = e.target instanceof Element ? e.target : document.body, k = e.key;
    if (k === "Escape" && state.menu) { closeMenu(); return; }
    if (t.matches("input, select, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((k === "Enter" || k === " ") && t.closest("button, a, summary, label")) return;
    if (k === "p" || k === "P") return togglePresent();
    if (!state.present) return;
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(k)) { e.preventDefault(); next(); }
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(k)) { e.preventDefault(); prev(); }
    else if (k === "Home") go(0);
    else if (k === "End") go(visible().length - 1);
    else if (k === "n" || k === "N") { state.notes = !state.notes; renderNotes(); }
    else if (k === "b" || k === "B" || k === ".") $("#blank").hidden = !$("#blank").hidden;
    else if (k === "f" || k === "F") {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (k === "Escape") togglePresent(false);
  });

  let raf = 0;
  addEventListener("scroll", () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; updateNav(); });
  }, { passive: true });

  // In ra PDF: mở hết câu hỏi và chi tiết
  addEventListener("beforeprint", () => {
    document.querySelectorAll("details").forEach((d) => (d.open = true));
    document.querySelectorAll(".stream-more").forEach((d) => (d.hidden = false));
  });

  // ---------- khởi động ----------
  // Đọc #id trước render(): khi trình bày, render() ghi hash của slide đang mở (#bia) đè lên
  const si = visible().indexOf(location.hash.slice(1));
  render();
  state.first = false;
  if (state.present) {
    state.started = Date.now();
    go(Math.max(0, si));
  } else if (si >= 0) {
    document.getElementById(visible()[si]).scrollIntoView({ behavior: "instant", block: "start" });
  }

  // Móc cho test (chỉ bật khi test đặt window.__MIB_TEST__ trước khi nạp app.js)
  if (window.__MIB_TEST__) Object.assign(window.__MIB_TEST__, { state, html: (id) => R[id](), header, visible });
})();
