// Governor's FY2028–29 request (#/fy2028-29). Amounts: exec_biennium_fy2829.json,
// built and reconciled by scripts/parse_executive_biennium.py. Explanations (what
// each program does, what each request pays for, capital projects, positions):
// exec_biennium_details_fy2829.json, built by scripts/build_executive_details.py.
// Uses the shared helpers in app.js (fmtHtml, fmtPct, posChip, escapeHtml,
// officeName, textSwitch, toolSelect, CHART_COLORS, downloadCSV, historicalTrendsData).
(function () {
    const BRIEF = 'https://budget.hawaii.gov/wp-content/uploads/2026/12/FB-27-29-BIB-rev.-12.21.26-v.4.6.pdf';
    const brief = (p) => `<a href="${BRIEF}#page=${p}" target="_blank" rel="noopener">Budget in Brief, p. ${p}</a>`;
    const vol = (d, dept, p, label) => `<a href="${d.volumes[dept]}#page=${p}" target="_blank" rel="noopener">${label}</a>`;

    const act = (y, n) => `<a href="https://data.capitol.hawaii.gov/sessions/sessionlaws/Years/SLH${y}/SLH${y}_Act${n}.pdf" target="_blank" rel="noopener">Act ${n} of ${y}</a>`;

    // Page numbers are PDF pages, so the links open where the text says.
    const notes = (d) => [
        ['SNAP benefits', '$189M over two years', `The budget adds $81 million in FY2028 and $108 million in FY2029 for the state’s share of SNAP benefits. That assumes states begin paying in October 2027. The farm bill <a href="https://www.washingtonexaminer.com/news/white-house/4843438/trump-signs-farm-bill-delaying-snap-cuts/" target="_blank" rel="noopener">signed on December 23, 2026</a> moved the start to October 2029, which is in FY2030.`, vol(d, 'HMS', 107, 'Human Services volume, PDF p. 107')],
        ['Debt service', '+$310M in FY2029', `Debt service grows by $88.6 million in FY2028 and $309.9 million in FY2029. The total would be 12.6 percent of general fund revenue in FY2029, but the state’s own <a href="https://budget.hawaii.gov/wp-content/uploads/2026/12/37.-Appendix-7-Debt-Affordability-Study-FB27-29-PFP.4DaX.pdf" target="_blank" rel="noopener">debt study</a> projects 9.9 percent. The two may define revenue or debt service differently.`, brief(69)],
        ['Mass transit fund', '$1.03B to $1B', `The request raises the Mass Transit Special Fund’s spending limit in the budget by $573 million, to $1 billion a year. That is not new spending, because ${act(2026, 99)} separately allows $600 million from the fund in FY2027, on top of the $427 million in the budget act. Counting it, the operating budget would grow 3.6 percent in FY2028 instead of 6.7 percent.`, brief(69)],
        ['What FY2027 leaves out', '$1.5B', `The FY2027 figures here cover only the program amounts in the state budget act. They leave out $600 million from the Mass Transit Special Fund and, according to the state’s financial plan, another $913 million in general funds. We matched the full $913 million to laws passed in 2025 and 2026. It includes one-time costs such as $407.5 million for the Maui wildfire settlement (${act(2025, 301)}) and $100 million for disaster recovery (${act(2026, 99)}). It also includes about $253 million for pay raises and health premiums, which are now part of the FY2028 request, and $20 million for grants to nonprofits (${act(2026, 175)}), which are not.`, brief(28)],
        ['General fund balance', '$2.24B to $672M', `Spending is higher than revenue every year from FY2027 through FY2031 in the state’s financial plan. The balance falls from $2.24 billion at the end of FY2026 to $672 million at the end of FY2031.`, brief(28)],
        ['Hawaiian Home Lands', '$50M a year for lots', `The request includes $50 million a year in bonds for homestead lot development. For FY2027 alone, the department told lawmakers it needed about $531 million, including $186 million for lots (<a href="https://data.capitol.hawaii.gov/CommitteeFiles/HOUSE/FIN/FINfiles/2026_DHHL.pdf#page=14" target="_blank" rel="noopener">January 2026 testimony</a>).`, vol(d, 'HHL', 8, 'Hawaiian Home Lands volume, PDF p. 8')],
        ['Nonprofit contracts', 'About $25M a year', `Human Services requests about $24.7 million a year in added contract funding, including $7.5 million for rising liability insurance costs. That is our sum of requests across its programs; the largest is $13.3 million. We found no cost-of-living adjustment for nonprofit wages in the Governor’s message, the major requests or the Human Services and Health volumes.`, vol(d, 'HMS', 116, 'Human Services volume, PDF p. 116')],
        ['Public hospitals', '$223M to $262M', `General fund subsidies rise from $223 million in FY2027 to $244 million in FY2028 and $262 million in FY2029, then fall to about $170 million in FY2030. Maui Health System has no subsidy in FY2028 or FY2029.`, brief(169)],
        ['Homelessness', '$31M to $39M', `The statewide homelessness office would receive $39 million in FY2028 and $40 million in FY2029, mostly for kauhale. Its FY2027 budget line is only $0.6 million, but <a href="https://data.capitol.hawaii.gov/sessions/sessionlaws/Years/SLH2025/SLH2025_Act309.pdf" target="_blank" rel="noopener">Act 309 of 2025</a> separately provides $24.3 million for kauhale and $5.9 million for ʻOhana Zones that year. The office also has $18 million in bonds for kauhale in FY2027, and the request includes none.`, vol(d, 'HMS', 126, 'Human Services volume, PDF p. 126')],
    ];

    // A link that opens one program's row in the table below. The address is
    // real, so it can be shared: #/fy2028-29?program=HMS234 (&type=C = capital).
    const row = (id, label, type) => `<a class="xr-jump" href="#/fy2028-29?program=${id}${type ? `&type=${type}` : ''}">${label}</a>`;
    const summary = () => `
        <p class="xr-first">The Governor’s request would raise the state’s operating budget from $20.3 billion in FY27 to $21.7 billion in FY28 and $22.2 billion in FY29.</p>
        <p>The actual growth is smaller, since the FY27 total covers only the budget act and leaves out money approved in other laws. The largest increase on paper, $573 million for the ${row('BUF101', 'Mass Transit Special Fund')}, is less than the $600 million that a separate 2026 law already allows from that fund in FY27. Nearly 40 percent of the remaining FY28 growth pays for debt, retirement and health benefits. Debt service, which is split among programs for the ${row('BUF721', 'state')}, ${row('BUF725', 'public schools')} and ${row('BUF728', 'the University of Hawaiʻi')}, would cost $310 million more in FY29 than in FY27.</p>
        <p>Several programs that serve low-income residents would also grow. The ${row('HMS777', 'statewide homelessness office')} would receive $39 million in FY28, compared to about $31 million in FY27 when a separate 2025 law that funds kauhale and ʻOhana Zones is counted. General fund subsidies for ${row('HTH212', 'public hospitals')} would rise by about 9 percent in FY28. The Department of Hawaiian Home Lands would receive $50 million a year in bonds for ${row('HHL602', 'homestead lots', 'C')}. In comparison, the ${row('HMS305', 'child care subsidy')} budget would fall by $38 million, all of it federal spending authority that went almost entirely unused in FY26.</p>
        <p>For nonprofit providers, the request includes $13.3 million a year in contract funding for ${row('HMS903', 'self-sufficiency services')} and $12 million a year for ${row('HTH420', 'adult mental health')} services. We found no cost-of-living adjustment for provider wages in the documents we reviewed.</p>
        <p>The request also sets aside $189 million over two years for a new ${row('HMS234', 'state share of SNAP benefits')}. Since the farm bill signed in December delays that cost until October 2029, lawmakers could use the money for other needs. They will be deciding this while the state’s general fund balance is projected to fall from $2.24 billion at the end of FY26 to $672 million at the end of FY31.</p>`;

    let data = null;
    let info = null; // { departments: {code: text}, programs: {id: {does, page, pos, asks, projects}} }
    const ui = { section: 'O', fund: '', query: '', sort: 'size', open: new Set(), progs: new Set() };

    // Search ignores case, ʻokina and kahakō, so "waikiki" finds Waikīkī.
    const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036fʻ‘’']/g, '').toLowerCase();
    const query = () => fold(ui.query.trim());
    function mark(text) {
        const q = query();
        if (!q) return escapeHtml(text);
        let folded = '';
        const at = []; // folded index -> index in text
        text.split('').forEach((ch, i) => { for (const c of fold(ch)) { folded += c; at.push(i); } });
        let out = '', from = 0;
        for (let i = folded.indexOf(q); i >= 0; i = folded.indexOf(q, i + q.length)) {
            const end = at[i + q.length - 1] + 1;
            out += `${escapeHtml(text.slice(from, at[i]))}<mark>${escapeHtml(text.slice(at[i], end))}</mark>`;
            from = end;
        }
        return out + escapeHtml(text.slice(from));
    }

    const list = (id, section) => info.programs[id][section === 'O' ? 'asks' : 'projects'] || [];
    // [label, tag, page, {fund: [fy28, fy29]}] for the chosen budget and fund.
    // An empty amounts object means the state describes a request without a figure.
    const items = (id) => list(id, ui.section)
        .map(x => (ui.section === 'O' ? [x[0], x[1], 0, x[2]] : x))
        .map(([label, tag, page, amt]) => [label, tag, page, Object.entries(amt).filter(([f]) => !ui.fund || f === ui.fund), !Object.keys(amt).length])
        .filter(([, , , amt, unlisted]) => amt.length || unlisted);

    // [fy27, fy28, fy29] summed by program, then department, for the filters.
    function build() {
        const progs = new Map();
        for (const [id, section, fund, ...v] of data.rows) {
            if (section !== ui.section || (ui.fund && fund !== ui.fund)) continue;
            if (!progs.has(id)) progs.set(id, { id, ...data.programs[id], name: info.programs[id].name, v: [0, 0, 0], funds: [] });
            const p = progs.get(id);
            v.forEach((n, i) => { p.v[i] += n; });
            p.funds.push([data.funds[fund], v]);
        }
        const q = query(), find = findMatcher(ui.query);
        const depts = new Map();
        for (const p of progs.values()) {
            const name = data.departments[p.dept];
            const inItems = q && items(p.id).some(x => find.text(x[0]));
            if (q && !inItems && !find.row(p.dept, p.id, `${p.id} ${p.name} ${data.programs[p.id].name} ${name} ${info.programs[p.id].does}`)) continue;
            p.found = inItems;
            if (!depts.has(p.dept)) depts.set(p.dept, { code: p.dept, name, v: [0, 0, 0], programs: [] });
            const d = depts.get(p.dept);
            p.v.forEach((n, i) => { d.v[i] += n; });
            d.programs.push(p);
        }
        const change = (x) => x.v[1] - x.v[0];
        const by = {
            size: (a, b) => b.v[1] - a.v[1] || b.v[0] - a.v[0],
            up: (a, b) => change(b) - change(a),
            down: (a, b) => change(a) - change(b),
        }[ui.sort];
        const sorted = [...depts.values()].sort(by);
        sorted.forEach(d => d.programs.sort(by));
        return sorted;
    }

    const YEARS = ['FY27 enacted', 'FY28 request', 'FY29 request'];
    const money = (n) => (n ? fmtHtml(n) : '<span class="xr-none">—</span>');
    const signed = (n) => (n ? `${n > 0 ? '+' : ''}${fmtHtml(n)}` : '<span class="xr-none">—</span>');
    const cell = (n, i, under = '') => `<td class="amount-cell" data-label="${YEARS[i]}">${money(n)}${under}</td>`;
    function changeCell([a, b]) {
        const diff = b - a;
        const cls = diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : '';
        const tag = !a && b ? 'new' : a && !b ? 'ends' : a && diff / a < 10 ? fmtPct(diff / a * 100) : '';
        return `<td class="amount-cell xr-change ${cls}" data-label="Change to FY28">${diff ? `${diff > 0 ? '+' : ''}${fmtHtml(diff)}` : 'No change'}${diff ? `<small>${tag}</small>` : ''}</td>`;
    }

    const TAGS = { G: '<span class="xr-tag is-green">Green Fee</span>', M: '<span class="xr-tag">Moved, not new</span>' };
    const chip = (f) => `<span class="fund-chip" data-fund-cat="${escapeHtml(data.funds[f])}">${escapeHtml(data.funds[f])}</span>`;

    // One line per request or project, one amount row per fund, FY28 then FY29.
    const line = (label, amounts, cls = '') => `<li class="${cls}"><div class="xr-item-label">${label}</div><div class="xr-item-amounts">${amounts}</div></li>`;
    const pair = (fund, [a, b], show) => `<div>${fund}<span class="xr-y"><small>FY28</small> ${show(a)}</span><span class="xr-y"><small>FY29</small> ${show(b)}</span></div>`;

    function detailHTML(p) {
        const it = items(p.id);
        const x = info.programs[p.id];
        const operating = ui.section === 'O';
        const vs27 = [p.v[1] - p.v[0], p.v[2] - p.v[0]];
        const show = operating ? signed : money;
        const added = [0, 1].map(i => it.reduce((s, [, , , amt]) => s + amt.reduce((t, [, v]) => t + v[i], 0), 0));
        const rows = it.map(([label, tag, page, amt]) => line(
            `${mark(label)} ${TAGS[tag] || ''}${page ? ` <a href="${data.volumes[p.dept]}#page=${page}" target="_blank" rel="noopener">p. ${page}</a>` : ''}`,
            amt.map(([f, v]) => pair(chip(f), v, show)).join('') || '<div class="xr-none">The state lists no amount</div>'));
        let head;
        if (operating) {
            const base = vs27.map((n, i) => n - added[i]);
            const unlisted = it.some(r => r[4]);
            if (it.length) {
                head = 'What the request would add or change';
                if (base.some(Boolean)) rows.push(line(`Changes to the base budget${unlisted ? ', and the requests with no listed amount' : ''}<small>Pay raises, one-time FY27 money taken out and other adjustments</small>`, pair('', base, signed), 'is-base'));
                rows.push(line('Change from FY27', pair('', vs27, signed), 'is-sum'));
            } else {
                head = vs27.some(Boolean) ? 'No new requests. The change comes from the base budget.' : 'No new requests, and no change from FY27.';
            }
        } else if (it.length) {
            head = 'Projects in the request';
            if (rows.length > 1) rows.push(line('Total request', pair('', [p.v[1], p.v[2]], money), 'is-sum'));
        } else {
            head = 'No projects requested. The FY27 amount is for projects in the current budget.';
        }
        const other = operating ? list(p.id, 'C').length : list(p.id, 'O').length;
        const links = [
            x.page ? vol(data, p.dept, x.page, 'Read the state’s explanation') : '',
            other ? `<a class="xr-jump" href="#/fy2028-29?program=${p.id}${operating ? '&type=C' : ''}">${operating ? `See ${other} capital project${other > 1 ? 's' : ''}` : 'See the operating request'}</a>` : '',
        ].filter(Boolean);
        return `<tr class="xr-detail"><td colspan="5"><h4>${head}</h4>
            ${rows.length ? `<ul class="xr-items">${rows.join('')}</ul>` : ''}
            ${p.note && operating ? `<p>${escapeHtml(p.note)}</p>` : ''}
            ${links.length ? `<p class="xr-links">${links.join('')}</p>` : ''}</td></tr>`;
    }

    function programHTML(p) {
        const x = info.programs[p.id];
        const open = ui.progs.has(p.id);
        // Positions are listed by program, not by fund, so hide them when filtered.
        const pos = ui.section === 'O' && !ui.fund && x.pos;
        const staff = (perm, temp) => (pos ? posChip(perm + temp, temp) : '');
        return `<tr class="xr-prog${open ? ' is-open' : ''}" data-program="${p.id}" tabindex="-1">
                <td><button type="button" class="row-toggle" data-prog="${p.id}" aria-expanded="${open}"><span class="dept-arrow${open ? ' open' : ''}" aria-hidden="true">▶</span><span>${mark(p.name)}</span></button>
                    <span class="xr-does">${mark(x.does)}</span>
                    <span class="xr-prog-meta">${mark(p.id)} · ${p.funds.length > 1 ? 'FY28: ' : ''}${(p.funds.length > 1 ? p.funds.filter(([, v]) => v[1]) : p.funds).map(([n, v]) => `${escapeHtml(n)}${p.funds.length > 1 ? ` ${fmtHtml(v[1])}` : ''}`).join(', ') || 'none'}${p.page ? ` · <a href="${data.volumes[p.dept]}#page=${p.page}" target="_blank" rel="noopener">source</a>` : ''}</span></td>
                ${p.v.map((n, i) => cell(n, i, staff(...(x.pos || []).slice(2 * i, 2 * i + 2)))).join('')}${changeCell(p.v)}</tr>${open ? detailHTML(p) : ''}`;
    }

    // Matches in the half of the budget that is not showing, as a button.
    function otherHalf() {
        const here = ui.section;
        ui.section = here === 'O' ? 'C' : 'O';
        const other = ui.section;
        const n = build().reduce((s, d) => s + d.programs.length, 0);
        ui.section = here;
        return n ? `<button type="button" class="xr-other" data-section="${other}">See ${n} match${n > 1 ? 'es' : ''} in the ${other === 'O' ? 'operating' : 'capital'} budget</button>` : '';
    }

    // The nearest word that finds something, when the search finds nothing
    function meant() {
        if (!query()) return '';
        const typed = ui.query;
        const word = didYouMean(typed, (w) => { ui.query = w; return build().length > 0; });
        ui.query = typed;
        return meantButton(word);
    }

    function tableHTML() {
        const list = build();
        if (!list.length) return `<p class="xr-empty">No programs in the ${ui.section === 'O' ? 'operating' : 'capital'} budget match.${meant()} ${otherHalf() || (query() ? everyTab(ui.query.trim()) : 'Try a different search or fund.')}</p>`;
        const total = [0, 1, 2].map(i => list.reduce((s, d) => s + d.v[i], 0));
        const searching = !!query();
        const body = list.map(d => {
            const open = searching || ui.open.has(d.code);
            const head = `<tr class="xr-dept">
                <td><button type="button" class="row-toggle" data-dept="${d.code}" aria-expanded="${open}"><span class="dept-arrow${open ? ' open' : ''}" aria-hidden="true">▶</span><span>${officeName(d.name)}</span></button></td>
                ${d.v.map((n, i) => cell(n, i)).join('')}${changeCell(d.v)}</tr>`;
            const about = info.departments[d.code];
            return head + (open ? `<tr class="xr-about"><td colspan="5">${about}${d.code === 'SUB' ? '' : ` <a href="#/department/${d.code.toLowerCase()}?fy=27">See its FY27 budget</a>`}</td></tr>`
                + d.programs.map(p => programHTML(p)).join('') : '');
        }).join('');
        const note = searching ? aliasNote(findMatcher(ui.query), d => data.departments[d] || d, id => info.programs[id]?.name || '') : '';
        return `${searching ? `<p class="search-note">${note} ${everyTab(ui.query.trim())}</p>${otherHalf()}` : ''}<table class="data-table xr-table">
            <thead><tr><th>Department and program</th><th class="amount-cell">FY27 enacted</th><th class="amount-cell">FY28 request</th><th class="amount-cell">FY29 request</th><th class="amount-cell">Change, FY27 to FY28</th></tr></thead>
            <tbody>${body}<tr class="xr-total"><td>Total</td>${total.map((n, i) => cell(n, i)).join('')}${changeCell(total)}</tr></tbody></table>`;
    }

    const GUIDE = `<span class="reading-guide-pill" tabindex="0">
        How to read this
        <div class="reading-guide-panel">
            <p><strong>Base budget.</strong> The state starts with each program’s FY27 budget, adds negotiated pay raises and takes out one-time costs. New requests go on top of that.</p>
            <p><strong>Requests</strong> are our plain-language versions of the state’s descriptions. The amounts are the state’s.</p>
            <div class="rg-chips"><dl class="rg-chips-defs">
                <dt>${TAGS.G}</dt><dd>Environment and climate projects paid for by the 2026 increase in the hotel room tax</dd>
                <dt>${TAGS.M}</dt><dd>Money or positions moved from one program to another</dd>
                <dt>26 perm</dt><dd>Permanent positions</dd>
                <dt>6 temp</dt><dd>Temporary positions</dd>
            </dl></div>
            <div class="rg-chips"><dl class="rg-chips-defs rg-funds-defs">
                <dt><span class="fund-chip" data-fund-cat="General Funds">General</span></dt><dd>State tax money that can be used for any purpose</dd>
                <dt><span class="fund-chip" data-fund-cat="Special Funds">Special, revolving, trust</span></dt><dd>State money set aside for a purpose, such as fees</dd>
                <dt><span class="fund-chip" data-fund-cat="Federal Funds">Federal</span></dt><dd>Money from the federal government</dd>
                <dt><span class="fund-chip" data-fund-cat="General Obligation Bond Fund">Bonds</span></dt><dd>Money the state borrows</dd>
                <dt><span class="fund-chip" data-fund-cat="Interdepartmental Transfers">Transfers, other</span></dt><dd>Money from other agencies, counties or donors</dd>
            </dl></div>
        </div></span>`;

    // Operating budget by year. The enacted years are the budget acts, the same
    // totals as the By Department tab.
    const opTotal = (i) => data.rows.reduce((s, r) => s + (r[1] === 'O' ? r[i] : 0), 0);
    const years = () => [...historicalTrendsData.totals_by_fy.map(t => [t.fy, t.operating_nominal]), [2028, opTotal(4)], [2029, opTotal(5)]];
    const inBillions = (n) => `$${(n / 1e9).toFixed(1)}B`;
    const historyHTML = () => (typeof historicalTrendsData === 'undefined' || !historicalTrendsData ? '' : `
            <section>
            <h3>How it compares with past budgets</h3>
            <p class="xr-key"><span><i class="is-past"></i>Enacted budget</span><span><i class="is-ask"></i>Governor’s request</span></p>
            <div class="xr-chart"><canvas id="xr-history" role="img" aria-label="Operating budget by fiscal year, from ${inBillions(years()[0][1])} in FY2016 to a requested ${inBillions(opTotal(5))} in FY2029"></canvas></div>
            <p class="xr-fine">Operating budget, all funds, not adjusted for inflation. Each year counts only the budget act, so money approved in other laws is left out.</p>
            <details class="xr-years"><summary>Show the numbers</summary><ul>${years().map(([y, n]) => `<li>FY${y} <strong>${fmtHtml(n)}</strong></li>`).join('')}</ul></details>
            </section>`);

    let chart = null;
    function drawHistory() {
        const canvas = document.getElementById('xr-history');
        if (!canvas || typeof Chart === 'undefined') return;
        if (chart) chart.destroy();
        const v = years();
        chart = new Chart(canvas.getContext('2d'), {
            type: 'bar',
            plugins: typeof ChartDataLabels === 'undefined' ? [] : [ChartDataLabels],
            data: {
                labels: v.map(([y]) => `FY${String(y).slice(2)}`),
                datasets: [{
                    data: v.map(([, n]) => n),
                    backgroundColor: v.map(([y]) => (y > 2027 ? CHART_COLORS.main : '#CAD2C5')),
                    maxBarThickness: 40,
                }],
            },
            options: {
                maintainAspectRatio: false, responsive: true,
                layout: { padding: { top: 24, right: 12 } },
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: (c) => `$${(c.parsed.y / 1e9).toFixed(2)}B ${v[c.dataIndex][0] > 2027 ? 'requested' : 'enacted'}` } },
                    datalabels: {
                        display: (c) => c.dataIndex === 0 || c.dataIndex === v.length - 1,
                        anchor: 'end', align: (c) => (c.dataIndex ? 'top' : -60), offset: 0, formatter: inBillions,
                        color: CHART_COLORS.ink, font: { family: 'Manrope, Arial, sans-serif', size: 14, weight: 700 },
                    },
                },
                scales: {
                    y: { beginAtZero: true, border: { display: false }, ticks: { stepSize: 5e9, callback: (n) => (n ? `$${n / 1e9}B` : '$0') } },
                    x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } },
                },
            },
        });
    }

    // Also used by Search, in find.js
    window.loadExecRequest = async function () {
        if (!data) {
            const load = async (file) => {
                const r = await fetch(`./js/${file}`);
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                return r.json();
            };
            [data, info] = await Promise.all([load('exec_biennium_fy2829.json?v=6'), load('exec_biennium_details_fy2829.json?v=2')]);
        }
        return { data, info };
    };

    window.execRequestPage = async function () {
        await window.loadExecRequest();
        // The table as the link or the Back button describes it
        const p = Place.query(), was = Place.view();
        Object.assign(ui, {
            section: p.get('type') === 'C' ? 'C' : 'O', fund: p.get('fund') in data.funds ? p.get('fund') : '', query: p.get('q') || '',
            sort: ['up', 'down'].includes(p.get('sort')) ? p.get('sort') : 'size',
            open: new Set(p.get('open')?.split(',')), progs: new Set(was.progs),
        });
        const sum = (section, fund) => [3, 4, 5].map(i => data.rows.reduce((s, r) =>
            s + (r[1] === section && (!fund || r[2] === fund) ? r[i] : 0), 0));
        const card = (label, v) => `<div class="xr-card"><h3>${label}</h3><dl>${YEARS.map((y, i) =>
            `<div><dt>${y}</dt><dd>${fmtHtml(v[i])}</dd><dd class="xr-pct">${i ? fmtPct((v[i] / v[0] - 1) * 100) : ''}</dd></div>`).join('')}</dl></div>`;
        const funds = [...new Set(data.rows.map(r => r[2]))].sort((a, b) => data.funds[a].localeCompare(data.funds[b]));
        return `<section class="xr-page">
            <h2>The Governor’s FY2028–29 budget request</h2>
            <p class="xr-lead">These are proposals, not law. The Legislature takes up the request in the 2027 session and can change any of it.</p>
            <div class="xr-cards">${card('Operating budget, all funds', sum('O'))}${card('Operating budget, general funds', sum('O', 'A'))}${card('Capital projects', sum('C'))}</div>
            <p class="xr-fine">Percentages compare each year with the FY27 program amounts in the budget act, which leave out money approved separately.</p>
            <div class="xr-story">
                <section class="xr-summary"><h3>Summary</h3>${summary()}<p class="xr-fine">Links open the program in the table below. Sources are in the notes that follow and in each program’s row.</p></section>
                ${historyHTML()}
            </div>
            <h3 class="xr-h">What stands out</h3>
            <div class="xr-notes">${notes(data).map(([t, n, body, src]) => `<details class="xr-note"><summary><span>${t}</span><strong>${n}</strong></summary><p>${body}</p><p class="xr-src">${src}</p></details>`).join('')}</div>
            <div class="xr-h xr-h-row"><h3>Every department and program</h3>${GUIDE}</div>
            <p class="xr-hint">Open a department to see what its programs do, then open a program to see what the new money would pay for.</p>
            <div class="tool-row">
                ${textSwitch('xr-section', 'Budget type', [['O', 'Operating'], ['C', 'Capital']], ui.section)}
                <input id="xr-search" class="search-inline" type="search" placeholder="Search programs, requests and projects" aria-label="Search programs, requests and projects" value="${escapeHtml(ui.query)}">
                ${toolSelect('xr-fund', 'Fund', [['', 'All funds'], ...funds.map(f => [f, data.funds[f]])])}
                ${toolSelect('xr-sort', 'Sort', [['size', 'Largest request'], ['up', 'Largest increase'], ['down', 'Largest decrease']])}
                ${Place.button}
                <button type="button" class="action-link" id="xr-csv">Download CSV</button>
            </div>
            <div id="xr-table">${tableHTML()}</div>
            <p class="xr-fine">FY27 is the enacted budget (Act 175) and does not include money approved separately. Capital amounts swing from year to year because projects are funded once. Each program is counted under its own department, so FY27 totals can differ from the By Department tab, which lists some projects under the agency that builds them. The FY28 and FY29 figures match the state’s printed totals for every department.</p>
        </section>`;
    };

    window.initExecRequestPage = function () {
        const table = document.getElementById('xr-table');
        const keepPlace = () => Place.set({
            type: ui.section === 'C' && 'C', q: ui.query, fund: ui.fund, sort: ui.sort !== 'size' && ui.sort, open: [...ui.open].join(),
        }, { progs: [...ui.progs] });
        const draw = () => { table.innerHTML = tableHTML(); keepPlace(); };
        for (const [id, value] of [['xr-fund', ui.fund], ['xr-sort', ui.sort]]) {
            const menu = document.getElementById(id);
            menu.value = value;
            menu.dispatchEvent(new Event('change', { bubbles: true })); // the menu's own label follows
        }
        drawHistory();
        const pressSection = () => setTextSwitch('xr-section', ui.section);
        // A match inside a request or project opens that row, unless there are too many.
        const openFound = () => {
            const ids = build().flatMap(d => d.programs).filter(p => p.found).map(p => p.id);
            ui.progs = new Set(ids.length <= 25 ? ids : []);
        };
        // Clear the filters so the row is certain to be there, then go to it.
        const jump = (query) => {
            const q = new URLSearchParams(query);
            const id = q.get('program');
            if (!data.programs[id]) return;
            Object.assign(ui, { section: q.get('type') === 'C' ? 'C' : 'O', fund: '', query: '' });
            const fund = document.getElementById('xr-fund');
            fund.value = '';
            fund.dispatchEvent(new Event('change', { bubbles: true }));
            document.getElementById('xr-search').value = '';
            ui.open.add(data.programs[id].dept);
            ui.progs.add(id);
            pressSection();
            draw();
            const target = table.querySelector(`[data-program="${id}"]`);
            if (!target) return;
            target.classList.add('is-target');
            target.focus({ preventScroll: true });
            target.scrollIntoView({ block: 'start' });
        };
        document.querySelector('.xr-page').addEventListener('click', (e) => {
            const link = e.target.closest('.xr-jump');
            if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            e.stopPropagation(); // the router would re-render the whole page
            const href = link.getAttribute('href');
            Place.save();
            window.history.pushState({}, '', href);
            jump(href.split('?')[1]);
        });
        table.addEventListener('click', (e) => {
            const meant = e.target.closest('[data-meant]');
            if (meant) {
                const box = document.getElementById('xr-search');
                box.value = ui.query = meant.dataset.meant;
                openFound();
                draw();
                box.focus();
                return;
            }
            const other = e.target.closest('.xr-other');
            if (other) { ui.section = other.dataset.section; pressSection(); openFound(); draw(); return; }
            const { dept, prog } = e.target.closest('.row-toggle')?.dataset || {};
            if (!prog && (!dept || query())) return;
            const [open, id] = prog ? [ui.progs, prog] : [ui.open, dept];
            open.has(id) ? open.delete(id) : open.add(id);
            draw();
            table.querySelector(prog ? `[data-prog="${id}"]` : `[data-dept="${id}"]`).focus({ preventScroll: true });
        });
        initTextSwitch('xr-section', (section) => {
            ui.section = section;
            if (query()) openFound();
            draw();
        });
        document.getElementById('xr-search').addEventListener('input', (e) => { ui.query = e.target.value; openFound(); draw(); });
        document.getElementById('xr-fund').addEventListener('change', (e) => { ui.fund = e.target.value; draw(); });
        document.getElementById('xr-sort').addEventListener('change', (e) => { ui.sort = e.target.value; draw(); });
        document.getElementById('xr-csv').addEventListener('click', () => downloadCSV(build().flatMap(d => d.programs.map(p => ({
            department: d.name, program_id: p.id, program: p.name, what_it_does: info.programs[p.id].does,
            budget: ui.section === 'O' ? 'Operating' : 'Capital', funds: p.funds.map(f => f[0]).join('; '),
            fy2027_enacted: p.v[0], fy2028_request: p.v[1], fy2029_request: p.v[2],
            ...(ui.section === 'O' && !ui.fund ? Object.fromEntries(['fy2027_permanent', 'fy2027_temporary', 'fy2028_permanent', 'fy2028_temporary', 'fy2029_permanent', 'fy2029_temporary'].map((k, i) => [k, info.programs[p.id].pos?.[i] ?? 0])) : {}),
            [ui.section === 'O' ? 'requests' : 'projects']: items(p.id).map(([label, , , amt]) => `${label} (${amt.length
                ? amt.map(([f, v]) => `${data.funds[f]}: FY28 ${v[0]}, FY29 ${v[1]}`).join('; ') : 'no amount listed'})`).join(' | '),
        }))), 'governor-request-fy2028-29.csv'));
        // After the router has finished its own work on the page.
        const asked = window._routeQueryString;
        if (Place.query().has('program') && history.state?.y == null) setTimeout(() => jump(asked), 0);
        // From a department's page: that department, open
        else if (data.departments[Place.query().get('dept')] && history.state?.y == null) setTimeout(() => {
            const dept = Place.query().get('dept');
            ui.open.add(dept);
            draw();
            const button = table.querySelector(`[data-dept="${dept}"]`);
            button.focus({ preventScroll: true });
            button.closest('tr').scrollIntoView({ block: 'start' });
        }, 0);
        // A linked search opens what it found, as typing it does
        else if (ui.query && !ui.progs.size) { openFound(); draw(); }
    };
})();
