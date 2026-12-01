import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const year = document.getElementById("yr");
if (year) year.textContent = new Date().getFullYear();

const isHttps = (value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

async function load() {
  try {
    const db = getFirestore(initializeApp(firebaseConfig));
    const [site, app] = await Promise.all([getDoc(doc(db, "config/site")), getDoc(doc(db, "config/app"))]);
    const s = site.data() || {};
    const a = app.data() || {};
    const url = [s.downloadUrl, a.apkUrl].find(isHttps);
    document.querySelectorAll(".dl-link").forEach((el) => {
      if (url) el.href = url;
      else el.setAttribute("aria-disabled", "true");
    });
    const ver = document.getElementById("ver");
    if (ver && a.versionName) ver.textContent = "Version " + a.versionName + " \u00b7 Android 8.0 or newer";
  } catch {
    document.querySelectorAll(".dl-link").forEach((el) => el.setAttribute("aria-disabled", "true"));
  }
}

load();
