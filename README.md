# Meme-Party

Community-created local batch-server game inspired by Make it Meme. One
computer hosts the game; other players join through a browser on the same
network. The server has no npm dependencies and creates original example
templates on its first start.

## Start

**Windows:** Install Node.js 16 or newer, then double-click
`START-MEME-PARTY.bat`. Allow access on private networks if Windows Firewall
asks. The host opens at <http://localhost:8123/>.

**Other systems:**

```sh
npm start
```

By default the game listens on port 8123. To choose another port, run
`node server.js 9000`. Players must be able to reach the host computer on
that port; use its local network address instead of `localhost` on their
devices.

## Project layout

```text
.
├── server.js                  # HTTP server, game logic, and browser client
├── START-MEME-PARTY.bat       # Windows launcher (uses Node.js from PATH)
├── memes/                     # Local templates; created examples are not committed
├── docs/
│   └── meme-templates.md      # Template format and audit notes
├── tools/
│   └── validate-meme-templates.js
└── tests/
    └── validate-meme-templates.test.js
```

The template images and metadata from the supplied archive are not included
in this public repository because their redistribution licenses could not be
verified. The game instead creates its built-in, original SVG examples in
`memes/`. Only add templates that you have permission to publish, and include
their source and license information.

## Game and templates

Create a room, share its code or QR code, and configure rounds, time, and
whether everyone sees the same template. The host can preview and enable or
disable templates at `/test`; those choices are stored locally in
`memes/.auswahl.json`.

Template metadata and text-box positioning are documented in
[`docs/meme-templates.md`](docs/meme-templates.md). Run
`npm run check:memes` to validate local template files and their text boxes.

## Development

```sh
npm run check
npm run check:memes
npm test
```

There are no third-party runtime dependencies. The QR-code library embedded
in `server.js` is qrcode-generator 1.4.4 by Kazuhiko Arase, distributed under
the MIT License; its license is preserved in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
