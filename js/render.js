import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { site } from "./site.config.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isHttps = (v) => {
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};

document.title = site.name + " - " + site.tagline;
document.querySelectorAll("[data-name]").forEach((el) => (el.textContent = site.name));
document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
document.querySelectorAll("[data-icon]").forEach((el) => (el.src = site.icon));
document.querySelectorAll("[data-dev]").forEach((el) => (el.textContent = site.developer.name));

function fill(id, html) {
  const el = $(id);
  if (el) el.innerHTML = html;
}

fill("tagline", esc(site.tagline));
fill("facts", site.facts.map((f) => `<div class="fact"><strong>${esc(f.top)}</strong><span>${esc(f.bottom)}</span></div>`).join(""));
fill("tags", site.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join(""));
fill("shots", site.screenshots.map((s) => `<img src="${esc(s.src)}" alt="${esc(s.alt)}" loading="lazy">`).join(""));
fill("about-text", site.about.map((p) => `<p>${esc(p)}</p>`).join(""));
const note = $("install-note");
if (note && site.installNote) {
  note.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16.5v.01"/></svg><div><strong>${esc(site.installNote.title)}</strong><p>${esc(site.installNote.text)}</p></div>`;
}
fill("steps", site.steps.map((st, i) => `<article class="feature"><h3><span class="step-no">${i + 1}</span>${esc(st.title)}</h3><p>${esc(st.text)}</p></article>`).join(""));
fill("features", site.features.map((f) => `<article class="feature"><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></article>`).join(""));
fill("whatsnew", site.whatsNew.map((p) => `<li>${esc(p)}</li>`).join(""));
fill("safety", site.dataSafety.map((p) => `<li>${esc(p)}</li>`).join(""));
fill("faq", site.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join(""));
fill("devlinks", site.developer.links.map((l) => `<a class="btn btn-line" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`).join(""));

if (site.moreApps.length) {
  fill(
    "more",
    site.moreApps
      .map((a) => `<a class="app-card" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><img src="${esc(a.icon)}" alt=""><strong>${esc(a.name)}</strong><span>${esc(a.tagline || "")}</span></a>`)
      .join("")
  );
} else {
  const sec = $("more-section");
  if (sec) sec.remove();
}

const amount = $("amount");
const donateBtn = $("donate-go");
const chips = $("chips");
if (amount && donateBtn && chips) {
  chips.innerHTML = site.donate.presets.map((p) => `<button type="button" class="chip" data-v="${p}">&#8377;${p}</button>`).join("");
  const sync = () => {
    const v = parseInt(amount.value, 10);
    const ok = v >= 1 && v <= 100000;
    chips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", Number(c.dataset.v) === v));
    donateBtn.setAttribute("aria-disabled", ok ? "false" : "true");
    donateBtn.textContent = ok ? "Donate \u20B9" + v : "Enter an amount";
    if (ok) {
      const q = new URLSearchParams({ pa: site.donate.upi, pn: site.donate.payee, am: v + ".00", cu: "INR", tn: site.donate.note });
      donateBtn.href = "upi://pay?" + q.toString().replace(/\+/g, "%20");
    } else {
      donateBtn.removeAttribute("href");
    }
  };
  chips.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    amount.value = b.dataset.v;
    sync();
  });
  amount.addEventListener("input", () => {
    amount.value = amount.value.replace(/\D/g, "").slice(0, 6);
    sync();
  });
  amount.value = String(site.donate.presets[1] || site.donate.presets[0]);
  sync();
  const copy = $("copy-upi");
  if (copy) {
    copy.textContent = "Copy UPI ID";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(site.donate.upi);
        copy.textContent = "Copied";
        setTimeout(() => (copy.textContent = "Copy UPI ID"), 1600);
      } catch {
        copy.textContent = site.donate.upi;
      }
    });
  }
}

const share = $("share");
if (share) {
  share.addEventListener("click", async () => {
    const data = { title: site.name, text: site.tagline, url: location.href.split("#")[0] };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(data.url);
        share.dataset.done = "1";
        setTimeout(() => delete share.dataset.done, 1600);
      }
    } catch {}
  });
}

const ref = (new URLSearchParams(location.search).get("ref") || "").toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 8);
if (ref.length === 8) sessionStorage.setItem("zref", ref);

function stash(key, loader) {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const hit = JSON.parse(raw);
      if (Date.now() - hit.t < 10 * 60e3) return Promise.resolve(hit.v);
    }
  } catch {}
  return loader().then((v) => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v }));
    } catch {}
    return v;
  });
}

const database = () => getFirestore(initializeApp(firebaseConfig));

function lines(text) {
  return String(text || "")
    .split("\n")
    .map((l) => l.trim().replace(/^[-*]\s*/, ""))
    .filter(Boolean);
}

async function remote() {
  try {
    const a = await stash("zcfg", async () => {
      const d = (await getDoc(doc(database(), "config/app"))).data() || {};
      return { ...d, updAt: d.updAt && d.updAt.toMillis ? d.updAt.toMillis() : 0, annExpiresAt: 0 };
    });
    const url = isHttps(a.updUrl) ? a.updUrl : "";
    document.querySelectorAll(".dl-link").forEach((el) => {
      if (url) {
        el.href = url;
        el.addEventListener("click", () => {
          const code = sessionStorage.getItem("zref");
          if (code && navigator.clipboard) navigator.clipboard.writeText("zunely-ref:" + code).catch(() => {});
        });
      } else {
        el.setAttribute("aria-disabled", "true");
      }
    });
    if (a.updName) {
      const v = $("ver");
      if (v) {
        const parts = ["VERSION " + a.updName];
        if (a.updSizeMb > 0) parts.push(Number(a.updSizeMb).toFixed(1) + " MB");
        if (a.updAt > 0) parts.push(new Date(a.updAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
        v.textContent = parts.join("  \u00b7  ");
      }
      const wn = $("wn-version");
      if (wn) wn.textContent = "VERSION " + a.updName;
    }
    const sha = $("sha");
    if (sha && /^[a-f0-9]{64}$/.test(a.updSha || "")) {
      sha.textContent = "SHA-256 " + a.updSha;
      sha.hidden = false;
    }
    const notes = lines(a.updNotes).slice(0, 12);
    if (notes.length) fill("whatsnew", notes.map((p) => `<li>${esc(p)}</li>`).join(""));
  } catch {
    document.querySelectorAll(".dl-link").forEach((el) => el.setAttribute("aria-disabled", "true"));
  }
}

async function history() {
  const box = $("releases");
  if (!box) return;
  try {
    const d = await stash("zrel", async () => ((await getDoc(doc(database(), "config/releases"))).data() || {}));
    const items = Array.isArray(d.items) ? d.items : [];
    box.innerHTML = items.length
      ? items
          .map((r, i) => {
            const when = r.at ? new Date(r.at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "";
            const list = lines(r.notes).map((l) => `<li>${esc(l)}</li>`).join("");
            return `<article class="release rise" style="--i:${Math.min(i, 12)}"><header><h2>Version ${esc(r.name || r.code)}</h2><time>${esc(when)}</time></header>${list ? `<ul>${list}</ul>` : ""}</article>`;
          })
          .join("")
      : '<p class="updated">NO RELEASES PUBLISHED YET</p>';
  } catch {
    box.innerHTML = '<p class="updated">COULD NOT LOAD THE CHANGELOG</p>';
  }
}

document.querySelectorAll(".app-head > *, .facts, .shots, section.block").forEach((el, i) => {
  el.classList.add("rise");
  el.style.setProperty("--i", Math.min(i, 10));
});

remote();
history();
