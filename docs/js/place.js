// Keeps the reader's place: scroll position and open rows for the Back button, what is
// on screen in the address so a link can carry it, and headings that stay in view when
// the tracker sits inside a taller frame on another website.
(function () {
    // Websites that hold the tracker in a frame and may tell it what is in view
    const HOSTS = /^https:\/\/(www\.)?hiappleseed\.org$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
    const embedded = window.self !== window.top;
    let host = null;      // { origin, top, height, page }: the part of this page in view
    let routing = false;  // a page is being swapped, so its scroll position means nothing

    const query = () => new URLSearchParams(window._routeQueryString || '');
    const scrollTop = () => host ? host.top : window.scrollY;
    const viewHeight = () => host ? host.height : window.innerHeight;
    const scrollTo = (y) => {
        if (host) window.parent.postMessage({ type: 'scrollTo', top: y }, host.origin);
        else window.scrollTo(0, y);
    };

    const save = () => {
        if (!routing) history.replaceState({ ...history.state, y: scrollTop() }, '');
    };
    let timer = 0;
    const saveSoon = () => { clearTimeout(timer); timer = setTimeout(save, 150); };
    history.scrollRestoration = 'manual';
    window.addEventListener('scroll', saveSoon, { passive: true });

    window.Place = {
        query, save, scrollTo, scrollTop,
        // What the page shows. `params` go in the address, defaults left out; `view` is
        // kept for the Back button only.
        set(params, view) {
            const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
            const path = (window.location.hash.slice(1) || '/').split('?')[0];
            history.replaceState({ ...history.state, ...(view && { view }) }, '', `#${path}${p.size ? `?${p}` : ''}`);
        },
        view: () => history.state?.view || {},
        pause() { routing = true; clearTimeout(timer); },
        // `y` is where the reader was, or null on a page they have not been to
        arrived(y) {
            if (y != null) scrollTo(y);
            else if (scrollTop() > 0) scrollTo(0);
            // Scroll events from the swap arrive with the next frames
            requestAnimationFrame(() => requestAnimationFrame(() => { routing = false; }));
        },
        link() {
            const at = window.location.hash.slice(1) || '/';
            if (host?.page) return `${host.page}?view=${encodeURIComponent(at)}`;
            return window.location.href;
        },
        button: '<button type="button" class="copy-link" data-copy-link>Copy link</button>',
    };

    // --- Copy link ---
    const copy = async (text) => {
        // A frame on another site is often refused the first way
        try { await navigator.clipboard.writeText(text); return true; } catch { /* next way */ }
        const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
        box.style.cssText = 'position:fixed;top:0;opacity:0';
        document.body.append(box);
        box.select();
        const ok = document.execCommand('copy');
        box.remove();
        return ok;
    };
    document.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-copy-link]');
        if (!btn) return;
        const link = window.Place.link();
        const ok = await copy(link);
        btn.focus({ preventScroll: true });
        if (!ok) { window.prompt('Copy this link', link); return; }
        btn.textContent = 'Link copied';
        clearTimeout(btn._reset);
        btn._reset = setTimeout(() => { btn.textContent = 'Copy link'; }, 2000);
    });

    // "Open ↗" goes to the view on screen
    const openBtn = document.getElementById('open-fullpage-btn');
    for (const type of ['pointerdown', 'focus', 'click']) {
        openBtn?.addEventListener(type, () => { openBtn.href = window.location.href; });
    }

    if (!embedded) return;

    // --- Headings in a frame ---
    // The frame is as tall as the page and never scrolls, so `position: sticky` has
    // nothing to stick to. The website says which part is in view, and once scrolling
    // stops the headings are moved there. Moving them during the scroll would shake:
    // the message always arrives a frame late.
    let pinned = [];
    const unpin = () => {
        for (const el of pinned) { el.style.transform = ''; el.classList.remove('is-pinned'); }
        pinned = [];
    };
    const pin = () => {
        const wasPinned = new Set(pinned);
        unpin();
        const move = (el, top, end) => {
            const box = el.getBoundingClientRect();
            const by = Math.min(host.top + top - box.top, end - box.bottom);
            if (by <= 0) return;
            el.style.transform = `translateY(${by}px)`;
            el.classList.add('is-pinned');
            if (wasPinned.has(el)) el.style.animation = 'none'; else el.style.animation = '';
            pinned.push(el);
        };
        const cssTop = (el) => parseFloat(getComputedStyle(el).top) || 0;
        const bar = document.querySelector('.compare-page > .search-row');
        if (bar) move(bar, cssTop(bar), bar.parentElement.getBoundingClientRect().bottom);
        for (const table of document.querySelectorAll('#app .data-table')) {
            const box = table.getBoundingClientRect();
            if (!table.tHead || box.bottom < host.top || box.top > host.top) continue;
            for (const th of table.tHead.querySelectorAll('th')) {
                if (getComputedStyle(th).position !== 'sticky') continue;
                // In a pane of its own a head's `top` leaves out the toolbar
                const top = bar && table.closest('.is-wide') ? bar.offsetHeight : cssTop(th);
                move(th, top, box.bottom);
            }
        }
    };
    let idle = 0;
    window.addEventListener('message', (e) => {
        if (e.source !== window.parent || !HOSTS.test(e.origin) || e.data?.type !== 'hostView') return;
        const { top, height, page } = e.data;
        if (!Number.isFinite(top) || !Number.isFinite(height)) return;
        const moved = !host || host.top !== top || host.height !== height;
        host = { origin: e.origin, top, height, page: String(page || '').startsWith(`${e.origin}/`) ? page : '' };
        if (!moved) return;
        saveSoon();
        clearTimeout(idle);
        // Someone typing in the pinned search box should not see it blink
        if (pinned.some(el => el.contains(document.activeElement))) { pin(); return; }
        unpin();
        idle = setTimeout(pin, 120);
    });
    window.Place.repin = () => { if (host && !routing) pin(); };
    window.Place.host = () => host;
    window.parent.postMessage({ type: 'trackerReady' }, '*');
})();
