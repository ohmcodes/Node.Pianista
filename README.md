# Node.Pianista

Learn piano with falling notes. The app listens through your tablet/PC/USB-C microphone, waits for the right notes (or plays along and grades your timing), and keeps your progress.

**Live:** https://pianista.ohmcodes.com · **Targets:** Web/PWA, itch.io HTML5, Windows (Electron), Android (APK)

## Quick start
```powershell
npm install
npm run build:sheets   # compile starter sheets
npm start              # http://localhost:3019
npm test
```
Tablet/phone mic needs HTTPS: `npm start` also serves https://<your-pc-ip>:3020 (self-signed; accept the warning once).
Docker: `docker compose up --build` (web on 3019 + daily sheet harvester).

## Status
See [FEATURES.md](FEATURES.md) for what exists and what is planned, [CHANGELOG.md](CHANGELOG.md) for history, [docs/GUIDELINES.md](docs/GUIDELINES.md) for design decisions.

## Support
[Buy Me a Coffee](https://www.buymeacoffee.com/ohmcodes) · [PayPal](https://www.paypal.com/donate/?business=8389QZ23QRDPE&no_recurring=0&item_name=Game+Server%2FTools+Community+Donations&currency_code=CAD) · [Patreon](https://www.patreon.com/cw/ohmcodes)

MIT License. Sheets are public domain / CC0 / CC-BY; each sheet lists its license.
