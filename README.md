# Impose PDF

An app that arranges PDF pages on print sheets. Everything is in a single HTML file that runs offline in your browser, and your PDFs are never uploaded.

## How to use

1. Download `impose-pdf.html` and double-click it to open it.
2. Drop a PDF on the page.
3. Set up the layout, then click **Download PDF**.

Print the result at 100% / Actual size so the dimensions stay exact.

## Features

- **N-up:** pages 1, 2, 3 and so on fill each sheet in order.
- **Step & repeat:** each page is repeated to fill its own sheet.
- A3 Plus (310 x 475 mm), A3, A4 or custom paper, in tall, wide or best-fit orientation.
- Edge margin, plus separate horizontal and vertical space between items.
- Crop marks, frames, automatic rotation, scale, position, and column or row limits.
- Presets saved in your browser.

## Limitations

- Designed for single-sided printing without bleed, with every page in a PDF the same size.
- Password-protected PDFs must first be saved again without the password.
- Comments and form fields in the PDF do not appear in the output.

## Run on ZimaOS

This serves the app on your local network. PDFs are still processed in the browser.

1. In ZimaOS Files, create a folder named `impose-pdf` inside `AppData` and put `impose-pdf.html` in it.
2. On the dashboard, choose **+** > **Install a customized app** > **Import** > **Docker Compose**.
3. Paste [`zimaos/docker-compose.yml`](zimaos/docker-compose.yml), click **Submit**, then **Install**.
4. Open `http://<ZimaOS address>:8787/impose-pdf.html` from any device on the same network.

There is no login, so do not forward port 8787 on your router. To update the app, replace the file in the folder and refresh the page.

## Making changes

Edit the files in `src/`, then rebuild `impose-pdf.html`:

```
npm install
npm run build
```

## Libraries

[pdf-lib](https://github.com/Hopding/pdf-lib) (MIT) builds the PDF, and [PDF.js](https://github.com/mozilla/pdf.js) (Apache 2.0) renders the preview. Both are embedded in `impose-pdf.html`.
