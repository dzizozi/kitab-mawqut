# DECISIONS — كتابا موقوتا (Al-Kitab Al-Mawqut)

One entry per workflow / feature / method. Newest at the top. Entries dated 2026-11-27 were written down after the
fact (the work was done earlier in November 2026); they record what was compared at the time and why.

## 2026-12-04 — Gradient titles on the printed sheet
- **Problem** (QA round 9): Android's "Save as PDF" (Skia) drew thin boxes around text painted with `background: linear-gradient` + `background-clip: text` (glass «month», y2k title and month). The screen was fine.
- **Options**:
  1. A solid colour in print only.
  2. Redraw these titles as SVG `<text>` filled with a `linearGradient`.
  3. Leave it as is.
- **Chosen**: 1, decided by us. `printSolidText()` in `engine/render.js` turns every `background-clip:text` rule of the style into its gradient's darkest colour inside `@media print`. It is generic (any future style), needs no new markup, and was verified in real PDFs of all 8 styles (no boxes, 1 page).
- **Why not 2**: it would change the sheet's markup in every style and the font fitting of long month names, for a difference that shows only on paper. We can revisit it if the owner wants the gradient on paper.
- **Same round**: the y2k header colours were darkened (#0068a3 / #c4008c, small Latin line #a8007a), because the cyan and pink ends were under 3:1 on the light panel. Latin subtitles in the cards (`h3 small`) are now LTR-isolated, so «(estimation)» keeps its brackets in print.

## 2026-12-03 — Sheet sizes, follow-up after the owner's test of 2.3.0
- **Owner report**: each part still had a limit, and an empty band remained under the big table.
- **Causes**:
  - 2.3.0 kept the content 45 px shorter than A4 to survive Android printing. That margin showed on screen as an empty band, because WebView 83 does not stretch a `<table>` inside a flex panel.
  - Size steps were 10 %, so the next step often did not fit.
  - Android prints at another pixel density: the 30 rows round up, and the sheet grows by 26–44 px. This was measured in PDFs saved through Android's own print dialog.
- **Fix**:
  - A small script in the sheet gives the table the panel's height in px, so the rows share the room left and no band stays on screen.
  - Sizes go in steps of 5 %.
  - Print is clipped to exactly one A4 page.
  - The print WebView is attached (transparent) with JS on, and waits for the fonts.
  - A style change re-checks the limits, even before the panel is opened.
- **Verified**: real "Save as PDF" on the emulator, all 8 styles at the maximum table size with the cards at 50 %. Every PDF is 1 page with the footer visible.
- **Limit that remains**: a part can only grow while the whole sheet still fits one A4 page. With the cards at 50 %, the table reaches 115–140 % depending on the style.

## 2026-12-03 — Sheet text sizes: each part on its own, inside one A4 page
- **Chosen**: by the owner. The table and the bottom cards each have their own size, from 50 % to 200 %. Shrinking one part frees room for the other. The app disables every size that would push the sheet past one A4 page or make one part cover the other.
- **How**: the sheet is rendered once in a hidden A4 probe. Only the size rules (`sheetSizeCss`) are swapped there, and the height is read: a reflow, with no new document. This runs only when the panel is open or the style changes, never at start-up. If a size no longer fits after a style change, it is lowered automatically.
- **Print margin** (QA round 6): Android's print layout is taller than the screen one. On WebView 83, content up to 1079 px printed on 1 page and 1097 px printed on 2. The limit is therefore content ≤ 1080 px, measured with the print rules. Latin month names in the header never split mid-word, and their size stops growing at 130 %. The size the user chose (`*_wanted`) is kept apart from the applied size, so a roomier style restores it.
- **Measured** (WebView 83, real print preview, all 8 styles 1/1): with the cards at 50 %, the table goes up to 130–140 % (neo-brutalism 110 %). The 30 table rows take most of the page, so shrinking the cards frees only a little room.

## 2026-12-02 — Design gallery thumbnails («التصميم»)
- **Options**:
  1. 8 live A4 sheets in iframes (what we had).
  2. The same iframes, but loaded lazily, one at a time, only when visible.
  3. Still images per style, generated at build time from the same renderer, as template galleries do (Canva, Google Docs template gallery).
- **Verdict**: one clearly better: 3. QA round 4 measured an Android "isn't responding" in 4 of 10 cold starts with option 1 on WebView 83 with software graphics. Option 2 already failed in round 4 (f03fa2e), because each thumbnail is still a full document on the GPU.
- **Chosen**: 3, decided by us. `tools/make_theme_thumbs.py` writes `android-app/www/img/themes/<key>.webp` (300 px wide, ~25 KB each). The live sheet stays only in «الورقة», which shows the user's real city, month and font sizes.
- **Trade-off**: the thumbnails show a sample month (Casablanca, Joumada II 1448) rather than the user's own data. Re-run the tool after any theme change.
- **Mosque mode**: also full screen on phones and tablets (system bars hidden, a swipe shows them). TV boxes have no bars.

## 2026-12-02 — Mosque mode orientation and flex spacing on old WebViews
- **Options**: (1) let the mosque screen follow the device rotation; (2) lock mosque mode to landscape and free it again in phone mode, as MAWAQIT for TV does (https://play.google.com/store/apps/details?id=com.mawaqit.androidtv); (3) build a separate portrait layout.
- **Verdict**: one clearly better: 2. TV screens are landscape, and a portrait layout would be a second design to maintain.
- **Chosen**: 2, decided by us after QA round 3 (`ScreenPlugin.landscape`, SENSOR_LANDSCAPE in mosque mode, UNSPECIFIED in phone mode).
- **Flex gap**: Android WebView 66–83 ignores `gap` in flex containers. Options were hand-written margins, a build-time rewrite, or a runtime rewrite. Chosen: a runtime rewrite into child margins (`flexgap.js` for the app UI, `noFlexGap()` in `engine/render.js` for the sheet), applied on every WebView so all devices get the same spacing. Grid `gap` is supported there and stays.

## 2026-12-01 — Android monthly sheet: independent text sizes and no row overlap

- **Evidence:** the phone preview had no controls for sheet typography. At 130% text adjustment the bottom cards intersected the table in the browser reproduction; at 160% the overlap reached several rows. This was layout overflow, not missing dates in the model.
- **Options:** scale the entire preview (helps reading but preserves the overlap), or size table and card text independently in the shared Android preview/PDF renderer and keep the sections in normal flow. Chose the latter: it keeps the paper width and visual theme, persists the two preferences, and makes the footer follow the last day. The preview grows if unusually dense content exceeds the nominal page height.
- **Regression:** `KITABM-006` covers both controls and the last day on a narrow handset; check PDF separately without printing.

## 2026-11-27 — Country list: Moroccan Sahara and naming overrides

- **Candidates**
  1. Raw CLDR / GeoNames country list (`countryInfo.txt`, Babel territory names) — + automatic, − lists «الصحراء الغربية» (EH) as a separate country and «الأراضي الفلسطينية» for PS.
  2. CLDR list + a small override table applied in `tools/build_data.py` (EH towns merged into MA, PS shown as «فلسطين»).
- **Verdict**: one clearly better for a Moroccan app that follows the Ministry of Habous.
- **Chosen**: 2 — decided by us after the QA report of 2026-11-27. IL: the owner decided on 2026-11-27 to show «فلسطين» only, with all its towns (no separate IL entry); a few GeoNames Arabic spellings corrected (القدس، حيفا، عسقلان…).
- **Why**: matches the official Moroccan position; the data stays generated from the same open sources.

## 2026-11-23 — Pinned hizb after the Fajr / Maghrib adhkar

- **Candidates**
  1. Pin the existing hizb card (number, first words, start/end) in the big panel for N minutes.
  2. Scroll the full hizb text — needs a bundled, licensed Warsh/Hafs text and more storage on TV boxes.
- **Verdict**: equally possible → shown to the owner.
- **Chosen**: 1 (start after the adhkar; 10–60 min, default 30 / 40) — chosen by the owner on 2026-11-23.
- **Why**: works offline with the data already in the app; no extra storage.

## 2026-11-21 — Adhan background videos

- **Candidates**
  1. Bundle videos in the APK — − TV boxes have little storage, every update gets heavy.
  2. Optional download from GitHub Releases with an online JSON catalogue (https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) — + free, new clips without an app release, − GitHub assets send no CORS headers (download through a native plugin).
  3. Built-in vector animation only — + offline, − no real mosque imagery.
- **Verdict**: 2 + 3 together clearly best for TV boxes.
- **Chosen**: optional download (2), animation (3) as the offline fallback; format MP4 H.264 (hardware decoded on Android 9 boxes; VP9/H.265/AV1 rejected) — agreed with the owner.
- **Why**: storage-safe («حماية الذاكرة»: one clip per prayer by default), works offline.

## 2026-11-16 — Option lists on mosque TVs (remote control)

- **Candidates**
  1. Native `<select>` pop-up — − on some TV WebViews the arrows kept moving the page behind the open list.
  2. Own option list drawn by the app (`picker.js`), D-pad driven, as Android TV guidance asks for predictable focus (https://developer.android.com/training/tv/start/navigation).
- **Verdict**: one clearly better (2), measured on the Android 9 and 11 TV emulators.
- **Chosen**: 2 — decided by us.

## 2026-11 — Prayer-time source

- **Candidates**
  1. Ministry of Habous published times (https://www.habous.gov.ma) — the official reference in Morocco.
  2. Astronomical calculation only (standard methods: MWL, Umm al-Qura, …) — + works everywhere, − can differ from the Ministry by minutes.
  3. Online API of a third-party mosque-display service (e.g. https://mawaqit.net) — − depends on a third party and an account.
- **Verdict**: 1 for Morocco with 2 as fallback/worldwide is clearly best.
- **Chosen**: network → local cache → bundled Habous months → calculation calibrated to Habous — decided by us, required by the owner («وفق أوقات وزارة الأوقاف المغربية، ويعمل عالمياً»).

## 2026-11 — App platform

- **Candidates**
  1. Capacitor (web UI + native Android shell, https://capacitorjs.com) — + one web code base for phone and TV, MIT.
  2. Native Kotlin per platform — − two code bases.
- **Chosen**: 1 for Android phone/TV, Python desktop app for Windows/macOS/Linux printing — decided by us.
- **Why**: free and open-source, one UI for phone and mosque TV.

## Owner decision 03/12/2026: «شاركنا الأجر»
Button → «شارك التطبيق» (phone: share sheet with the download-page link; TV/desktop: QR code) and under it «كن من الداعمين» (Patreon QR/link; never «ادعمنا», voluntary, no benefit, hidden on iOS). Full spec: C:/Users/Admin/Developer/SHARE-AJR-SPEC.md. Decided by: owner. Waits for: download-page host + Patreon page name.
