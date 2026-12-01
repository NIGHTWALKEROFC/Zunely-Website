import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

document.getElementById("yr").textContent = new Date().getFullYear();

const db = getFirestore(initializeApp(firebaseConfig));

async function load() {
  try {
    const [site, app] = await Promise.all([getDoc(doc(db, "config/site")), getDoc(doc(db, "config/app"))]);
    const s = site.data() || {};
    const a = app.data() || {};
    const url = s.downloadUrl || a.apkUrl || "#";
    document.querySelectorAll(".dl-link").forEach(el => (el.href = url));
    if (a.versionName) document.getElementById("ver").textContent = "Latest: v" + a.versionName + " \u00b7 Android 6.0+";
  } catch (e) {  }
}
load();
