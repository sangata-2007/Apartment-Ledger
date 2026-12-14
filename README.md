# Apartment Maintenance, Dues & Expense Ledger

A lightweight, zero-cost, offline-first web application built with vanilla **HTML, CSS, and JavaScript** to track apartment maintenance collections, pending dues, and society expenses—designed to be hosted for free on **GitHub Pages**.

---

## Features

* **Live Financial Summary:** Automatically calculates Total Collected, Pending Dues, Total Expenses, and Net Cash Balance in INR (`₹`).
* **Automatic Monthly Bills:** Register each flat, owner and monthly rate once. Bills are created every month, and you only choose Not Paid or the payment mode.
* **Dues by Owner:** See each owner's unpaid months and total due.
* **Smart Search & Filters:** Filter maintenance records by flat number, resident name, billing month, or payment status (`Paid` / `Pending`).
* **Expense Tracking:** Log society expenses across categories (Electricity, Security, Cleaning, Lift Maintenance, Repairs, etc.).
* **Save as PDF:** Clean print stylesheet automatically hides input forms and action buttons to generate resident-ready monthly PDF statements.
* **Offline LocalStorage + JSON Backup:** Works completely offline without any backend database, with one-click **Export Backup (`.json`)** and **Import Backup** support.

---

## Project Structure

```text
apartment-ledger/
├── index.html          # Main UI layout, forms, tables, and summary cards
├── style.css           # Responsive styling and print/PDF layout rules
├── app.js              # LocalStorage state management, filters, and backup logic
├── manifest.json       # (Optional) PWA manifest for mobile home screen installation
├── icon-192.png        # App icon
├── icon-512.png        # App icon
├── sw.js               # (Optional) Service Worker for full offline caching
└── README.md           # Project documentation
```

---

## Deployment on GitHub Pages (Free Hosting)

1. **Create a GitHub Repository:** Create a new public repository (e.g., `apartment-ledger`) and upload all project files (`index.html`, `style.css`, `app.js`, etc.) to the root directory.
2. **Enable GitHub Pages:**
   * Go to your repository **Settings** > **Pages**.
   * Under **Build and deployment > Source**, select **Deploy from a branch**.
   * Choose the `main` branch and `/ (root)` folder, then click **Save**.
3. **Launch:** Wait 1–2 minutes and open your live site at `https://<your-username>.github.io/apartment-ledger/`.

---

## Data Storage & Backup Disclaimer

Because this application runs without a cloud database, **all entries are stored locally in your browser's `localStorage`** on the specific device being used:

* Clearing browser site data or switching devices will not carry over records automatically.
* Always click **Export Backup** after updating entries and save the downloaded `.json` file to Google Drive, email, or WhatsApp as a safe backup.

---

## License

Free to use, modify, and distribute for residential welfare associations (RWAs) and apartment committees.
Build by Mr.Sangata Mukherjee B.Tech in CSE