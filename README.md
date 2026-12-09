# Zunely website

The home page for the Zunely music app, laid out like a store listing: icon and install button, facts, screenshots, about, features, what's new, data safety, questions, donate and developer links.

## What's on the site

- **Home page** with the install button, which always points to the latest APK.
- **Privacy, terms and disclaimer** page for the app.
- **Donate** box with quick amounts and a field for any amount. It opens the visitor's UPI app.
- **Share page** (`open.html`) that opens a shared playlist in the app and offers the download if the app is not installed.
- **Admin page** for the developer to publish a new version, set a required update, and change the download and website links without touching code.

## One page, many apps

Everything on the page is read from a single file, `js/site.config.js`: name, tagline, icon, colours, screenshots, features, what's new, FAQ, developer links, donate details and a "more apps" list. Using the same layout for another project means swapping that file, the icon and the screenshots.

## Built with

Plain HTML, CSS and JavaScript, with Firebase for the version and download link.

## Developer

Made by Mohammed Rinshan. https://nightwalker0.blogspot.com/?m=1
