# Sticker Scene Kit

Static site for the Sticker Scene Kit (Hungry Minds). Ready for **GitHub Pages**.

## Deploy on GitHub Pages

1. Push this repo to GitHub (if not already):
   ```bash
   git push -u origin main
   ```
   If you use HTTPS instead of SSH:
   ```bash
   git remote set-url origin https://github.com/NickG-HM/stickers_website.git
   git push -u origin main
   ```

2. In the repo on GitHub: **Settings → Pages**
   - **Source:** Deploy from a branch
   - **Branch:** `main` / **(root)**
   - Save

3. The site will be live at:
   `https://nickg-hm.github.io/stickers_website/`

## Local development

Serve locally (e.g. port 8001):

```bash
python3 -m http.server 8001
```

Then open http://localhost:8001/
