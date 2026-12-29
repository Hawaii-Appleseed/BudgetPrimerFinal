// Search: the names people use for departments and programs, suggestions for
// misspellings, and the page that searches every tab at once.
(function () {
    const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f\u02bb‘’'`]/g, '').toLowerCase();
    const plain = (s) => fold(s).replace(/[^a-z0-9]+/g, '');

    // Names in everyday use that the budget does not print. `d` lists departments and
    // `p` programs. Checked against the program descriptions in the FY2028–29 budget.
    const NAMES = [
        { names: ['DOE', 'HIDOE'], d: ['EDN'] },
        { names: ['DOH'], d: ['HTH'] },
        { names: ['DHS'], d: ['HMS'] },
        { names: ['DLNR'], d: ['LNR'] },
        { names: ['DOT', 'HDOT'], d: ['TRN'] },
        { names: ['DCR', 'prisons', 'jails', 'public safety'], d: ['PSD'] },
        { names: ['UH'], d: ['UOH'] },
        { names: ['DBEDT'], d: ['BED'] },
        { names: ['DAGS'], d: ['AGS'] },
        { names: ['DHHL'], d: ['HHL'] },
        { names: ['DLIR'], d: ['LBR'] },
        { names: ['DCCA'], d: ['CCA'] },
        { names: ['DHRD'], d: ['HRD'] },
        { names: ['DOTAX'], d: ['TAX'] },
        { names: ['DOD', 'HIDOD'], d: ['DEF'] },
        { names: ['DLE'], d: ['LAW'] },
        { names: ['HDOA', 'DOA', 'DAB'], d: ['AGR'] },
        { names: ['B&F'], d: ['BUF'] },
        { names: ['Medicaid', 'Med-QUEST'], p: ['HMS401', 'HMS902'] },
        { names: ['SNAP', 'food stamps', 'EBT'], p: ['HMS236', 'HMS903'] },
        { names: ['TANF', 'welfare'], p: ['HMS211'] },
        { names: ['LIHEAP', 'utility bills'], p: ['HMS206'] },
        { names: ['school lunch', 'school meals', 'school food', 'school bus'], p: ['EDN400'] },
        { names: ['preschool', 'pre-K'], p: ['EDN700'] },
        { names: ['special ed', 'SPED'], p: ['EDN150'] },
        { names: ['foster care', 'foster children'], p: ['HMS301', 'HMS303'] },
        { names: ['CPS', 'child welfare'], p: ['HMS301'] },
        { names: ['State Hospital'], p: ['HTH430'] },
        { names: ['HHSC'], p: ['HTH210', 'HTH212', 'HTH215'] },
        { names: ['HPHA'], p: ['HMS220', 'HMS222', 'HMS229'] },
        { names: ['HHFDC'], p: ['BED160'] },
        { names: ['HTA'], p: ['BED113', 'BED114', 'BED115', 'BED116', 'BED117', 'BED118'] },
        { names: ['HIEMA', 'HI-EMA', 'civil defense'], p: ['DEF118'] },
        { names: ['EUTF'], p: ['BUF143', 'BUF761', 'BUF765', 'BUF768'] },
        { names: ['ERS', 'pensions'], p: ['BUF141', 'BUF741', 'BUF745', 'BUF748'] },
        { names: ['OCCC'], p: ['PSD407'] },
        { names: ['PUC'], p: ['CCA901'] },
        { names: ['DOCARE'], p: ['LNR405'] },
        { names: ['kupuna', 'seniors', 'elderly'], p: ['HTH904', 'HMS202', 'HMS601'] },
        { names: ['minimum wage'], p: ['LBR152'] },
        { names: ['immunization', 'vaccines'], p: ['HTH131'] },
        { names: ['hiking trails'], p: ['LNR804'] },
        { names: ['boat harbors'], p: ['LNR801'] },
    ].map(n => ({ d: [], p: [], ...n, keys: n.names.map(plain) }));

    // "DOE", "UH": found as words of their own, not inside other words
    const ACRONYMS = new Set(NAMES.flatMap(n => n.keys).filter(k => k.length <= 4));
    window.isAcronym = (query) => ACRONYMS.has(plain(query));

    // Reads a query once and says which rows it finds.
    //   text(s)       the words are in `s`
    //   named(d, p)   it is another name for this department or program
    //   row(d, p, …s) either
    window.findMatcher = function (raw) {
        const q = fold(raw).trim(), key = plain(raw);
        const exact = NAMES.filter(n => n.keys.includes(key));
        const alias = !key ? [] : exact.length ? exact
            : key.length < 4 ? [] : NAMES.filter(n => n.keys.some(k => k.startsWith(key)));
        // "DOE" is a word of its own, not part of "does"; "UH" is not in "Nuʻuhiwa"
        const whole = isAcronym(raw)
            ? new RegExp(`(^|[^a-z0-9])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`) : null;
        const text = (s) => !q || (whole ? whole.test(fold(s)) : fold(s).includes(q));
        const named = (dept, program) => alias.some(n => n.d.includes(dept) || n.p.includes(program));
        return { q, text, named, alias, raw: raw.trim(), row: (dept, program, ...s) => named(dept, program) || s.some(text) };
    };

    const listed = (items) => items.length < 3 ? items.join(' and ')
        : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

    // "“DOE” is the Department of Education here", or '' when the words speak for themselves
    window.aliasNote = function (m, deptName, programName) {
        const depts = [...new Set(m.alias.flatMap(n => n.d))], progs = [...new Set(m.alias.flatMap(n => n.p))];
        if (!depts.length && !progs.length) return '';
        const names = [
            ...depts.map(d => { const n = deptName(d); return /^(Department|Office)/.test(n) ? `the ${n}` : n; }),
            ...progs.map(p => [programName(p), p]).filter(([n]) => n).map(([n, p]) => `${n} (${p})`),
        ];
        const shown = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} more programs`] : names;
        return names.length ? `Results for “${escapeHtml(m.raw)}” include ${escapeHtml(listed(shown))}.` : '';
    };

    // --- Did you mean ---
    // Edits needed to turn one word into the other; a swap of neighbors counts as one
    const distance = (a, b) => {
        const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
        for (let j = 1; j <= b.length; j++) d[0][j] = j;
        for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
        return d[a.length][b.length];
    };
    let words = null; // folded word -> the word as printed
    const vocabulary = () => {
        if (words) return words;
        words = new Map();
        const add = (s) => { for (const w of String(s ?? '').match(/[\p{L}ʻ‘’']{4,}/gu) || []) if (!words.has(fold(w))) words.set(fold(w), w.toLowerCase()); };
        for (const r of draftComparisonData?.comparisons || []) { add(r.program_name); add(r.department_name); }
        for (const n of NAMES) n.names.forEach(add);
        return words;
    };
    // A corrected query that `finds` something, or ''
    window.didYouMean = function (raw, finds) {
        const vocab = vocabulary();
        const fixed = fold(raw).trim().split(/\s+/).map(w => {
            if (w.length < 4 || vocab.has(w)) return w;
            let best = null, least = w.length < 6 ? 2 : 3;
            for (const [key, word] of vocab) {
                if (Math.abs(key.length - w.length) >= least) continue;
                const n = distance(w, key);
                if (n < least) { least = n; best = word; }
            }
            return best || w;
        }).join(' ');
        return fold(fixed) !== fold(raw).trim() && finds(fixed) ? fixed : '';
    };
    window.meantButton = (word) => word ? ` Did you mean <button type="button" class="meant" data-meant="${escapeHtml(word)}">${escapeHtml(word)}</button>?` : '';
    window.everyTab = (raw) => `<a href="#/find?q=${encodeURIComponent(raw)}">Search every tab for “${escapeHtml(raw)}”</a>`;

    // --- The page that searches every tab ---
    let requests = null;
    const LIMIT = 40;

    // One row for each program, with its enacted and requested amounts
    const programs = () => {
        const all = new Map();
        const at = (id, name, dept) => {
            if (!all.has(id)) all.set(id, { id, name, dept, fy26: null, fy27: null, fy28: null, hb: false, ask: false });
            return all.get(id);
        };
        for (const [data, key] of [[draftComparisonData, 'fy26'], [draftComparisonDataFY27, 'fy27']]) {
            for (const r of data?.comparisons || []) {
                const p = at(r.program_id, r.program_name, r.program_id.slice(0, 3));
                p[key] = (p[key] || 0) + (r.amount_cd1 || 0);
                p.hb = true;
                (p.spenders ||= new Set()).add(r.department_code);
            }
        }
        for (const [id, , , , fy28] of requests.data.rows) {
            const p = at(id, requests.data.programs[id].name, requests.data.programs[id].dept);
            p.fy28 = (p.fy28 || 0) + fy28;
            p.ask = true;
        }
        return [...all.values()];
    };
    const deptNames = () => new Map([
        ...Object.entries(requests.data.departments),
        ...(draftComparisonData?.comparisons || []).map(r => [r.department_code, r.department_name]),
    ].map(([code, name]) => [code, placeName(name)]));

    window.findPage = async function () {
        requests = requests || await window.loadExecRequest();
        return `<section class="find-page">
            <h2>Search every tab</h2>
            <div class="tool-row">
                <input type="search" id="find-input" class="search-inline" placeholder="Try housing, DOE or school lunch" aria-label="Search every tab" value="${escapeHtml(Place.query().get('q') || '')}">
                ${Place.button}
            </div>
            <div id="find-results" aria-live="polite"></div>
        </section>`;
    };

    window.initFindPage = function () {
        const input = document.getElementById('find-input'), out = document.getElementById('find-results');
        const all = programs(), names = deptNames();
        const pages = new Map(departmentsData.map(d => [d.code, d.id]));
        const does = (id) => requests.info.programs[id]?.does || '';
        const nameOf = (id) => { const p = all.find(x => x.id === id); return p ? displayName(p.name) : ''; };

        const search = (raw) => {
            const m = findMatcher(raw);
            return { m, found: all.filter(p => m.row(p.dept, p.id, p.id, p.name, names.get(p.dept), does(p.id))) };
        };
        const draw = () => {
            const raw = input.value.trim();
            Place.set({ q: raw });
            if (!raw) {
                out.innerHTML = '<p class="find-hint">Finds programs in the 2026 budget bill, the enacted budget and the Governor’s FY2028–29 request.</p>';
                return;
            }
            const { m, found } = search(raw), q = m.q;
            const projects = [projectsDataFY26, projectsDataFY27].map(d => Object.values(d?.projects_by_program || {}).flat()
                .filter(p => m.text(p.project_name)));
            const asked = Object.values(requests.info.programs).flatMap(p => [...(p.asks || []), ...(p.projects || [])]).filter(x => m.text(x[0]));
            const nProjects = new Set(projects.flat().map(p => `${p.program_id}|${p.project_id}|${p.project_name}`)).size;
            const s = (n) => n === 1 ? '' : 's';
            const enc = encodeURIComponent(raw);
            const more = [
                nProjects && `<a href="#/?q=${enc}">${nProjects} capital project${s(nProjects)} in HB1800</a>`,
                asked.length && `<a href="#/fy2028-29?q=${enc}">${asked.length} item${s(asked.length)} in the Governor’s request</a>`,
            ].filter(Boolean);
            const named = more.length ? `<p class="find-more">Also named in ${more.join(' and ')}.</p>` : '';

            if (!found.length) {
                out.innerHTML = `<p class="find-count">No programs match “${escapeHtml(raw)}”.${meantButton(didYouMean(raw, w => search(w).found.length))}</p>${named}`;
                return;
            }
            // Names first, then programs found only by their description; largest first
            const inName = (p) => m.row(p.dept, p.id, p.id, p.name, names.get(p.dept));
            found.sort((a, b) => inName(b) - inName(a) || (b.fy27 || b.fy28 || 0) - (a.fy27 || a.fy28 || 0));
            const amount = (v) => v ? fmtAmount(v) : '—';
            const row = (p) => {
                // The department that spends it, which the bill can print as another one
                const spender = !p.spenders || p.spenders.has(p.dept) ? p.dept : [...p.spenders][0];
                const links = [
                    p.hb && `<a href="#/?q=${p.id}">HB1800</a>`,
                    p.ask && `<a href="#/fy2028-29?program=${p.id}${requests.data.rows.some(r => r[0] === p.id && r[1] === 'O') ? '' : '&type=C'}">Governor’s request</a>`,
                    p.hb && pages.has(spender) && `<a href="#/department/${pages.get(spender)}?fy=27&program=${p.id}">By Department</a>`,
                ].filter(Boolean);
                return `<tr>
                    <td><div class="row-name">${highlight(displayName(p.name), q)}</div>
                        <div class="row-meta"><span>${highlight(p.id, q)}</span><span>${highlight(names.get(p.dept) || p.dept, q)}</span></div>
                        ${does(p.id) ? `<div class="find-does">${highlight(does(p.id), q)}</div>` : ''}
                        <div class="find-links">${links.join('')}</div></td>
                    <td class="amount-cell" data-label="FY26 enacted">${amount(p.fy26)}</td>
                    <td class="amount-cell" data-label="FY27 enacted">${amount(p.fy27)}</td>
                    <td class="amount-cell" data-label="FY28 request">${amount(p.fy28)}</td></tr>`;
            };
            const showAll = out.dataset.all === raw;
            const shown = showAll ? found : found.slice(0, LIMIT);
            const note = aliasNote(m, d => names.get(d) || d, nameOf);
            out.innerHTML = `<p class="find-count"><strong>${found.length}</strong> program${s(found.length)}${note ? `. ${note}` : ''}</p>${named}
                <table class="data-table find-table"><thead><tr><th>Program</th><th class="amount-cell">FY26 enacted</th><th class="amount-cell">FY27 enacted</th><th class="amount-cell">FY28 request</th></tr></thead>
                <tbody>${shown.map(row).join('')}</tbody></table>
                ${shown.length < found.length ? `<button type="button" class="action-link" id="find-all">Show all ${found.length}</button>` : ''}
                <p class="page-note">Operating and capital together, all funds. A dash means the program is not in that budget. <a href="#/search">Filter the enacted budget by fund or section</a></p>`;
        };
        input.addEventListener('input', () => { delete out.dataset.all; draw(); });
        out.addEventListener('click', (e) => {
            if (e.target.closest('#find-all')) { out.dataset.all = input.value.trim(); draw(); }
            const meant = e.target.closest('[data-meant]');
            if (meant) { input.value = meant.dataset.meant; draw(); input.focus(); }
        });
        draw();
        if (!input.value) input.focus({ preventScroll: true });
    };
})();
