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

})();
