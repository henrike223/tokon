# Tokon e.V. - Entwurf der neuen Webseite

Statische Fassung des abgestimmten Design-Entwurfs (Claude Design Canvas) für Tokon e.V., Emden.
Reines HTML, CSS und etwas JavaScript, ohne Build-Schritt. Gehostet auf Vercel.

- `index.html`: die Seite
- `images/`: Symbolbilder (Unsplash/Pexels, Nachweis im Footer), Logo, IMAF-Siegel
- `fonts/`: selbst gehostete Schriften (Shippori Mincho B1, Zen Kaku Gothic New, SIL OFL), nur die benötigten Zeichenbereiche, keine Google-Fonts-Anfrage

Hinweise:
- Die Seite ist ein Entwurf und per `noindex` von Suchmaschinen ausgeschlossen.
- Offen: Logo als Vektordatei, eigene Fotos mit Freigabe, Freigabe des Google-Zitats.
- Impressum und Datenschutz verlinken vorerst auf die bestehende Seite.

## Änderungen übernehmen

Der Canvas in Claude bleibt die Quelle des Designs. So kommt eine Änderung auf die Live-Seite:

1. Aktuelle `project/Main.dc.html` aus dem Canvas nach `source/Main.dc.html` kopieren.
2. Neue Bilder aus dem Canvas als `<asset-id>.jpg` in einen Ordner legen und in `tools/build.js` (Liste `IMG`) mit Dateinamen eintragen.
3. Einmalig `cd tools && npm install`, danach `node tools/build.js [Bilder-Ordner]`.
4. Committen und auf `main` pushen: Vercel veröffentlicht automatisch.

`tools/` und `source/` werden per `.vercelignore` nicht mit ausgeliefert.
