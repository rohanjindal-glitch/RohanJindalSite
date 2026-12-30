(function () {
  const S = window.SITE, POSTS = window.POSTS, PHOTOS = window.PHOTOS, GENRES = window.GENRES || [], SERIES = window.SERIES || [], BOOK = window.BOOK, A = window.ABOUT;
  const view = document.getElementById("view");
  const wipe = document.getElementById("wipe");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtDate = d => new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const inline = s => esc(s).replace(/\*(.+?)\*/g, "<em>$1</em>");

  function renderBody(text) {
    return text.split(/\n\s*\n/).map(p => {
      p = p.trim();
      if (p.startsWith("## ")) return `<h2>${inline(p.slice(3))}</h2>`;
      return `<p>${inline(p)}</p>`;
    }).join("");
  }

  const u = s => (/^(https?:)?\//.test(s) ? s : "/" + s);
  const img = (src, alt = "") => `<img src="${u(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">`;

  /* ---------- pages ---------- */
  const pages = {
    home() {
      const latest = POSTS.slice(0, 3);
      const strip = (() => { const pick = []; for (const g of GENRES) { const ph = PHOTOS.find(p => p.genre === g.slug && !pick.includes(p)); if (ph) pick.push(ph); } for (const p of PHOTOS) if (pick.length < 6 && !pick.includes(p)) pick.push(p); return pick.slice(0, 6); })();
      return `
      <section class="hero">
        <div class="hero-img" style="background-image:url('${u(S.hero)}')"></div>
        <div class="hero-shade"></div>
        <div class="hero-text">
          <p class="eyebrow rv">${esc(S.tagline)}</p>
          <h1 class="rv" style="--d:.1s">${esc(S.name)}</h1>
          <p class="lede rv" style="--d:.2s">${esc(S.intro)}</p>
          <a class="btn rv" style="--d:.3s" href="/photography">View photography <span>&rarr;</span></a>
        </div>
        <div class="scroll-cue">Scroll</div>
      </section>

      <section class="wrap">
        <div class="sec-head rv"><h2>Recent writing</h2><a href="/blog" class="more">All posts <span>&rarr;</span></a></div>
        <div class="post-list">${latest.map((p, i) => postRow(p, i)).join("")}</div>
      </section>

      <section class="wrap">
        <div class="sec-head rv"><h2>Frames</h2><a href="/photography" class="more">Gallery <span>&rarr;</span></a></div>
        <div class="strip">${strip.map((p, i) => `<a href="/photography" class="strip-item rv" style="--d:${i * .06}s">${img(p.src, p.title)}</a>`).join("")}</div>
      </section>

      <section class="wrap about">
        <div class="rv"><p class="eyebrow">About</p></div>
        <div class="rv" style="--d:.1s">${S.about.map(a => `<p>${esc(a)}</p>`).join("")}
          <a class="more" href="${A ? "/about" : "/elsewhere"}">${A ? "More about me" : "Find me elsewhere"} <span>&rarr;</span></a></div>
      </section>`;
    },

    about() {
      if (!A) return pages.notfound();
      // place the pull quote just before "This website is..." (or after the 5th paragraph)
      const paras = A.html.split(/(?<=<\/p>)\s*/).filter(Boolean);
      let at = paras.findIndex(p => /This website/i.test(p));
      if (at < 0) at = Math.min(5, paras.length);
      const quote = A.quote ? `<blockquote class="about-quote rv"><p>${esc(A.quote)}</p></blockquote>` : "";
      const body = paras.slice(0, at).join("") + quote + paras.slice(at).join("");
      return `
      <section class="wrap page-head">
        <p class="eyebrow rv">About</p>
        <h1 class="rv" style="--d:.08s">${esc(A.title)}</h1>
        <p class="lede rv" style="--d:.16s">${esc(A.intro)}</p>
      </section>
      <section class="wrap about-page">
        <aside class="about-side">
          ${A.photo ? `<figure class="about-photo rv">${img(A.photo, "Photograph by Rohan Jindal")}</figure>` : ""}
          ${A.facts.length ? `<dl class="about-facts rv" style="--d:.1s">${A.facts.map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join("")}</dl>` : ""}
        </aside>
        <div class="prose about-prose rv" style="--d:.12s">${body}</div>
      </section>
      <section class="wrap about-next">
        <a class="link-card rv" href="/blog"><span class="eyebrow">Read</span><strong>The writing</strong><p>Travel diaries, small moments and the lessons in between.</p><span class="go">Open &rarr;</span></a>
        <a class="link-card rv" style="--d:.08s" href="/photography"><span class="eyebrow">See</span><strong>The photographs</strong><p>Streets, stages, strangers and quiet light.</p><span class="go">Open &rarr;</span></a>
        <a class="link-card rv" style="--d:.16s" href="/book"><span class="eyebrow">The book</span><strong>It's Already Too Late</strong><p>The novel I wrote at sixteen.</p><span class="go">Open &rarr;</span></a>
      </section>`;
    },

    work() {
      const W = window.WORK;
      if (!W) return pages.notfound();
      const KIND = { tech: "Code & AI", creative: "Camera", more: "Beyond" };
      const ext = (url, label) => url ? `<a class="w-link" href="${esc(url)}" target="_blank" rel="noopener">${label} <span>&nearr;</span></a>` : "";
      const certs = W.certifications.map((c, i) => `
        <article class="w-cert k-${c.kind} rv" style="--d:${(i % 3) * .06}s" data-kind="${c.kind}">
          <span class="w-kind">${KIND[c.kind]}</span>
          <h3>${esc(c.name)}</h3>
          <p>${esc(c.issuer)}${c.date ? ` &middot; ${esc(c.date)}` : ""}</p>
          ${ext(c.url, "Verify")}
        </article>`).join("");
      const kinds = ["tech", "creative", "more"].filter(k => W.certifications.some(c => c.kind === k));
      return `
      <section class="wrap w-hero">
        <p class="eyebrow rv">Work &amp; study</p>
        <h1 class="rv" style="--d:.08s">${esc(W.title)}</h1>
        <p class="w-intro rv" style="--d:.16s">${esc(W.intro)}</p>
        <div class="w-cta rv" style="--d:.24s">
          ${W.linkedin ? `<a class="w-btn" href="${esc(W.linkedin)}" target="_blank" rel="noopener">Connect on LinkedIn <span>&nearr;</span></a>` : ""}
          <a class="w-btn ghost" href="#certs" data-jump>See certifications <span>&darr;</span></a>
        </div>
      </section>
      ${W.stats.length ? `<section class="wrap w-stats">${W.stats.map((s, i) => `<div class="w-stat s${i % 4} rv" style="--d:${i * .08}s"><strong data-count="${esc(s.value)}">${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join("")}</section>` : ""}
      ${W.highlight ? `<section class="wrap"><div class="w-win rv">
        <span class="w-star" aria-hidden="true">&#9733;</span>
        <p class="w-win-eyebrow">${esc(W.highlight.eyebrow)}</p>
        <h2>${esc(W.highlight.title)}</h2>
        <p>${esc(W.highlight.text)}</p>
        ${W.highlight.tags.length ? `<div class="w-tags">${W.highlight.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
      </div></section>` : ""}
      <section class="wrap w-two">
        <div>
          <h2 class="w-h rv">Studies</h2>
          <ol class="w-line">${W.education.map((e, i) => `<li class="rv" style="--d:${i * .08}s"><span class="w-dates">${esc(e.dates)}</span><strong>${esc(e.degree)}</strong><em>${esc(e.school)}</em></li>`).join("")}</ol>
        </div>
        <div>
          <h2 class="w-h rv">Experience</h2>
          <ol class="w-line">${W.experience.map((e, i) => `<li class="rv" style="--d:${i * .08}s"><span class="w-dates">${esc(e.dates)}${e.type ? ` &middot; ${esc(e.type)}` : ""}</span><strong>${esc(e.role)}</strong><em>${esc(e.org)}${e.place ? ` &middot; ${esc(e.place)}` : ""}</em>${e.text ? `<p>${esc(e.text)}</p>` : ""}</li>`).join("")}</ol>
        </div>
      </section>
      <section class="wrap" id="certs">
        <div class="w-certs-head">
          <h2 class="w-h rv">Certifications <sup>${W.certifications.length}</sup></h2>
          <div class="w-filter rv" role="group" aria-label="Filter certifications">
            <button class="on" data-kind="all">All</button>${kinds.map(k => `<button data-kind="${k}">${KIND[k]}</button>`).join("")}
          </div>
        </div>
        <div class="w-certs">${certs}</div>
      </section>
      ${W.skills.length ? `<section class="wrap"><h2 class="w-h rv">Skills</h2><div class="w-skills">${W.skills.map((g, i) => `<div class="w-skill g${i % 4} rv" style="--d:${i * .06}s"><span class="eyebrow">${esc(g.group)}</span><div>${g.items.map(t => `<span>${esc(t)}</span>`).join("")}</div></div>`).join("")}</div></section>` : ""}
      ${W.posts.length ? `<section class="wrap"><h2 class="w-h rv">From LinkedIn</h2><div class="w-posts">${W.posts.map((p, i) => `<a class="w-post rv" style="--d:${i * .08}s" href="${esc(W.linkedin ? W.linkedin.replace(/\/?$/, "/recent-activity/all/") : "#")}" target="_blank" rel="noopener"><span class="w-dates">${esc(p.date)}</span><strong>${esc(p.title)}</strong><p>${esc(p.text)}</p><span class="go">Read on LinkedIn &nearr;</span></a>`).join("")}</div></section>` : ""}
      <section class="wrap w-end rv">
        <p>Looking for a camera person, a teammate for the next hackathon, or someone who writes?</p>
        ${W.linkedin ? `<a class="w-btn" href="${esc(W.linkedin)}" target="_blank" rel="noopener">Let's talk <span>&nearr;</span></a>` : ""}
      </section>`;
    },

    blog() {
      return `
      <section class="wrap page-head">
        <p class="eyebrow rv">Writing</p>
        <h1 class="rv" style="--d:.08s">Straight up from my diary</h1>
        <p class="lede rv" style="--d:.16s">Travel, life lessons, and the small moments that stay.</p>
      </section>
      <section class="wrap"><div class="post-list">${blogList()}</div></section>`;
    },

    series(slug) {
      const s = SERIES.find(x => x.slug === slug);
      if (!s) return pages.notfound();
      const parts = s.posts.map(bySlug);
      const mins = parts.reduce((n, p) => n + p.minutes, 0);
      return `
      <section class="wrap page-head">
        <a href="/blog" class="back rv">&larr; All writing</a>
        <p class="eyebrow rv">A series &middot; ${parts.length} part${parts.length > 1 ? "s" : ""} &middot; ${mins} min read in all</p>
        <h1 class="rv" style="--d:.08s">${esc(s.name)}</h1>
        <p class="lede rv" style="--d:.16s">${esc(s.excerpt)}</p>
        <a class="btn rv" style="--d:.24s" href="/blog/${parts[0].slug}">Start reading <span>&rarr;</span></a>
      </section>
      <section class="wrap"><div class="post-list">${parts.map((p, i) => postRow(p, i, `Part ${p.part}`)).join("")}</div></section>`;
    },

    post(slug) {
      const i = POSTS.findIndex(p => p.slug === slug);
      if (i < 0) return pages.notfound();
      const p = POSTS[i];
      const s = p.series && SERIES.find(x => x.slug === p.seriesSlug);
      const parts = s ? s.posts.map(bySlug) : [];
      const nextPart = s && parts[p.part];
      let other = POSTS.slice(i + 1).concat(POSTS.slice(0, i)).find(x => !s || x.seriesSlug !== s.slug);
      if (other && other.series) other = bySlug(SERIES.find(x => x.slug === other.seriesSlug).posts[0]);
      const eyebrow = s
        ? `<a href="/series/${s.slug}">${esc(s.name)}</a> &middot; Part ${p.part}${p.of > 1 ? ` of ${p.of}` : ""}`
        : "Straight Up From My Diary";
      const seriesBox = s ? `
          <nav class="series-nav" aria-label="${esc(s.name)} series">
            <p class="eyebrow">${p.of > 1 ? `${esc(s.name)} &middot; ${p.of} parts` : `${esc(s.name)} &middot; more parts coming`}</p>
            <ol>${parts.map(x => `<li${x.slug === p.slug ? ' class="here" aria-current="page"' : ""}><a href="/blog/${x.slug}"><span>${String(x.part).padStart(2, "0")}</span>${esc(x.title)}</a></li>`).join("")}</ol>
          </nav>` : "";
      const nextBlock = nextPart
        ? `<p class="eyebrow">Next in the series &middot; Part ${nextPart.part}</p><a class="next-link" href="/blog/${nextPart.slug}">${esc(nextPart.title)} <span>&rarr;</span></a>`
        : other
          ? `<p class="eyebrow">${s && p.of > 1 ? "Series complete &middot; Read next" : "Next"}</p><a class="next-link" href="/blog/${other.slug}">${esc(full(other))} <span>&rarr;</span></a>`
          : "";
      return `
      <article class="post">
        <header class="wrap-narrow post-head">
          <a href="${s ? "/series/" + s.slug : "/blog"}" class="back rv">&larr; ${s ? "The series" : "All writing"}</a>
          <p class="eyebrow rv post-meta"><span class="pm-a">${eyebrow}</span><span class="pm-sep"> &middot; </span><span class="pm-b">${fmtDate(p.date)} &middot; ${p.minutes} min read</span></p>
          <h1 class="rv" style="--d:.08s">${esc(p.title)}</h1>
        </header>
        ${p.cover ? `<figure class="post-cover rv" style="--d:.16s">${img(p.cover, p.title)}</figure>` : ""}
        ${(p.soundtrack || []).length ? `<aside class="wrap-narrow sound rv" aria-label="Soundtrack"><p class="eyebrow">Playing while I wrote this</p>${p.soundtrack.map(t => `<div class="sound-t"><button class="sound-play" data-kind="${t.kind}" data-id="${t.id}" aria-label="Play ${esc(t.title || "this track")} on Spotify"><span class="disc" aria-hidden="true"></span><span class="sound-txt"><b>${esc(t.title || "Listen on Spotify")}</b>${t.artist ? `<i>${esc(t.artist)}</i>` : ""}${t.note ? `<small>${esc(t.note)}</small>` : ""}</span><span class="sound-go">Play &#9656;</span></button></div>`).join("")}</aside>` : ""}
        <div class="wrap-narrow prose">${p.html}</div>
        <footer class="wrap-narrow post-foot">
          ${nextBlock}
          ${seriesBox}
        </footer>
      </article>`;
    },

    postcard(id) {
      const q = new URLSearchParams(location.search);
      const to = (q.get("to") || "").slice(0, 40), msg = (q.get("m") || "").slice(0, 280), from = (q.get("from") || "").slice(0, 40);
      const ph = PHOTOS.find(p => pid(p) === id);
      if (id && !ph) return pages.notfound();
      if (ph && msg) return `
      <section class="wrap pc-view">
        <p class="eyebrow rv">${to ? "A postcard for " + esc(to) : "Someone sent you a postcard"}</p>
        <h1 class="rv" style="--d:.06s">${from ? esc(from) + " sent you this." : "This one is for you."}</h1>
        ${pcCard(ph, to, msg, from, true, q.get("d"))}
        <p class="pc-hint rv" style="--d:.2s">Tap the card to turn it over</p>
        <div class="pc-actions rv" style="--d:.24s"><a class="btn" href="/postcard/${pid(ph)}${from ? "?reply=" + encodeURIComponent(from) : ""}">Send one back <span>&rarr;</span></a><a class="btn ghost" href="/photography">See the photographs</a></div>
      </section>`;
      const pick = ph || PHOTOS[0];
      return `
      <section class="wrap page-head">
        <p class="eyebrow rv">Postcards</p>
        <h1 class="rv" style="--d:.08s">Send a postcard</h1>
        <p class="lede rv" style="--d:.16s">Pick one of my photographs, write a few lines, and send it to someone as a link.</p>
      </section>
      <section class="wrap pc-make" data-id="${pid(pick)}">
        <div class="pc-left">
          ${pcCard(pick, "", "", "", false)}
          <form class="pc-form" autocomplete="off">
            <label>To<input name="to" maxlength="40" placeholder="Their name" value="${esc((q.get("reply") || "").slice(0, 40))}"></label>
            <label>Your note<textarea name="m" maxlength="180" rows="4" placeholder="Saw this and thought of you."></textarea><small class="pc-count">180</small></label>
            <label>From<input name="from" maxlength="40" placeholder="Your name"></label>
            <button class="btn" type="submit">Make my postcard <span>&rarr;</span></button>
            <div class="pc-done" hidden>
              <p class="eyebrow">Your postcard is ready</p>
              <input class="pc-link" readonly aria-label="Postcard link">
              <div class="pc-share"><button type="button" class="btn" data-act="copy">Copy link</button><a class="btn ghost" data-act="wa" target="_blank" rel="noopener">WhatsApp</a><button type="button" class="btn ghost" data-act="share" hidden>Share</button></div>
              <small class="muted">Anyone with the link can read the note.</small>
            </div>
          </form>
        </div>
        <div class="pc-pick">
          <p class="eyebrow">Choose a photograph</p>
          <div class="pc-grid">${PHOTOS.map(p => `<button type="button" class="pc-thumb${p === pick ? " on" : ""}" data-id="${pid(p)}" aria-label="${esc(p.title || "Photograph")}">${img(p.src, "")}</button>`).join("")}</div>
        </div>
      </section>`;
    },

    photography(genre) {
      const g = GENRES.find(x => x.slug === genre);
      if (genre && !g) return pages.notfound();
      const pills = [{ slug: "", name: "All", count: PHOTOS.length }, ...GENRES]
        .map(x => `<a class="pill${x.slug === (genre || "") ? " on" : ""}" data-genre="${x.slug}" href="/photography${x.slug ? "/" + x.slug : ""}">${esc(x.name)}<sup>${x.count}</sup></a>`).join("");
      return `
      <section class="wrap page-head">
        <p class="eyebrow rv">Photography</p>
        <h1 class="rv" style="--d:.08s">Until color</h1>
        <p class="lede rv genre-lede" style="--d:.16s">${esc(g ? g.blurb : "Street frames, light, and strangers passing through it.")}</p>
      </section>
      <nav class="wrap pills rv" style="--d:.2s" aria-label="Photo genres">${pills}</nav>
      <section class="wrap-wide"><div class="masonry" id="masonry">${gridHTML(genre)}</div></section>
      <section class="wrap pc-promo rv"><p>Like one of these? <a href="/postcard">Send it to someone as a postcard &rarr;</a></p></section>
      <section class="wrap cta rv"><p>More on Instagram</p><a class="btn" href="${S.links[0].url}" target="_blank" rel="noopener">${esc(S.links[0].handle)} <span>&rarr;</span></a></section>`;
    },

    book() {
      const ch = BOOK.chapters || [];
      return `
      <section class="wrap book-hero">
        <div class="book-cover rv">${BOOK.cover
          ? `<div class="cover-img">${img(BOOK.cover, `${BOOK.title}, ${BOOK.edition || ""} cover`)}${BOOK.status ? `<span class="cover-ribbon">${esc(BOOK.status)}</span>` : ""}</div>`
          : `<div class="cover-art"><span>${esc(BOOK.title)}</span><i>Rohan Jindal</i></div>`}</div>
        <div>
          <p class="eyebrow rv">The book${BOOK.edition ? ` <span class="edition-badge">${esc(BOOK.edition)}${BOOK.status ? ` &middot; ${esc(BOOK.status)}` : ""}</span>` : ""}</p>
          <h1 class="rv" style="--d:.08s">${esc(BOOK.title)}</h1>
          <p class="sub rv" style="--d:.12s">${esc(BOOK.tagline || BOOK.subtitle)}</p>
          <div class="book-blurb rv" style="--d:.18s">${BOOK.blurb.map(b => `<p>${esc(b)}</p>`).join("")}</div>
          <ul class="tags rv" style="--d:.24s">${BOOK.themes.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
          ${BOOK.buyUrl ? `<a class="btn rv" style="--d:.3s" href="${BOOK.buyUrl}" target="_blank" rel="noopener">Read the book <span>&rarr;</span></a>` : ""}
        </div>
      </section>
      <section class="wrap-narrow">
        <div class="sec-head rv"><h2>Read</h2></div>
        ${ch.length ? ch.map((c, i) => `<a class="chapter rv" href="/book/${i}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span class="ct">${esc(c.title)}</span><span class="arr">&rarr;</span></a>`).join("")
          : `<p class="muted rv">Excerpts and chapters are on their way.</p>`}
      </section>`;
    },

    chapter(i) {
      const c = (BOOK.chapters || [])[i];
      if (!c) return pages.notfound();
      const prev = BOOK.chapters[i - 1], next = BOOK.chapters[+i + 1];
      return `
      <article class="post">
        <header class="wrap-narrow post-head">
          <a href="/book" class="back rv">&larr; ${esc(BOOK.title)}</a>
          <p class="eyebrow rv">Chapter ${+i + 1}</p>
          <h1 class="rv" style="--d:.08s">${esc(c.title)}</h1>
        </header>
        <div class="wrap-narrow prose">${renderBody(c.body)}</div>
        <footer class="wrap-narrow post-foot pager">
          ${prev ? `<a href="/book/${i - 1}">&larr; ${esc(prev.title)}</a>` : "<span></span>"}
          ${next ? `<a href="/book/${+i + 1}">${esc(next.title)} &rarr;</a>` : ""}
        </footer>
      </article>`;
    },

    elsewhere() {
      return `
      <section class="wrap page-head">
        <p class="eyebrow rv">Elsewhere</p>
        <h1 class="rv" style="--d:.08s">Find me out there</h1>
        <p class="lede rv" style="--d:.16s">The side of things that lives outside this page.</p>
      </section>
      <section class="wrap"><div class="link-grid">
        ${S.links.filter(l => l.url).map((l, i) => {
          const url = l.url;
          return `<a class="link-card rv" style="--d:${i * .08}s" href="${url}" target="_blank" rel="noopener">
            <span class="eyebrow">${esc(l.label)}</span><strong>${esc(l.handle)}</strong><p>${esc(l.note)}</p><span class="go">Visit &nearr;</span></a>`;
        }).join("")}
      </div></section>
      <section class="wrap-wide">
        <div class="sec-head wrap rv"><h2>From the feed</h2><a class="more" href="${S.links[0].url}" target="_blank" rel="noopener">@rohn.photo <span>&rarr;</span></a></div>
        <div class="feed">${PHOTOS.slice(0, 8).map((p, i) => `<a class="feed-item rv" style="--d:${i * .05}s" href="${S.links[0].url}" target="_blank" rel="noopener">${img(p.src, p.title)}</a>`).join("")}</div>
      </section>`;
    },

    atlas() {
      const AT = window.ATLAS;
      if (!AT) return pages.notfound();
      const P = AT.places, J = AT.journeys;
      const W = 760, H = 1400, K = 100, CS = Math.cos(25 * Math.PI / 180);
      const X = lon => +((lon - 71.3) * K * CS).toFixed(1), Y = lat => +((32.4 - lat) * K).toFixed(1);
      const pt = name => { const p = P.find(q => q.name === name); return [X(p.lon), Y(p.lat)]; };
      const slugOf = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const km = (a, b) => { const r = Math.PI / 180, d = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(d)); };
      let total = 0;
      const legs = J.map((j, ji) => j.route.slice(1).map((to, i) => {
        const from = j.route[i], a = P.find(q => q.name === from), b = P.find(q => q.name === to);
        total += km(a, b);
        const [x1, y1] = pt(from), [x2, y2] = pt(to), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
        const bend = [1, -1, .5][ji % 3] * Math.min(110, len * .14);
        const cx = (x1 + x2) / 2 - dy / len * bend, cy = (y1 + y2) / 2 + dx / len * bend;
        return `<path class="at-leg" data-j="${ji}" pathLength="1" style="--i:${ji * 3 + i}" d="M${x1} ${y1} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2} ${y2}"/>`;
      }).join("")).join("");
      const grid = [20, 22, 24, 26, 28, 30, 32].map(l => `<line x1="0" x2="${W}" y1="${Y(l)}" y2="${Y(l)}"/><text x="8" y="${Y(l) - 8}">${l}°N</text>`).join("")
        + [72, 74, 76, 78].map(l => `<line y1="0" y2="${H}" x1="${X(l)}" x2="${X(l)}"/><text x="${X(l) + 8}" y="${H - 12}">${l}°E</text>`).join("");
      const tropic = `<line class="at-tropic" x1="0" x2="${W}" y1="${Y(23.44)}" y2="${Y(23.44)}"/><text class="at-tropic-t" x="${W - 10}" y="${Y(23.44) + 22}" text-anchor="end">Tropic of Cancer</text>`;
            const dots = P.map(p => { const x = X(p.lon), y = Y(p.lat), L = { left: [-20, 11, "end"], above: [0, -24, "middle"], below: [0, 46, "middle"] }[p.label] || [20, 11, "start"];
        return `<g class="at-place${p.home ? " home" : ""}" data-p="${slugOf(p.name)}" tabindex="0" role="button" aria-label="${esc(p.name)}" transform="translate(${x} ${y})">
          <circle class="at-hit" r="30"/>${p.home ? `<circle class="at-ring" r="18"/>` : ""}<circle class="at-dot" r="${p.home ? 9 : 8}"/>
          <text x="${L[0]}" y="${L[1]}" text-anchor="${L[2]}">${esc(p.name)}</text></g>`; }).join("");
      return `
      <section class="wrap page-head atlas-head">
        <p class="eyebrow rv">${P.length} places &middot; ${J.length} journeys</p>
        <h1 class="rv" style="--d:.1s">${esc(AT.title)}</h1>
        <p class="lede rv" style="--d:.2s">${esc(AT.intro)}</p>
      </section>
      <section class="wrap atlas">
        <div class="at-mapwrap rv">
          <svg class="at-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of the places Rohan has travelled">
            <g class="at-grid">${grid}</g>${tropic}<g class="at-legs">${legs}</g><g>${dots}</g>
          </svg>
          <p class="at-compass" aria-hidden="true">N &uarr;</p>
        </div>
        <aside class="at-panel rv" style="--d:.15s" aria-live="polite"></aside>
      </section>`;
    },
    notfound() {
      return `<section class="wrap page-head"><p class="eyebrow">404</p><h1>Nothing here.</h1><a class="btn" href="/">Back home <span>&rarr;</span></a></section>`;
    }
  };

  let shown = PHOTOS;
  const pid = p => p.src.split("/").pop().replace(/\.\w+$/, "");
  const nl = s => esc(s).replace(/\n/g, "<br>");
  function pcFit(card) {
    const body = card && card.querySelector(".pc-body"); if (!body) return false;
    body.style.fontSize = "";
    let fs = parseFloat(getComputedStyle(body).fontSize);
    while (body.scrollHeight > body.clientHeight + 1 && fs > 10) { fs -= 0.5; body.style.fontSize = fs + "px"; }
    return body.scrollHeight > body.clientHeight + 1;
  }
  function pcCard(ph, to, msg, from, view, sent) {
    const sd = sent && /^\d{4}-\d{2}-\d{2}$/.test(sent) ? new Date(sent + "T12:00:00") : new Date();
    const d = sd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return `<div class="pc rv${view ? " pc-flip" : ""}" style="--d:.12s"${view ? ' role="button" tabindex="0" aria-label="Turn the postcard over"' : ""}><div class="pc-in">
      <div class="pc-front">${img(ph.src, ph.title || "Photograph by Rohan Jindal")}<span class="pc-credit">Photograph by Rohan Jindal</span></div>
      <div class="pc-back">
        <div class="pc-msg"><p class="pc-to">${to ? "Dear " + esc(to) + "," : "Dear you,"}</p><p class="pc-body">${msg ? nl(msg) : "Saw this and thought of you."}</p><p class="pc-from">${from ? "— " + esc(from) : ""}</p></div>
        <div class="pc-side">
          <div class="pc-stamp">${img(ph.src, "")}</div>
          <div class="pc-mark"><span>ROHANJINDAL.IN</span><b>${d}</b></div>
          <div class="pc-lines"><i>${esc(ph.title || "From my camera")}</i><i></i><i></i></div>
        </div>
      </div>
    </div></div>`;
  }
  function gridHTML(genre) {
    shown = genre ? PHOTOS.filter(p => p.genre === genre) : PHOTOS;
    return shown.map((p, i) => `<figure class="m-item rv" data-i="${i}">${img(p.src, p.title || "Photograph " + (i + 1))}${p.title ? `<figcaption>${esc(p.title)}</figcaption>` : ""}</figure>`).join("");
  }

  function switchGenre(slug) {
    const grid = document.getElementById("masonry");
    const g = GENRES.find(x => x.slug === slug);
    document.querySelectorAll(".pill").forEach(p => p.classList.toggle("on", p.dataset.genre === slug));
    document.querySelector(".genre-lede").textContent = g ? g.blurb : "Street frames, light, and strangers passing through it.";
    document.title = g ? `${g.label || g.name} photography — Rohan Jindal` : "Photography — Rohan Jindal";
    grid.classList.add("fading");
    setTimeout(() => {
      grid.innerHTML = gridHTML(slug);
      grid.classList.remove("fading");
      bind();
    }, reduce ? 0 : 280);
  }

  const bySlug = slug => POSTS.find(p => p.slug === slug);
  const full = p => (p.series ? `${p.series}: ${p.title}` : p.title);

  // Writing page: posts newest first, but a series with 2+ parts shows once, as a group, where its newest part falls
  function blogList() {
    const done = new Set();
    let n = 0;
    return POSTS.map(p => {
      const s = p.series && SERIES.find(x => x.slug === p.seriesSlug);
      if (!s || s.posts.length < 2) return postRow(p, n++);
      if (done.has(s.slug)) return "";
      done.add(s.slug);
      return seriesBlock(s, n++);
    }).join("");
  }

  function seriesBlock(s, i) {
    const parts = s.posts.map(bySlug);
    return `<div class="series-block rv" style="--d:${i * .06}s">
      <a class="post-row sb-head" href="/series/${s.slug}">
        <span class="pr-date">Series &middot; ${parts.length} parts</span>
        <span class="pr-main"><strong>${esc(s.name)}</strong><em>${esc(s.excerpt)}</em></span>
        <span class="pr-arrow">&rarr;</span>
        ${s.cover ? `<span class="pr-thumb">${img(s.cover, "")}</span>` : ""}
      </a>
      <ol class="sb-parts">${parts.map(p => `<li><a href="/blog/${p.slug}"><span class="sb-n">${String(p.part).padStart(2, "0")}</span><span class="sb-t">${esc(p.title)}</span><span class="sb-m">${p.minutes} min</span></a></li>`).join("")}</ol>
    </div>`;
  }

  function postRow(p, i, side) {
    const tag = p.series ? `<span class="pr-series">${esc(p.series)} &middot; Part ${p.part}</span>` : "";
    return `<a class="post-row rv" style="--d:${i * .06}s" href="/blog/${p.slug}">
      <span class="pr-date">${side || fmtDate(p.date)}</span>
      <span class="pr-main">${side ? "" : tag}<strong>${esc(p.title)}</strong><em>${esc(p.excerpt)}</em></span>
      <span class="pr-arrow">&rarr;</span>
      ${p.cover ? `<span class="pr-thumb">${img(p.cover, "")}</span>` : ""}
    </a>`;
  }

  // If an image ever fails (deleted file, old cached page), hide it rather than show a broken icon
  document.addEventListener("error", e => { if (e.target && e.target.tagName === "IMG") e.target.classList.add("img-failed"); }, true);
  document.querySelectorAll("img").forEach(i => { if (i.complete && !i.naturalWidth && i.getAttribute("src")) i.classList.add("img-failed"); });

  /* ---------- router ---------- */
  const TITLES = { postcard: "Send a postcard", atlas: "Atlas", blog: "Writing", photography: "Photography", book: "Book", about: "About", work: "Work", elsewhere: "Elsewhere" };

  function route() {
    const [a, b] = location.pathname.replace(/\.html$/, "").split("/").filter(Boolean);
    let html, key = a || "home", title = TITLES[a] ? `${TITLES[a]} — Rohan Jindal` : "Rohan Jindal — Writer & Street Photographer";
    if (!a) html = pages.home();
    else if (a === "blog" && b) {
      const p = POSTS.find(x => x.slug === b);
      html = pages.post(b);
      title = p ? `${full(p)} — Rohan Jindal` : "Not found — Rohan Jindal";
    }
    else if (a === "series") {
      html = pages.series(b);
      const s = SERIES.find(x => x.slug === b);
      title = s ? `${s.name} — a series by Rohan Jindal` : "Not found — Rohan Jindal";
      key = "blog";
    }
    else if (a === "blog") html = pages.blog();
    else if (a === "book" && b !== undefined) html = pages.chapter(b);
    else if (a === "photography") {
      html = pages.photography(b);
      const g = GENRES.find(x => x.slug === b);
      if (g) title = `${g.label || g.name} photography — Rohan Jindal`;
    }
    else if (a === "postcard") { html = pages.postcard(b); if (b && new URLSearchParams(location.search).get("m")) title = "A postcard for you — Rohan Jindal"; }
    else if (["book", "about", "work", "elsewhere", "atlas"].includes(a) && !b) html = pages[a]();
    else { html = pages.notfound(); title = "Not found — Rohan Jindal"; }
    return { html, key, title };
  }

  let first = true;
  function go() {
    const { html, key, title } = route();
    const swap = () => {
      view.innerHTML = html;
      window.scrollTo({ top: 0, behavior: "instant" });
      document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === key));
      document.body.dataset.page = key;
      document.title = title;
      bind();
    };
    if (first || reduce) { first = false; swap(); return; }
    wipe.classList.add("in");
    setTimeout(() => { swap(); requestAnimationFrame(() => wipe.classList.remove("in")); }, 380);
  }

  /* ---------- reveal, parallax, lightbox ---------- */
  let io;
  function atlasBind(root) {
    const AT = window.ATLAS, P = AT.places, J = AT.journeys, panel = root.querySelector(".at-panel");
    const slugOf = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const km = (a, b) => { const r = Math.PI / 180, d = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(d)); };
    const jkm = j => j.route.slice(1).reduce((s, to, i) => s + km(P.find(q => q.name === j.route[i]), P.find(q => q.name === to)), 0);
    const total = J.reduce((s, j) => s + jkm(j), 0);
    const fmt = n => Math.round(n / 10) * 10 >= 1000 ? Math.round(n / 10) * 10 : Math.round(n);
    const thumb = id => { const ph = PHOTOS.find(x => pid(x) === id); return ph ? ph : null; };
    const setMap = (place, ji) => {
      root.querySelectorAll(".at-place").forEach(g => {
        const name = P.find(p => slugOf(p.name) === g.dataset.p).name;
        g.classList.toggle("on", !!place && slugOf(place.name) === g.dataset.p);
        g.classList.toggle("dim", ji != null && !J[ji].route.includes(name));
      });
      root.querySelectorAll(".at-leg").forEach(l => {
        const j = +l.dataset.j, hit = ji != null ? j === ji : place ? J[j].route.includes(place.name) : false;
        l.classList.toggle("hot", hit); l.classList.toggle("dim", (ji != null || !!place) && !hit);
      });
      root.querySelectorAll(".at-j").forEach(b => b.classList.toggle("on", +b.dataset.j === ji));
    };
    const journeyList = (ids, active) => `<div class="at-js">${ids.map(i => `<button class="at-j${i === active ? " on" : ""}" data-j="${i}"><span>${esc(J[i].name)}</span><small>${J[i].year ? esc(J[i].year) + " &middot; " : ""}${new Set(J[i].route).size} places &middot; ${fmt(jkm(J[i])).toLocaleString("en-IN")} km</small></button>`).join("")}</div>`;
    const overview = ji => {
      panel.innerHTML = `<div class="at-card">
        <p class="eyebrow">So far</p>
        <p class="at-big">${fmt(total).toLocaleString("en-IN")}<span> km</span></p>
        <p class="at-sub">across ${P.length} places, as the crow flies.</p>
        <p class="eyebrow at-label">Journeys</p>${journeyList(J.map((_, i) => i), ji)}
        <p class="eyebrow at-label">Places</p>
        <div class="at-chips">${P.map(p => `<button class="at-chip${p.home ? " home" : ""}" data-p="${slugOf(p.name)}">${esc(p.name)}</button>`).join("")}</div>
        <p class="at-hint">Tap a place on the map to see what happened there.</p></div>`;
      setMap(null, ji);
    };
    const show = p => {
      const stories = p.stories.map(s => POSTS.find(x => x.slug === s)).filter(Boolean);
      const photos = p.photos.map(thumb).filter(Boolean).slice(0, 6);
      const js = J.map((j, i) => j.route.includes(p.name) ? i : -1).filter(i => i >= 0);
      panel.innerHTML = `<div class="at-card at-city">
        <button class="at-back">&larr; All places</button>
        <p class="eyebrow">${esc([p.state, p.years].filter(Boolean).join(" · "))}</p>
        <h2>${esc(p.name)}${p.home ? ` <span class="at-home">Home</span>` : ""}</h2>
        ${p.note ? `<p class="at-note">${esc(p.note)}</p>` : ""}
        ${photos.length ? `<div class="at-photos">${photos.map(ph => `<a href="/postcard/${pid(ph)}" title="Send as a postcard">${img(ph.src, ph.title || "")}</a>`).join("")}</div>` : ""}
        ${stories.length ? `<p class="eyebrow at-label">Stories from here</p><ul class="at-stories">${stories.map(s => `<li><a href="/blog/${s.slug}"><span>${esc(s.title)}</span><small>${esc(s.series ? s.series + (s.part ? " · Part " + s.part : "") : fmtDate(s.date))}</small></a></li>`).join("")}</ul>` : ""}
        ${js.length ? `<p class="eyebrow at-label">Journeys through here</p>${journeyList(js)}` : ""}
      </div>`;
      setMap(p, null);
      history.replaceState(null, "", "/atlas#" + slugOf(p.name));
    };
    const pick = slug => { const p = P.find(q => slugOf(q.name) === slug); if (p) show(p); };
    root.addEventListener("click", e => {
      const g = e.target.closest("[data-p]"), j = e.target.closest(".at-j"), back = e.target.closest(".at-back");
      if (g) { pick(g.dataset.p); if (innerWidth < 900 && g.classList.contains("at-place")) panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }
      else if (j) { overview(+j.dataset.j); history.replaceState(null, "", "/atlas"); if (innerWidth < 900) root.querySelector(".at-mapwrap").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }
      else if (back) { overview(null); history.replaceState(null, "", "/atlas"); }
    });
    root.addEventListener("keydown", e => { const g = e.target.closest(".at-place"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(g.dataset.p); } });
    const io2 = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { root.classList.add("drawn"); io2.disconnect(); } }), { threshold: .2 });
    io2.observe(root.querySelector(".at-map"));
    const h = location.hash.slice(1);
    if (h && P.some(q => slugOf(q.name) === h)) pick(h); else overview(null);
  }
  function bind() {
    { const atl = view.querySelector(".atlas"); if (atl && window.ATLAS) atlasBind(atl); }
    // postcards
    view.querySelectorAll(".pc-flip").forEach(c => {
      const t = () => c.classList.toggle("flipped");
      c.addEventListener("click", t);
      c.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t(); } });
      if (!reduce) setTimeout(() => c.classList.add("flipped"), 1600);
      const fit = () => pcFit(c);
      requestAnimationFrame(fit); addEventListener("resize", fit);
    });
    const mk = view.querySelector(".pc-make");
    if (mk) {
      const card = mk.querySelector(".pc"), form = mk.querySelector(".pc-form"), done = mk.querySelector(".pc-done");
      const setText = () => {
        const f = new FormData(form), to = String(f.get("to") || "").trim(), m = String(f.get("m") || ""), fr = String(f.get("from") || "").trim();
        card.querySelector(".pc-to").textContent = to ? `Dear ${to},` : "Dear you,";
        card.querySelector(".pc-body").innerHTML = m.trim() ? nl(m) : "Saw this and thought of you.";
        card.querySelector(".pc-from").textContent = fr ? "— " + fr : "";
        mk.querySelector(".pc-count").textContent = 180 - m.length;
        pcFit(card);
        done.hidden = true;
      };
      form.addEventListener("input", setText);
      if (form.to.value) setText();
      form.addEventListener("focusin", () => card.classList.add("flipped"));
      card.addEventListener("click", () => card.classList.toggle("flipped"));
      mk.querySelectorAll(".pc-thumb").forEach(b => b.addEventListener("click", () => {
        const ph = PHOTOS.find(p => pid(p) === b.dataset.id);
        mk.dataset.id = b.dataset.id;
        mk.querySelectorAll(".pc-thumb.on").forEach(x => x.classList.remove("on"));
        b.classList.add("on");
        card.querySelector(".pc-front img").src = u(ph.src);
        card.querySelector(".pc-stamp img").src = u(ph.src);
        card.querySelector(".pc-lines i").textContent = ph.title || "From my camera";
        card.classList.remove("flipped");
        history.replaceState(null, "", "/postcard/" + b.dataset.id);
        done.hidden = true;
        if (innerWidth < 900) card.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      }));
      form.addEventListener("submit", e => {
        e.preventDefault();
        const f = new FormData(form), q = new URLSearchParams();
        for (const k of ["to", "m", "from"]) { const v = String(f.get(k) || "").trim(); if (v) q.set(k, v); }
        if (!q.get("m")) { form.querySelector("textarea").focus(); return; }
        q.set("d", new Date().toISOString().slice(0, 10));
        const link = `${location.origin}/postcard/${mk.dataset.id}?${q}`;
        const text = `${q.get("from") || "Someone"} sent you a postcard: ${link}`;
        done.hidden = false;
        done.querySelector(".pc-link").value = link;
        done.querySelector('[data-act="wa"]').href = "https://wa.me/?text=" + encodeURIComponent(text);
        const sh = done.querySelector('[data-act="share"]');
        if (navigator.share) { sh.hidden = false; sh.onclick = () => navigator.share({ title: "A postcard for you", text: `${q.get("from") || "Someone"} sent you a postcard`, url: link }).catch(() => {}); }
        done.querySelector('[data-act="copy"]').onclick = ev => {
          const btn = ev.currentTarget, ok = () => { btn.textContent = "Copied"; setTimeout(() => btn.textContent = "Copy link", 1800); };
          if (navigator.clipboard) navigator.clipboard.writeText(link).then(ok, () => { done.querySelector(".pc-link").select(); });
          else { done.querySelector(".pc-link").select(); document.execCommand("copy"); ok(); }
        };
        done.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
      });
    }
    // soundtrack: load the Spotify player only when tapped
    view.querySelectorAll(".sound-play").forEach(btn => btn.addEventListener("click", () => {
      const box = btn.parentElement;
      box.classList.add("on");
      const f = document.createElement("iframe");
      f.src = `https://open.spotify.com/embed/${btn.dataset.kind}/${btn.dataset.id}?utm_source=generator`;
      f.height = btn.dataset.kind === "track" ? "152" : "352";
      f.setAttribute("scrolling", "no");
      f.loading = "lazy";
      f.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
      f.title = btn.getAttribute("aria-label");
      f.className = "sound-frame";
      box.appendChild(f);
    }, { once: true }));
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); }
    }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
    view.querySelectorAll(".rv").forEach(el => io.observe(el));
    view.querySelectorAll(".m-item").forEach(el => el.addEventListener("click", () => openLB(+el.dataset.i)));
    // work page: count-up numbers, certificate filter, in-page jump
    const counters = view.querySelectorAll("[data-count]");
    if (counters.length) {
      const cio = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        const el = e.target, to = parseInt(el.dataset.count, 10), suffix = el.dataset.count.replace(/^\d+/, "");
        if (reduce || !to) return;
        const t0 = performance.now(), dur = 1100;
        const step = t => { const k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suffix; if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }), { threshold: .6 });
      counters.forEach(c => cio.observe(c));
    }
    view.querySelectorAll(".w-filter button").forEach(b => b.addEventListener("click", () => {
      view.querySelectorAll(".w-filter button").forEach(x => x.classList.toggle("on", x === b));
      view.querySelectorAll(".w-cert").forEach(c => c.classList.toggle("hide", b.dataset.kind !== "all" && c.dataset.kind !== b.dataset.kind));
    }));
    view.querySelectorAll("[data-jump]").forEach(a => a.addEventListener("click", e => {
      e.preventDefault(); const t = document.querySelector(a.getAttribute("href")); if (t) t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }));
  }

  const heroScroll = () => {
    const h = document.querySelector(".hero-img");
    if (h && !reduce) h.style.transform = `translate3d(0,${Math.min(scrollY, 900) * .25}px,0) scale(1.08)`;
    document.getElementById("nav").classList.toggle("solid", scrollY > 40);
  };
  addEventListener("scroll", heroScroll, { passive: true });

  const lb = document.getElementById("lightbox"), lbImg = lb.querySelector("img"), lbCount = lb.querySelector(".lb-count");
  let cur = 0;
  function showLB(i) {
    cur = (i + shown.length) % shown.length;
    lbImg.classList.remove("ready");
    lbImg.onload = () => lbImg.classList.add("ready");
    lbImg.src = u(shown[cur].src);
    lbImg.alt = shown[cur].title || "";
    lbCount.textContent = `${cur + 1} / ${shown.length}${shown[cur].title ? " — " + shown[cur].title : ""}`;
    lbPost.href = "/postcard/" + pid(shown[cur]);
  }
  function openLB(i) { showLB(i); lb.classList.add("open"); lb.setAttribute("aria-hidden", "false"); document.body.classList.add("lock"); }
  function closeLB() { lb.classList.remove("open"); lb.setAttribute("aria-hidden", "true"); document.body.classList.remove("lock"); }
  const lbPost = lb.querySelector(".lb-post");
  lbPost.addEventListener("click", closeLB);
  lb.querySelector(".lb-close").onclick = closeLB;
  lb.querySelector(".lb-prev").onclick = () => showLB(cur - 1);
  lb.querySelector(".lb-next").onclick = () => showLB(cur + 1);
  lb.addEventListener("click", e => { if (e.target === lb) closeLB(); });
  addEventListener("keydown", e => {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") closeLB();
    if (e.key === "ArrowLeft") showLB(cur - 1);
    if (e.key === "ArrowRight") showLB(cur + 1);
  });

  /* ---------- boot ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();
  document.getElementById("footLinks").innerHTML = S.links.filter(l => l.url).map(l => `<a href="${l.url}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("");
  if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1) || "/");
  document.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute("href");
    if (!href || !href.startsWith("/") || href.startsWith("//") || a.target) return;
    e.preventDefault();
    if (a.classList.contains("pill")) {
      if (href !== location.pathname) history.pushState(null, "", href);
      switchGenre(a.dataset.genre);
      return;
    }
    if (href !== location.pathname + location.search) history.pushState(null, "", href);
    go();
  });
  addEventListener("popstate", go);
  go();
  heroScroll();
  setTimeout(() => document.getElementById("curtain").classList.add("done"), reduce ? 0 : 1100);
})();
