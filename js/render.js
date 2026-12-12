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

document.documentElement.style.setProperty("--accent", site.accent);
document.documentElement.style.setProperty("--accent2", site.accent2);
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
        share.textContent = "Link copied";
        setTimeout(() => (share.textContent = "Share"), 1600);
      }
    } catch {}
  });
}

async function remote() {
  try {
    const db = getFirestore(initializeApp(firebaseConfig));
    const [siteDoc, appDoc] = await Promise.all([getDoc(doc(db, "config/site")), getDoc(doc(db, "config/app"))]);
    const s = siteDoc.data() || {};
    const a = appDoc.data() || {};
    const url = [s.downloadUrl, a.apkUrl].find(isHttps);
    document.querySelectorAll(".dl-link").forEach((el) => {
      if (url) el.href = url;
      else el.setAttribute("aria-disabled", "true");
    });
    if (a.versionName) {
      const v = $("ver");
      if (v) v.textContent = "Version " + a.versionName;
      const wn = $("wn-version");
      if (wn) wn.textContent = "Version " + a.versionName;
    }
  } catch {
    document.querySelectorAll(".dl-link").forEach((el) => el.setAttribute("aria-disabled", "true"));
  }
}

remote();
