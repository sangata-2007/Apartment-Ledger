# Apartment Maintenance, Dues & Expense Ledger

A lightweight, zero-cost web application built with vanilla **HTML, CSS, and JavaScript** to track apartment maintenance collections, pending dues, and society expenses—designed to be hosted for free on **GitHub Pages**.

---

## Features

* **Live Financial Summary:** Automatically calculates Total Collected, Pending Dues, Total Expenses, and Net Cash Balance in INR (`₹`).
* **Automatic Monthly Bills:** Register each flat, owner and monthly rate once. Bills are created every month, and you only choose Not Paid or the payment mode.
* **Dues by Owner:** See each owner's unpaid months and total due.
* **Smart Search & Filters:** Filter maintenance records by flat number, resident name, billing month, or payment status (`Paid` / `Pending`).
* **Expense Tracking:** Log society expenses across categories (Electricity, Security, Cleaning, Lift Maintenance, Repairs, etc.).
* **Save as PDF:** Clean print stylesheet automatically hides input forms and action buttons to generate resident-ready monthly PDF statements.
* **Online database (Supabase):** Everyone sees the same records on any phone. Only the logged-in admin can add or change anything.

---

## Project Structure

```text
apartment-ledger/
├── index.html          # Main UI layout, forms, tables, and summary cards
├── style.css           # Responsive styling and print/PDF layout rules
├── app.js              # Supabase data, login, filters, and backup logic
├── config.js           # Your Supabase URL and anon key
├── schema.sql          # Database tables and security rules (run once)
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

## Supabase Setup (one time)

1. Create a free project at supabase.com.
2. Open **SQL Editor > New query**, paste all of `schema.sql` and press **Run**.
3. Open **Authentication > Users > Add user**, enter your admin email and password, and tick *Auto Confirm User*.
4. In **Authentication** settings (Sign In / Providers), turn **off** "Allow new users to sign up". Otherwise anyone could register and get admin access.
5. Open **Project Settings > API**. Copy the **Project URL** and the **anon public** key into `config.js`. Never use the `service_role` key.
6. Upload all files to GitHub Pages as before.
7. Open the site, press **Admin Login**, then press **Import Old Backup** once to bring in your records from the old offline version.

## Notes

* Residents who open the link can see all records but cannot change them. To hide records from the public, use the "private version" lines at the end of `schema.sql`.
* Free Supabase projects pause after about a week without use. Open the app at least once a week, or resume the project from the Supabase dashboard.
* Press **Export Backup** now and then and keep the `.json` file safe.

## License

Free to use, modify, and distribute for residential welfare associations (RWAs) and apartment committees.
Build by Mr.Sangata Mukherjee B.Tech in CSE
