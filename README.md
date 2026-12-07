# Zunely website and admin panel

Static site for GitHub Pages. No build step, no GitHub Actions.

- `index.html` public site
- `privacy.html` privacy policy, terms, disclaimer
- `admin/index.html` admin panel (email and password only)
- `firestore.rules` rules for the whole Firebase project

## Setup

1. Firebase > Project settings > Add app > Web. Put the config in `js/firebase-config.js`.
2. Authentication > Sign-in method > enable **Email/Password**. Authentication > Users > Add user with your admin email and a strong password.
3. Authentication > Settings > User actions: turn off account creation, so nobody can register new email accounts.
4. Firestore > Rules: paste `firestore.rules` (the admin email in it must match your admin user) and Publish.
5. GitHub > Settings > Pages > Deploy from branch `main` / root. Add `<you>.github.io` in Authentication > Settings > Authorized domains.
6. Google Cloud console > APIs & Services > Credentials > the Browser API key > restrict it to your `github.io` site address.
7. Open `/admin/`, sign in, fill in **App update** and **Website links**.

The admin page signs out after 20 minutes of inactivity and when the tab closes. Access is enforced by the Firestore rules, not by the page.
