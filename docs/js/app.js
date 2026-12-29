// ---------------------------------------------------------------------------
// Global data
// ---------------------------------------------------------------------------
let departmentsData = [];
let summaryStats = null;
let programsData = [];
let fyComparisonData = [];
let draftComparisonData = null;       // FY2026 CD1 comparison (HD1→CD1)
let draftComparisonDataFY27 = null;   // FY2027 CD1 comparison (HD1→CD1)
let draftComparisonDataSD1 = null;    // FY2026 SD1 comparison (HD1→SD1)
let draftComparisonDataSD1FY27 = null;// FY2027 SD1 comparison (HD1→SD1)
let projectsDataFY26 = null;          // Section 14 CIP projects FY26 (CD1)
let projectsDataFY27 = null;          // Section 14 CIP projects FY27 (CD1)
let projectsDataSD1FY26 = null;       // Section 14 CIP projects FY26 (SD1)
let projectsDataSD1FY27 = null;       // Section 14 CIP projects FY27 (SD1)
let governorProjectsData = null;      // Governor's supplemental capital projects (S78)
let historicalTrendsData = null;    // 10-year history of biennial budget acts
let obligatedData = null;           // general-fund obligated (fixed) costs FY2018-27

// ---------------------------------------------------------------------------
// Data loading
// ---------------------------------------------------------------------------

window.loadDepartments = async function () {
    try {
        const response = await fetch('./js/departments.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        departmentsData = data.filter(d => !d.name.includes('County') && !d.name.includes('Judiciary'));
        console.log(`Loaded ${departmentsData.length} departments`);
        return departmentsData;
    } catch (e) {
        console.error('Error loading departments:', e);
        document.getElementById('app').innerHTML = `<div class="error-message"><h2>Error Loading Data</h2><p>${e.message}</p></div>`;
        return [];
    }
};

window.loadSummaryStats = async function () {
    try {
        const response = await fetch('./js/summary_stats.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        summaryStats = await response.json();
        return summaryStats;
    } catch (e) {
        console.error('Error loading summary stats:', e);
        return null;
    }
};

window.loadPrograms = async function () {
    try {
        const response = await fetch('./js/programs.json');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        programsData = await response.json();
        return programsData;
    } catch (e) {
        console.error('Error loading programs:', e);
        return [];
    }
};

window.loadFYComparison = async function () {
    try {
        const response = await fetch('./js/fy_comparison.json?v=' + Date.now());
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        fyComparisonData = await response.json();
        return fyComparisonData;
    } catch (e) {
        console.error('Error loading FY comparison:', e);
        return [];
    }
};

let governorRequestData = [];
window.loadGovernorRequest = async function () {
    try {
        const response = await fetch('./js/governor_request.json?v=' + Date.now());
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        governorRequestData = await response.json();
        return governorRequestData;
    } catch (e) {
        console.error('Error loading Governor request:', e);
        return [];
    }
};

window.loadHistoricalTrends = async function () {
    try {
        const response = await fetch('./js/historical_trends.json?v=' + Date.now());
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        historicalTrendsData = await response.json();
        console.log(`Loaded historical trends: ${historicalTrendsData.totals_by_fy.length} FYs, ` +
                    `${historicalTrendsData.by_department.length} depts`);
        return historicalTrendsData;
    } catch (e) {
        console.error('Error loading historical trends:', e);
        return null;
    }
};

// Current-biennium "By Department" detail datasets, keyed by fiscal year.
// FY2026–27 show the enacted supplemental budget (Act 175, SLH 2026 = HB1800
// CD1) with full program detail. Earlier years (FY2016–2025) are totals-only
// from historical_trends.json.
let byDeptDatasets = {};   // { '2026': [...departments], '2027': [...] }
window.loadByDeptDatasets = async function () {
    const files = {
        '2026': 'departments_act175_fy2026.json',
        '2027': 'departments_act175_fy2027.json',
    };
    await Promise.all(Object.entries(files).map(async ([key, fname]) => {
        try {
            const r = await fetch('./js/' + fname + '?v=' + Date.now());
            if (r.ok) byDeptDatasets[key] = await r.json();
            else console.error(`By-dept dataset ${fname}: HTTP ${r.status}`);
        } catch (e) { console.error(`Error loading ${fname}:`, e); }
    }));
    return byDeptDatasets;
};

// General-fund obligated ("fixed") costs FY2018-27, sourced from each biennium's
// Budget in Brief (p.18). Mirrors report2027/manual/obligated_costs.json.
window.loadObligatedCosts = async function () {
    try {
        const r = await fetch('./js/obligated_costs.json?v=' + Date.now());
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        obligatedData = await r.json();
        return obligatedData;
    } catch (e) {
        console.error('Error loading obligated costs:', e);
        return null;
    }
};

// FY2025 actual spending (budgetary basis) by department — ACFR source.
let actualsData = null;
window.loadActuals = async function () {
    try {
        const response = await fetch('./js/actuals_fy2025.json?v=' + Date.now());
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        actualsData = await response.json();
        return actualsData;
    } catch (e) {
        console.error('Error loading actuals:', e);
        return null;
    }
};

window.actualsPage = async function () {
    if (!actualsData || !actualsData.departments) {
        return `
            <section class="actuals-page">
                <h2>Actual Spending</h2>
                <div class="empty-state">
                    <p>No actuals data available yet.</p>
                    <p>To generate it, run:</p>
                    <pre>python scripts/extract_actuals.py</pre>
                </div>
            </section>`;
    }
    const m = actualsData.metadata;
    const spent = m.total_final_budget ? m.total_actual / m.total_final_budget * 100 : 0;
    return `
        <section class="actuals-page">
            <div class="spent-bars">
                ${figure('Final Budget', fmtAmount(m.total_final_budget), 'FY2025')}
                ${shareBar([['budgeted', 1]], 1)}
                ${figure('Actually Spent', fmtAmount(m.total_actual), `${spent.toFixed(0)}% of budget`)}
                ${shareBar([['spent', m.total_actual], ['unspent', m.total_variance]], m.total_final_budget)}
                ${figure('Left Unspent', fmtAmount(m.total_variance), 'under budget')}
            </div>
            <p class="page-note">FY2025 spending on a <strong>budgetary basis</strong>, combining the
                General Fund and four special revenue funds — i.e. <strong>appropriated funds</strong> under
                legislative budgetary control (excludes federal aid and most special funds). A completed year,
                separate from the FY2026–27 bills. Source:
                <a href="https://ags.hawaii.gov/wp-content/uploads/2026/02/acfr2025.pdf" target="_blank" rel="noopener">${escapeHtml(m.source)}</a>.</p>
            <div id="actuals-table"></div>
        </section>`;
};

window.initActualsPage = function () {
    const table = document.getElementById('actuals-table');
    if (!table) return;
    const m = actualsData.metadata, asked = Place.query();
    const sort = ['name', 'final', 'actual', 'total'].includes(asked.get('sort'))
        ? { col: asked.get('sort'), dir: asked.get('dir') === 'asc' ? 'asc' : 'desc' } : { col: 'actual', dir: 'desc' };
    const fy = m.fiscal_year % 100, pages = new Map(departmentsData.map(d => [d.code, d.id]));
    // What was left over, or overspent, against the final budget
    const row = (name, code, final, actual, variance, pct) => ({
        name, code, final, actual, total: variance, amount: fmtAmount(Math.abs(variance)),
        note: variance ? `<span class="change-pct ${variance > 0 ? 'positive' : 'negative'}">${variance > 0 ? 'under' : 'over'}${
            pct == null ? '' : ` ${Math.abs(pct).toFixed(0)}%`}</span>` : '',
    });
    const rows = actualsData.departments.map(d =>
        row(escapeHtml(placeName(d.department_name)), d.department_code, d.final_budget, d.actual, d.variance || 0, d.pct_variance));
    const foot = row(`Total <span class="totals-meta">${rows.length} departments</span>`, '', m.total_final_budget, m.total_actual, m.total_variance || 0);
    const draw = () => {
        // The Judiciary, the Legislature's offices and a few others have no page to open
        table.innerHTML = moneyTable(sortRows(rows, sort).map(r => pages.has(r.code)
            ? { ...r, name: `<a href="#/department/${pages.get(r.code)}?fy=${fy}">${r.name}</a>` } : r), {
            first: 'Department', cols: [moneyCol('final', 'Final Budget'), moneyCol('actual', 'Actually Spent')], last: 'Variance', sort, foot,
        });
    };
    onSortHead(table, sort, () => {
        draw();
        Place.set(sort.col === 'actual' && sort.dir === 'desc' ? {} : { sort: sort.col, dir: sort.dir });
    });
    draw();
};

// ---------------------------------------------------------------------------
// School Food Service — revenues vs expenditures (HIDOE, cash basis).
// Linked only from the DOE department page. Source: school_food_service.json.
// ---------------------------------------------------------------------------
let schoolFoodServiceData = null;
window.loadSchoolFoodService = async function () {
    try {
        const response = await fetch('./js/school_food_service.json?v=' + Date.now());
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        schoolFoodServiceData = await response.json();
        return schoolFoodServiceData;
    } catch (e) {
        console.error('Error loading school food service data:', e);
        return null;
    }
};

window.schoolFoodServicePage = async function () {
    const back = '<a href="#/department/edn" class="back-button">← Back to Department of Education</a>';
    if (!schoolFoodServiceData || !schoolFoodServiceData.rows) {
        return `
            <section class="food-page">
                <div class="page-top">${back}</div>
                <h2>School Food Service</h2>
                <div class="empty-state">
                    <p>No School Food Service data available yet.</p>
                    <pre>python scripts/extract_school_food_service.py</pre>
                </div>
            </section>`;
    }
    const m = schoolFoodServiceData.metadata;
    return `
        <section class="food-page">
            <div class="page-top">
                ${back}
                ${textSwitch('sfs-fund', 'Fund', [['All', 'All Funds'], ['General', 'General'], ['Federal', 'Federal'], ['Special', 'Special']])}
            </div>
            <h2>School Food Service — Revenues vs. Expenditures</h2>
            <p class="dept-desc">Hawaiʻi Department of Education school meal programs.</p>
            <p class="page-note">Data Source: <a href="https://hawaiipublicschools.org/data-reports/fiscal/" target="_blank" rel="noopener">HIDOE School Food Services</a>
                · ${escapeHtml(m.fy_range)} · Cash basis · As of June 30, 2025</p>
            <div class="summary-cards-grid" id="sfs-cards"></div>
            <div class="chart-box"><canvas id="sfs-chart" role="img" aria-label="Revenues and expenditures by fiscal year; the table below has the amounts"></canvas></div>
            <div id="sfs-results"></div>
        </section>`;
};

window.initSchoolFoodServicePage = function () {
    if (!schoolFoodServiceData || !schoolFoodServiceData.rows) return;
    const { metadata: m, years, rows, cash_rollforward: cash = {} } = schoolFoodServiceData;
    let chart = null;

    const minus = (n) => n < 0 ? `<span class="negative">${fmtAmount(n)}</span>` : fmtAmount(n);
    // Payroll and other costs under a total, where the year has the split
    const split = (c) => c.payroll == null && c.other == null ? ''
        : `Payroll ${fmtAmount(c.payroll || 0)} · Other ${fmtAmount(c.other || 0)}`;
    const splitCol = (key, label) => ({
        label, cls: 'amount-cell part-cell',
        show: (r) => fmtAmount(r[key].total || 0) + (split(r[key]) && `<span class="change-pct">${split(r[key])}</span>`),
        line: (r) => `${label} ${fmtAmount(r[key].total || 0)}${split(r[key]) && ` (${split(r[key])})`}`,
    });

    const draw = (fund) => {
        const series = years.map(y => rows.find(r => r.fy === y && r.fund === fund));

        const now = series[years.indexOf(2025)], net = now.net.total || 0;
        document.getElementById('sfs-cards').innerHTML = figure('Revenues', fmtAmount(now.revenue.total || 0), `FY2025 · ${fund}`)
            + figure('Expenditures', fmtAmount(now.expenditure.total || 0), `FY2025 · ${fund}`)
            + figure(net >= 0 ? 'Net surplus' : 'Net deficit', minus(net), 'FY2025');

        const canvas = document.getElementById('sfs-chart');
        chart?.destroy();
        if (typeof Chart !== 'undefined') chart = new Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: { labels: years.map(y => `FY${y}`), datasets: [
                { label: 'Revenues', data: series.map(r => r.revenue.total || 0), backgroundColor: CHART_COLORS.main },
                { label: 'Expenditures', data: series.map(r => r.expenditure.total || 0), backgroundColor: CHART_COLORS.ink },
            ].map(d => ({ ...d, maxBarThickness: 64, categoryPercentage: 0.66, barPercentage: 0.96 })) },
            options: {
                maintainAspectRatio: false, responsive: true,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtAmount(ctx.parsed.y)}` } },
                    datalabels: { display: false },
                },
                scales: {
                    x: { grid: { display: false } },
                    y: { beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 7, callback: (v) => v ? `$${(v / 1e6).toFixed(0)}M` : '$0' } },
                },
            },
        });

        // Cash carried from year to year: the Federal and Special funds only
        const funds = (fund === 'All' ? ['Federal', 'Special'] : [fund]).filter(f => cash[f]);
        document.getElementById('sfs-results').innerHTML = moneyTable(series.map(r => ({
            ...r, name: `FY${r.fy}`, amount: fmtAmount(r.net.total || 0),
            note: (r.net.total || 0) >= 0 ? '<span class="change-pct positive">surplus</span>' : '<span class="change-pct negative">deficit</span>',
        })), { first: 'Fiscal Year', cols: [splitCol('revenue', 'Revenues'), splitCol('expenditure', 'Expenditures')], last: 'Net' })
        + (funds.length ? `
            <section class="programs-section">
                <h3>Cash Rollforward</h3>
                <p class="page-note">Each year's net change carried forward into the year-end cash balance. <strong>Available cash</strong> is the FY2025 year-end balance net of encumbrances.</p>
                <div class="cash-funds">${funds.map(f => `<div>
                    <h4>${f} Fund</h4>
                    <p>Available cash (FY2025) <strong>${minus(cash[f].available || 0)}</strong></p>
                    ${moneyTable(cash[f].series.map(s => ({ name: `FY${s.fy}`, net: s.net, amount: minus(s.cash_end) })),
                        { first: 'Year', cols: [moneyCol('net', 'Net change', fmtChange)], last: 'Year-end cash' })}
                </div>`).join('')}</div>
            </section>` : '')
        + `<ul class="page-note">${(m.notes || []).map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>`;
    };
    initTextSwitch('sfs-fund', draw);
    draw('All');
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const fmt = (amount) => {
    if (amount == null) return '$0';
    if (Math.abs(amount) >= 1e9) return `$${(amount / 1e9).toFixed(2)} billion`;
    if (Math.abs(amount) >= 1e6) return `$${(amount / 1e6).toFixed(2)} million`;
    if (Math.abs(amount) >= 1e3) return `$${(amount / 1e3).toFixed(0)}K`;
    return `$${amount.toLocaleString()}`;
};

// HTML-aware version: wraps number and unit in separate spans for styling
// Short form (M/B/K) — used in table chips
const fmtHtml = (amount) => {
    if (amount == null) return '<span class="fmt-num">$0</span>';
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '−' : '';
    if (abs >= 1e9) return `<span class="fmt-num">${sign}$${(abs / 1e9).toFixed(2)}</span><span class="fmt-unit">B</span>`;
    if (abs >= 1e6) return `<span class="fmt-num">${sign}$${(abs / 1e6).toFixed(2)}</span><span class="fmt-unit">M</span>`;
    if (abs >= 1e3) return `<span class="fmt-num">${sign}$${(abs / 1e3).toFixed(0)}</span><span class="fmt-unit">K</span>`;
    return `<span class="fmt-num">${sign}$${abs.toLocaleString()}</span>`;
};
// Per-stage position count, rendered as a small sub-figure under a dollar cell.
// `temp` is the temporary portion of the total `v`; permanent and temporary are
// shown inline (e.g. "10 perm · 1 temp"). Temp is omitted when zero. Returns ''
// for null/0 so programs without positions show nothing extra.
const posChip = (v, temp) => {
    if (v == null || v === '' || Number(v) === 0 || Number.isNaN(Number(v))) return '';
    const total = Math.round(Number(v));
    const t = (temp == null || temp === '' || Number.isNaN(Number(temp))) ? 0 : Math.round(Number(temp));
    const perm = total - t;
    const fmtN = (n) => n.toLocaleString();
    const permPart = `<span class="pos-perm">${fmtN(perm)} <span class="pos-unit">perm</span></span>`;
    const tempPart = t > 0 ? ` <span class="pos-sep">·</span> <span class="pos-temp">${fmtN(t)} <span class="pos-unit">temp</span></span>` : '';
    return `<span class="pos-sub">${permPart}${tempPart}</span>`;
};
// Full-word form — used in summary cards
const fmtHtmlFull = (amount) => {
    if (amount == null) return '<span class="fmt-num">$0</span>';
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '−' : '';
    if (abs >= 1e9) return `<span class="fmt-num">${sign}$${(abs / 1e9).toFixed(2)}</span><span class="fmt-unit"> billion</span>`;
    if (abs >= 1e6) return `<span class="fmt-num">${sign}$${(abs / 1e6).toFixed(2)}</span><span class="fmt-unit"> million</span>`;
    if (abs >= 1e3) return `<span class="fmt-num">${sign}$${(abs / 1e3).toFixed(0)}</span><span class="fmt-unit">K</span>`;
    return `<span class="fmt-num">${sign}$${abs.toLocaleString()}</span>`;
};

const fmtPct = (v, digits = 1) => v != null ? `${v > 0 ? '+' : ''}${v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`.replace('-', '−') : '—';

// Highlight occurrences of `query` within `text` by wrapping each match in
// <mark>, so table rows show why they match the current search. Everything is
// escaped, so neither the data nor the query can inject markup.
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Search ignores case, ʻokina, apostrophes and macrons: "hawaii", "Hawaiʻi" and
// "HAWAII" are the same word. `query` is already in this form.
const searchable = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f\u02bb‘’'`]/g, '').toLowerCase();
// `from` and `to` pick out a part of the text; a match may start or end outside it.
const highlight = (text, query, from = 0, to = String(text ?? '').length) => {
    const raw = String(text ?? '');
    if (!query) return escapeHtml(raw.slice(from, to));
    const vowels = { a: '[aā]', e: '[eē]', i: '[iī]', o: '[oō]', u: '[uū]' };
    const re = new RegExp([...query].map(c => vowels[c] || c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join("[\u02bb‘’'`]?")
        .replace(/^.*$/s, (words) => isAcronym(query) ? `(?<![a-z0-9])${words}(?![a-z0-9])` : words), 'gi');
    let html = '', at = from;
    for (const m of raw.matchAll(re)) {
        const start = Math.max(m.index, from), end = Math.min(m.index + m[0].length, to);
        if (start >= end) continue;
        html += `${escapeHtml(raw.slice(at, start))}<mark>${escapeHtml(raw.slice(start, end))}</mark>`;
        at = end;
    }
    return html + escapeHtml(raw.slice(at, to));
};

// "Department of Human Services": the words most names share go in a lighter
// span, so the name itself stands out
const officeName = (name, query = '') => {
    const cut = name.match(/^(?:(?:Department|Office) of (?:the )?|(?:City (?:and|&) )?County of )?/)[0].length;
    return (cut ? `<span class="name-pre">${highlight(name, query, 0, cut - 1)}</span> ` : '') + highlight(name, query, cut);
};

// A page's opening: its first sentence set large, with the rest beside it
const opening = (first, rest = '') => `<div class="opening">
        <p class="opening-first">${first}</p>
        ${rest && `<div class="opening-rest">${rest}</div>`}
    </div>`;
// A text cut after its first sentence. One too long to set large is cut at its
// colon instead.
const cutFirst = (text) => {
    let at = text.search(/[.!?]\s+(?=[A-ZʻŌ])/);
    const colon = text.search(/:\s/);
    if (colon > 0 && (at < 0 ? text.length : at) > 240) at = colon;
    return at < 0 ? [text, ''] : [text.slice(0, at + 1), text.slice(at + 1).trim()];
};

const groupBy = (rows, keyOf) => {
    const groups = new Map();
    for (const r of rows) {
        const key = keyOf(r);
        if (groups.has(key)) groups.get(key).push(r);
        else groups.set(key, [r]);
    }
    return groups;
};

// "$23.15B"; with `digits` 0 the caption form, "$42M".
const fmtAmount = (n, digits = 2) => {
    const abs = Math.abs(n), sign = n < 0 ? '−' : '';
    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(digits)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(0)}K`;
    return `${sign}$${Math.round(abs).toLocaleString()}`;
};
const fmtChange = (n, digits = 2) => (Math.round(n) > 0 ? '+' : '') + fmtAmount(Math.round(n), digits);
const fmtCount = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 0 });

// Column header that sorts. Clicking a new column starts with the largest first
// (names A to Z), and clicking again reverses it. HB1800's Change column starts
// out ordered by size in either direction, which has no arrow.
const firstDir = (col) => col === 'change' ? 'abs' : /^(pro|name)/.test(col) ? 'asc' : 'desc';
const nextDir = (col, dir) => ({ abs: 'desc', desc: 'asc', asc: col === 'change' ? 'abs' : 'desc' })[dir];
const sortHead = (attr, col, on, dir, label, { cls = '', below = '', after = '' } = {}) => {
    const aria = !on ? '' : ` aria-sort="${dir === 'abs' ? 'other' : dir === 'asc' ? 'ascending' : 'descending'}"`;
    const arrow = !on ? '<span class="sort-hint">▲</span>'
        : dir === 'abs' ? '' : `<span class="sort-ind">${dir === 'asc' ? '▲' : '▼'}</span>`;
    // On the free side of the label, so the label lines up with its column
    const text = cls === 'amount-cell' ? arrow + label : label + arrow;
    return `<th class="sortable ${cls}" ${attr}="${col}"${aria}><button type="button">${text}${below}</button>${after}</th>`;
};

// A budget's years as bars, capital on top of operating. They are also how the page
// picks a year: a row of radio buttons, each as tall as the bars.
// series: a budget's years from historical_trends.json. A year it has no money in
// keeps its place, empty.
const yearBars = (series, selected = 2026) => {
    const [from, to] = historicalTrendsData.metadata.fy_range;
    const years = Array.from({ length: to - from + 1 }, (_, i) => {
        const { operating_nominal: op = 0, capital_nominal: cap = 0 } = series.find(s => s.fy === from + i) || {};
        return { fy: from + i, total: op + cap, cap };
    });
    const max = Math.max(...years.map(y => y.total));
    // "Fiscal year" sits over the first few bars, or on a line of its own if they are tall
    const tall = years.slice(0, 4).some(y => y.total > max * 0.76);
    return `<div class="year-bars${tall ? ' is-tall' : ''}" role="radiogroup" aria-labelledby="year-bars-name">
        <div id="year-bars-name">Fiscal year</div>
        ${years.map(({ fy, total, cap }) => `<label${total ? ` title="FY${fy}: ${fmtAmount(total)}"` : ''}>
            <input type="radio" name="fiscal-year" value="${fy}" aria-label="FY${fy % 100}, ${total ? fmtAmount(total) : 'no budget'}"${fy === selected ? ' checked' : ''}${total ? '' : ' disabled'}>
            ${total ? `<span class="year-bar operating" style="--share:${(total / max).toFixed(4)}"><i class="capital" style="height:${(cap / total * 100).toFixed(2)}%"></i></span>` : ''}
            <span class="year-name"><span>FY</span>${fy % 100}</span>
        </label>`).join('')}
    </div>`;
};
const initYearBars = (onPick) => document.querySelector('.year-bars')?.addEventListener('change', (e) => onPick(Number(e.target.value)));
// The year a link asks for, if this budget has money in it
const linkedYear = (series) => {
    const fy = 2000 + Number(Place.query().get('fy'));
    return (series || []).some(s => s.fy === fy && s.operating_nominal + s.capital_nominal > 0) ? fy : 2026;
};
const linkedDollars = () => Place.query().get('dollars') === 'real' ? 'real' : 'nominal';
const pickYear = (fy) => document.querySelector(`.year-bars input[value="${fy}"]`).click();

// A menu that reads as bold text with a small triangle. options: [[value, text]]
const toolSelect = (id, label, options) => `<span class="tool-select"><span class="tool-now" aria-hidden="true">${escapeHtml(options[0][1])}</span>
        <select id="${id}" aria-label="${label}">${options.map(([value, text]) =>
            `<option value="${escapeHtml(value)}">${escapeHtml(text)}</option>`).join('')}</select>
    </span>`;
document.addEventListener('change', (e) => {
    const now = e.target.closest('.tool-select')?.querySelector('.tool-now');
    if (now) now.textContent = e.target.selectedOptions[0].textContent;
});

// "Nominal $ | Real (FY2026 $)": a few choices as words, with the chosen one
// underlined. options: [[value, text]]
const textSwitch = (id, label, options, chosen = options[0][0]) => `<div class="hist-toggle" id="${id}" role="group" aria-label="${label}">
        ${options.map(([value, text]) => `<button type="button" class="hist-toggle-btn${value === chosen ? ' active' : ''}" data-value="${value}" aria-pressed="${value === chosen}">${text}</button>`).join('')}
    </div>`;
const setTextSwitch = (id, value) => document.querySelectorAll(`#${id} button`).forEach(b => {
    b.classList.toggle('active', b.dataset.value === value);
    b.setAttribute('aria-pressed', b.dataset.value === value);
});
function initTextSwitch(id, onPick) {
    document.getElementById(id)?.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.classList.contains('active')) return;
        setTextSwitch(id, btn.dataset.value);
        onPick(btn.dataset.value);
    });
}

// One figure in a row of them: a name, the number, and a small line under it
const figure = (name, amount, sub = '', key = '') => `<div class="summary-card">
        <div class="label">${key ? `<i class="${key}"></i>` : ''}${name}</div>
        <div class="amount">${amount}</div>
        ${sub ? `<div class="label-sub">${sub}</div>` : ''}
    </div>`;

// The green top of By Department and of each department's page: a line, the name
// beside the total, then the total's parts beside its years. fillBand() puts in the
// figures for the year picked; the page's blocks follow the band.
const band = (line, title, series, long = false, fy = 2026) => `<div class="band">
        <div class="page-top">${line}</div>
        <div class="band-head${long ? ' is-long' : ''}">
            <h2>${title}</h2>
            <div id="band-total"></div>
        </div>
        <div class="band-row">
            <div id="band-parts"></div>
            ${series ? yearBars(series, fy) : ''}
        </div>
    </div>`;
function fillBand(year, { total, op, cap, pos }, of = '') {
    const money = (v) => v ? fmtAmount(v) : '—', share = (v) => total && v ? `${(v / total * 100).toFixed(0)}%` : '';
    document.getElementById('band-total').innerHTML = figure(of ? `Total ${of}` : 'Total', money(total), year);
    document.getElementById('band-parts').innerHTML = `${shareBar([['operating', op], ['capital', cap]], total)}
        <div class="summary-cards-grid">
            ${figure('Operating', money(op), share(op), 'operating')}
            ${figure('Capital', money(cap), share(cap), 'capital')}
            ${pos ? figure(of ? 'Total Positions' : 'Positions', fmtCount(pos)) : '<div class="summary-card"></div>'}
        </div>`;
}

// Columns for moneyTable: `show` fills the cell, `line` says the same thing in
// the line a phone puts under the row's name
const moneyCol = (key, label, show = fmtAmount) => ({
    key, label, cls: 'amount-cell part-cell',
    show: (r) => r[key] ? show(r[key]) : '—',
    line: (r) => r[key] ? `${label} ${show(r[key])}` : '',
});
const textCol = (key, label) => ({ key, label, cls: 'text-cell', show: (r) => r[key], line: (r) => r[key] });
// The parts of a budget, without the ones no row has
const budgetCols = (rows) => [
    moneyCol('op', 'Operating'), moneyCol('cap', 'Capital'), moneyCol('ot', 'One-Time'),
    { ...moneyCol('pos', 'Positions', fmtCount), line: (r) => r.pos ? `${fmtCount(r.pos)} positions` : '' },
].filter(c => rows.some(r => r[c.key]));

// Rows with a name at the left and an amount at the right.
// rows and foot: { name, code, total, amount, note, attrs, … }; `amount` replaces
// the plain total, and `note` is a small line under it.
const moneyTable = (rows, { first, cols, last, sort, foot }) => {
    const head = (key, label, cls = '') => sort && key ? sortHead('data-sort-money', key, sort.col === key, sort.dir, label, { cls })
        : `<th${cls ? ` class="${cls}"` : ''}>${label}</th>`;
    const cells = (r) => `
            <td><div class="row-name">${r.name}</div>
                <div class="row-meta">${r.code ? `<span>${r.code}</span> ` : ''}${cols.map(c => c.line?.(r)).filter(Boolean).map(text =>
                    `<span class="row-part">${text}</span>`).join(' ')}</div></td>
            ${cols.map(c => `<td class="${c.cls}">${c.show(r)}</td>`).join('')}
            <td class="amount-cell">${r.amount ?? fmtAmount(r.total)}${r.note || ''}</td>`;
    return `<table class="data-table money-table${rows.some(r => r.note) ? ' has-notes' : ''}${cols.some(c => c.cls === 'extra-cell') ? ' has-extra' : ''}">
        <thead><tr>
            ${head('name', first)}
            ${cols.map(c => head(c.key, c.label, c.cls.split(' ')[0])).join('')}
            ${head('total', last, 'amount-cell')}
        </tr></thead>
        <tbody>${rows.map(r => `<tr${r.attrs || ''}>${cells(r)}</tr>`).join('')}</tbody>
        ${foot ? `<tbody class="totals-block"><tr class="totals-row">${cells(foot)}</tr></tbody>` : ''}
    </table>`;
};
// A bar whose full width is `max`. parts: [[class, amount]]
const shareBar = (parts, max) => `<span class="share-bar">${parts.filter(([, v]) => v > 0).map(([cls, v]) =>
    `<i class="${cls}" style="width:${(v / max * 100).toFixed(2)}%"></i>`).join('')}</span>`;
const sharePct = (amount, total) => {
    const pct = total ? amount / total * 100 : 0;
    return pct > 0 && pct < 0.05 ? '<0.1%' : `${pct.toFixed(1)}%`;
};
// The parts of a total, largest first, each with a bar in its fund's color.
// parts: [{ name, fund, amount }]
const barList = (parts, total) => {
    const rows = parts.filter(p => p.amount > 0).sort((a, b) => b.amount - a.amount);
    return `<table class="data-table bar-list"><tbody>${rows.map(p => `<tr data-fund-cat="${escapeHtml(p.fund)}">
        <td>${escapeHtml(p.name)}${shareBar([['fund', p.amount]], rows[0].amount)}</td>
        <td class="amount-cell">${fmtAmount(p.amount)}<span class="change-pct">${escapeHtml(sharePct(p.amount, total))}</span></td>
    </tr>`).join('')}</tbody></table>`;
};

// Puts rows in the order the heads ask for, and redraws when one is clicked
const sortRows = (rows, { col, dir }) => [...rows].sort((a, b) =>
    (dir === 'asc' ? 1 : -1) * (col === 'name' ? a.name.localeCompare(b.name) : (a[col] || 0) - (b[col] || 0)));
function onSortHead(table, sort, draw) {
    table.addEventListener('click', (e) => {
        const col = e.target.closest('[data-sort-money]')?.dataset.sortMoney;
        if (!col) return;
        sort.dir = sort.col === col ? nextDir(col, sort.dir) : firstDir(col);
        sort.col = col;
        draw();
        table.querySelector(`[data-sort-money="${col}"] button`).focus();
    });
}

// ---------------------------------------------------------------------------
// The budget in blocks: each row's area is its total, with capital as the
// light blue base
// ---------------------------------------------------------------------------

// Six blues, 1 the darkest, tell one block from the next and mean nothing more. A
// department keeps its own through the years: the six largest all differ, and the rest
// are picked to stand apart from the blocks they touch. Programs, and a county's
// departments, are dealt theirs by size, largest first.
const BLUES = [3, 6, 1, 4, 5, 2];
const DEPT_BLUES = {
    HMS: 3, BUF: 5, EDN: 6, TRN: 1, HTH: 2, UOH: 4, BED: 5, LBR: 3, AGS: 6, LNR: 1, PSD: 2, DEF: 6, ATG: 5,
    HHL: 4, CCA: 1, AGR: 2, LAW: 3, TAX: 6, HRD: 5, GOV: 6, LTG: 4, SUB: 1, CCH: 1, COH: 2, COK: 3, COM: 1,
};

// Squarified treemap (Bruls, Huizing and van Wijk): lays the rows out in strips,
// largest first, keeping each block as near to square as it can.
// Returns [[row, x, y, width, height], ...].
function squarify(rows, width, height) {
    const out = [], sum = (list) => list.reduce((s, r) => s + r.total, 0);
    const place = (items, x, y, w, h) => {
        if (!items.length) return;
        const scale = w * h / sum(items), side = Math.min(w, h);
        const depthOf = (strip) => sum(strip) * scale / side;
        let strip = [], best = Infinity;
        for (const r of items) {
            const next = [...strip, r], depth = depthOf(next);
            const worst = Math.max(...next.map(n => {
                const length = n.total * scale / depth;
                return Math.max(depth / length, length / depth);
            }));
            if (worst > best) break;
            best = worst;
            strip = next;
        }
        const depth = depthOf(strip);
        let at = 0;
        for (const r of strip) {
            const length = r.total * scale / depth;
            out.push(w >= h ? [r, x, y + at, depth, length] : [r, x + at, y, length, depth]);
            at += length;
        }
        const rest = items.slice(strip.length);
        if (w >= h) place(rest, x + depth, y, w - depth, h);
        else place(rest, x, y + depth, w, h - depth);
    };
    place(rows.filter(r => r.total > 0).sort((a, b) => b.total - a.total), 0, 0, width, height);
    return out;
}

// A shade for each part inside a block (a department's programs, a program's funds),
// largest first: how far it steps from the block's own blue toward the other end of
// its range. One drawing holds them all, so they stretch with the block as it slides.
const SHADES = [0, 0.8, 0.35, 1, 0.55, 0.2, 0.9, 0.7];
function partShades(cells, w, h) {
    if (cells.length < 2) return '';
    const shapes = SHADES.map(() => '');
    let lines = '';
    cells.forEach(([, x, y, cw, ch], i) => {
        const [left, top, right, bottom] = [x, y, x + cw, y + ch].map(n => n.toFixed(1));
        shapes[i % SHADES.length] += `M${left} ${top}H${right}V${bottom}H${left}z`;
        if (x > 0.5) lines += `M${left} ${top}V${bottom}`;
        if (y > 0.5) lines += `M${left} ${top}H${right}`;
    });
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${shapes.map((d, i) =>
        d && SHADES[i] ? `<path d="${d}" fill-opacity="${SHADES[i]}"/>` : '').join('')}<path class="lines" d="${lines}"/></svg>`;
}

// A dash stays with the word before it, so no line starts with one
const keepDash = (text) => escapeHtml(text).replaceAll(' - ', '&nbsp;- ');

// Names the largest parts inside a block, each at the foot of its own area, or at
// the top of it if the block's name is in the way, but never above that name. The
// rest are left to the tooltip.
function nameParts(el, label, big) {
    const { left, top } = label.getBoundingClientRect(), text = document.createRange(), named = new Set();
    text.selectNodeContents(label);
    const taken = [...text.getClientRects()].filter(r => r.width).map(r =>
        [r.left - left - 6, r.top - top + label.offsetTop - 6, r.right - left + 8, r.bottom - top + label.offsetTop + 6]);
    for (const p of el.parts) {
        if (p.w < 70 || p.h < 36 || p.y < label.offsetTop) continue;
        const name = document.createElement('span'), indent = p.x < 1 ? parseFloat(getComputedStyle(label).paddingLeft) : 9;
        name.className = `part-name${p.capital ? ' on-capital' : ''}`;
        name.innerHTML = `<span>${keepDash(p.name)}</span><strong>${fmtAmount(p.total)}</strong>`;
        Object.assign(name.style, { left: `${p.x + indent}px`, maxWidth: `${p.w - indent - 6}px` });
        el.append(name);
        const [words, amount] = name.children;
        const fits = (big && p.w * p.h > 26000 ? [19.2, 15] : [15]).some(size => [false, true].some(alone => {
            name.style.fontSize = `${size}px`;
            amount.hidden = alone;
            const w = name.offsetWidth, h = name.offsetHeight, x = p.x + indent;
            const lines = size > 15 ? 2 : 3;
            if (name.scrollWidth > name.clientWidth || h + 16 > p.h || words.offsetHeight > size * (lines + 0.7) || alone && named.has(p.name)) return false;
            return [p.y + p.h - h - 9, p.y + 8].some(y => {
                name.style.top = `${y}px`;
                return !taken.some(([l, t, r, b]) => x < r && x + w > l && y < b && y + h > t);
            });
        }));
        if (fits) named.add(p.name);
        else name.remove();
    }
}

// Draws (or redraws, sliding the blocks to their new places) `rows` in `box`.
// Each block's name and amount are set as large as the block can hold them. Small
// blocks step down to the name, then the code, then nothing; the table on the page
// has every row.
// rows: [{ code, name, label, total, cap, href, pick, tip, blue, parts }]; a small
// block shows `label`, or the code if there is none. A block with `href` is a link,
// and one with `pick` is a button that the page listens to.
// size: the height on a wide page and on a phone, and the largest type, in pixels.
function drawBlocks(box, rows, { tall, phoneTall, type }) {
    const GAP = 3, SMALL = 15, LARGE = 19.2, width = box.clientWidth, phone = width < 600, height = phone ? phoneTall : tall;
    const old = new Map([...box.children].map(el => [el.dataset.code, el]));
    const blues = box.blues ||= new Map(); // the ones dealt so far, kept from year to year
    box.style.height = `${height}px`;
    for (const [r, x, y, w, h] of squarify(rows, width, height)) {
        let el = old.get(r.code);
        old.delete(r.code);
        if (!el) {
            if (!blues.has(r.code)) blues.set(r.code, r.blue || BLUES[blues.size % BLUES.length]);
            el = document.createElement(r.href ? 'a' : r.pick ? 'button' : 'div');
            el.className = `block blue-${blues.get(r.code)}`;
            el.dataset.code = r.code;
            el.innerHTML = '<i></i><i></i><span class="block-label"></span>';
            if (r.href) el.href = r.href;
            else if (r.pick) el.type = 'button';
            else el.setAttribute('role', 'img');
            box.append(el);
        }
        // The gap comes out of the block, but a sliver keeps at least a pixel
        const wide = Math.max(1, w - GAP), inner = Math.max(1, h - GAP);
        Object.assign(el.style, { left: `${x + (w - wide) / 2}px`, top: `${y + (h - inner) / 2}px`, width: `${wide}px`, height: `${inner}px` });
        el.setAttribute('aria-label', r.tip.join(', '));
        el.tip = r.tip;
        el.classList.toggle('at-edge', x < 1 && w > 150);

        // Operating over capital, each with its parts if there are several
        const [op, cap, label] = el.children, capHeight = Math.round(inner * r.cap / r.total), opHeight = inner - capHeight;
        const parts = r.parts?.length > 1 ? r.parts : [];
        el.parts = [];
        for (const [half, key, top, tallness] of [[op, 'op', 0, opHeight], [cap, 'cap', opHeight, capHeight]]) {
            const cells = tallness < GAP ? [] : squarify(parts.map(p => ({ name: displayName(p.name), total: p[key] })), wide, tallness);
            half.style.height = `${tallness}px`;
            half.innerHTML = partShades(cells, wide, tallness);
            el.parts.push(...cells.map(([p, left, down, pw, ph]) => ({ ...p, capital: key === 'cap', x: left, y: top + down, w: pw, h: ph })));
        }
        cap.className = capHeight && capHeight < inner - 1 ? 'split' : '';

        // The name and amount as large as they fit on operating, or on capital if
        // that is the taller half; then the name or the code alone
        const name = r.name.replace(/^(Department of (the )?|Office of the )/, ''), code = r.label || r.code;
        const halves = capHeight > opHeight ? [0, opHeight] : [0], large = [], small = [];
        for (let size = Math.min(Math.sqrt(wide * inner) * 0.12, phone ? type * 0.65 : type); size > SMALL; size *= 0.95) (size < LARGE ? small : large).push([name, size, true]);
        small.push([name, SMALL, true], [name, SMALL], [code, SMALL, true], [code, SMALL]);
        const labels = [...halves.flatMap(top => large.map(label => [top, ...label])), ...small.flatMap(label => halves.map(top => [top, ...label]))];
        const fits = ([top, text, size, amount]) => {
            label.className = `block-label${top ? ' on-capital' : ''}`;
            label.innerHTML = `<span>${keepDash(text)}</span>${amount ? `<strong>${fmtAmount(r.total)}</strong>` : ''}`;
            // Short of the right edge, and no more than three lines of large type
            Object.assign(label.style, { fontSize: `${size}px`, top: `${top}px`, width: `${Math.max(0, wide - (size > SMALL ? size * 0.4 : 4))}px` });
            return label.scrollWidth <= label.clientWidth && label.offsetHeight <= (top ? capHeight : opHeight)
                && (size <= LARGE || label.firstChild.offsetHeight < size * 4);
        };
        const best = labels.find(fits);
        if (!best) label.innerHTML = '';
        else {
            // A name on three lines or more gives up a tenth of its size if that saves one
            const [top, text, size, amount] = best, lines = () => Math.round(label.firstChild.offsetHeight / parseFloat(label.style.fontSize) / 1.12), most = lines();
            if (most > 2 && size > SMALL && ![0.95, 0.9].some(k => fits([top, text, Math.max(SMALL, size * k), amount]) && lines() < most)) fits(best);
        }
        el.querySelectorAll('.part-name').forEach(part => part.remove());
        if (wide >= 130 && inner >= 90) nameParts(el, label, !phone);
    }
    old.forEach(el => el.remove());
}

// Draws the blocks and keeps them fitted to the page; `rows` is called at every
// redraw. A tooltip names each block, small ones included, and the part under the
// pointer.
function initBlocks(box, rows, size = { tall: 360, phoneTall: 470, type: 34 }) {
    let width = 0;
    const draw = () => {
        width = box.clientWidth;
        if (width) drawBlocks(box, rows(), size); // none while the page hides them
    };
    draw();
    document.fonts?.ready.then(draw);
    new ResizeObserver(() => { if (box.clientWidth && box.clientWidth !== width) draw(); }).observe(box);

    const tip = box.nextElementSibling, area = box.parentElement;
    const show = (el, x, y, part) => {
        tip.innerHTML = el.tip.map((line, i) => i ? `<span>${escapeHtml(line)}</span>` : `<strong>${escapeHtml(line)}</strong>`).join('')
            + (part ? `<span class="tip-part">${escapeHtml(part.name)} · ${part.capital ? 'Capital' : 'Operating'} ${fmtAmount(part.total)}</span>` : '');
        tip.hidden = false;
        tip.style.left = 0; // so its text wraps as if it had the whole width
        const right = area.clientWidth - tip.offsetWidth - 8, below = y + 18 + tip.offsetHeight < box.clientHeight + 60;
        tip.style.left = `${Math.max(8, Math.min(x + 14, right))}px`;
        tip.style.top = `${below ? y + 18 : y - tip.offsetHeight - 12}px`;
    };
    const hide = () => { tip.hidden = true; };
    box.addEventListener('pointermove', (e) => {
        const el = e.target.closest('.block');
        if (!el || e.pointerType === 'touch') { hide(); return; }
        const at = area.getBoundingClientRect(), x = e.clientX - at.left, y = e.clientY - at.top;
        const [inX, inY] = [x - el.offsetLeft, y - el.offsetTop];
        show(el, x, y, el.parts.find(p => inX >= p.x && inX < p.x + p.w && inY >= p.y && inY < p.y + p.h));
    });
    box.addEventListener('pointerleave', hide);
    box.addEventListener('focusin', (e) => {
        if (e.target.matches('.block:focus-visible')) show(e.target, e.target.offsetLeft, e.target.offsetTop + e.target.offsetHeight - 10);
    });
    box.addEventListener('focusout', hide);
    return draw;
}

// ---------------------------------------------------------------------------
// Chart.js in the page's fonts and colors
// ---------------------------------------------------------------------------
const CHART_COLORS = { main: '#52796F', operating: '#233E58', capital: '#9DB9CA', ink: '#2F3E46', muted: 'rgba(47, 62, 70, 0.78)', rule: 'rgba(53, 79, 82, 0.14)' }; // brand-check: allow, the blues of operating and capital
if (typeof Chart !== 'undefined') {
    const d = Chart.defaults;
    Object.assign(d.font, { family: 'OkinaPoppins, Poppins, Arial, sans-serif', size: 13 });
    d.color = CHART_COLORS.muted;
    d.scale.grid.color = CHART_COLORS.rule;
    d.scale.border.color = CHART_COLORS.rule;
    d.scale.grid.tickLength = 6;
    d.plugins.legend.align = 'start';
    Object.assign(d.plugins.legend.labels, { color: CHART_COLORS.ink, boxWidth: 13, boxHeight: 13, useBorderRadius: true, borderRadius: 3, padding: 14, font: { size: 14.5 } });
    Object.assign(d.plugins.tooltip, { backgroundColor: CHART_COLORS.ink, padding: 12, cornerRadius: 6, boxWidth: 11, boxHeight: 11, boxPadding: 6, caretSize: 0, titleFont: { size: 14 }, bodyFont: { size: 14 }, footerFont: { size: 14 } });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) d.animation = false;
    // Text drawn before the fonts arrive would keep the fallback face
    document.fonts?.ready.then(() => Object.values(Chart.instances).forEach(c => c.update('none')));
}

// The selected year, and the one under the pointer: a dot on the total, drawn
// last because Chart.js would lay the bottom area over it
const yearDots = {
    id: 'yearDots',
    afterDatasetsDraw(chart, _args, { marked }) {
        const top = chart.getDatasetMeta(chart.data.datasets.length - 1).data, { ctx, chartArea } = chart;
        const hovered = chart.getActiveElements()[0]?.index;
        for (const i of new Set([marked, hovered])) {
            if (!top[i]) continue;
            const { x, y } = top[i];
            ctx.save();
            if (i === hovered) {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, chartArea.bottom); ctx.stroke();
            }
            ctx.beginPath(); ctx.arc(x, y, 6, 0, 2 * Math.PI);
            ctx.fillStyle = CHART_COLORS.ink; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
            ctx.fill(); ctx.stroke();
            ctx.restore();
        }
    },
};

// Areas stacked into a total, one point a year, with a white line between them.
// layers: [{ label, data, color }], bottom first; `marked` is a year's position.
function stackedYears(canvas, labels, layers, { money, axis, axisTitle, marked = -1, onPick }) {
    return new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
            labels,
            datasets: layers.map((l, i) => ({
                label: l.label, data: l.data, tension: 0.25, fill: i ? '-1' : 'origin',
                backgroundColor: l.color, borderColor: '#fff', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 0,
            })),
        },
        plugins: [yearDots],
        options: {
            maintainAspectRatio: false,
            responsive: true,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                yearDots: { marked },
                legend: { display: layers.length > 1, position: 'top' },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: ${money(ctx.parsed.y)}`,
                        labelColor: (ctx) => ({ backgroundColor: ctx.dataset.backgroundColor, borderColor: ctx.dataset.backgroundColor, borderRadius: 2 }),
                        footer: (items) => items.length < 2 ? '' : `Total: ${money(items.reduce((s, it) => s + (it.parsed.y || 0), 0))}`,
                    },
                },
                datalabels: { display: false },
            },
            scales: {
                y: {
                    beginAtZero: true, stacked: true, border: { display: false },
                    ticks: { callback: (v) => v ? axis(v) : '$0', maxTicksLimit: 7 },
                    title: { display: !!axisTitle, text: axisTitle },
                },
                x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 10, callback(v) { return this.getLabelForValue(v).replace('FY20', 'FY'); } } },
            },
            onHover: onPick && ((e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : ''; }),
            onClick: onPick && ((_e, els) => { if (els.length) onPick(els[0].index); }),
        },
    });
}

// The switch above a history chart
const dollarSwitch = (baseFy) => textSwitch('dollar-switch', 'Display mode', [['nominal', 'Nominal $'], ['real', `Real (FY${baseFy} $)`]], linkedDollars());

// Stacked horizontal bar showing top-N programs' share of a group total.
// `segments` is an array of { label, value }. Renders up to 6 segments and
// rolls the rest into an "other" slice.
//
// Returns a full HTML wrapper with:
//   - inline caption ("share by program")
//   - stacked bar (14px tall, 1px white gaps between segments, sage outline)
//   - top-program annotation (largest program's id + percentage)
//   - hover popover with full segment legend (swatches + names + % + amounts)
const stackedBarSvg = (segments, total) => {
    if (!total || total <= 0 || !segments.length) return '';
    const W = 90, H = 14, GAP = 1;
    const sorted = [...segments].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    const top = sorted.slice(0, 6);
    const restVal = sorted.slice(6).reduce((s, x) => s + Math.abs(x.value), 0);
    const restCount = sorted.length - 6;
    const parts = top.map(s => ({ label: s.label, value: Math.abs(s.value) }));
    if (restVal > 0) parts.push({ label: `+${restCount} more program${restCount === 1 ? '' : 's'}`, value: restVal });
    // Largest first, dark to light; Ash for the rest
    const palette = ['#2F3E46', '#405B5A', '#52796F', '#6B917D', '#84A98C', '#A9C3B3', '#CAD2C5'];
    const sumParts = parts.reduce((s, p) => s + p.value, 0) || 1;

    // Drawable width minus inter-segment gaps
    const gapTotal = Math.max(0, parts.length - 1) * GAP;
    const drawableW = Math.max(0, W - gapTotal);

    // Compute per-segment metadata (width, fill, percent of group total)
    const enriched = parts.map((p, i) => {
        const pct = (p.value / sumParts) * 100;
        return {
            label: p.label,
            value: p.value,
            pct,
            fill: palette[i % palette.length],
            w: (p.value / sumParts) * drawableW,
        };
    });

    // Build SVG with 1px gaps between segments
    let x = 0;
    let svg = `<svg class="stacked-bar" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    enriched.forEach((p, i) => {
        const tipPct = p.pct >= 1 ? `${p.pct.toFixed(0)}%` : `<1%`;
        svg += `<rect x="${x.toFixed(1)}" y="0" width="${p.w.toFixed(1)}" height="${H}" fill="${p.fill}"><title>${escapeHtml(p.label)} — ${tipPct} — ${fmt(p.value)}</title></rect>`;
        x += p.w + GAP;
    });
    svg += `</svg>`;

    // Leader caption: small label sitting ABOVE the bar identifying the
    // largest contributing program (program_id + pct). Replaces the previous
    // "share by program" kicker, which repeated identical text on every fund
    // row. Skip if the leader is the "+N more" rollup.
    const leader = enriched[0];
    let leaderCaption = '';
    if (leader && !leader.label.startsWith('+')) {
        const leaderId = (leader.label.split(/\s+/)[0] || '').trim();
        const leaderPct = leader.pct >= 1 ? `${leader.pct.toFixed(0)}%` : `<1%`;
        if (leaderId) {
            leaderCaption = `<span class="stacked-bar-caption">Largest: <span class="stacked-bar-caption-id">${escapeHtml(leaderId)}</span> <span class="stacked-bar-caption-pct">${leaderPct}</span></span>`;
        }
    }

    // Hover popover legend: swatch + label + % + amount for each segment
    let legendRows = '';
    enriched.forEach(p => {
        const pPct = p.pct >= 1 ? `${p.pct.toFixed(0)}%` : `<1%`;
        legendRows += `<li class="stacked-bar-legend-row">
            <span class="legend-swatch" style="background:${p.fill}"></span>
            <span class="legend-label">${escapeHtml(p.label)}</span>
            <span class="legend-pct">${pPct}</span>
            <span class="legend-amt">${fmt(p.value)}</span>
        </li>`;
    });
    const popover = `<div class="stacked-bar-popover" role="tooltip">
        <div class="stacked-bar-popover-title">Share by program</div>
        <ul class="stacked-bar-legend">${legendRows}</ul>
    </div>`;

    return `<span class="stacked-bar-wrap" tabindex="0">
        <span class="stacked-bar-stack">
            ${leaderCaption}
            <span class="stacked-bar-track">${svg}</span>
        </span>
        ${popover}
    </span>`;
};

// Title-case a program/department name while preserving parenthesized acronyms
// like (HYCF), (DHS), and keeping short articles lowercase ("County of Kauai").
const SMALL_WORDS = new Set(['of', 'and', 'the', 'for', 'to', 'in', 'on', 'at', 'a', 'an', 'or', 'by', 'with', 'from', 'vs']);
const ACRONYMS = new Set(['DOE', 'UH', 'DHS', 'HHSC', 'KFH', 'LLC', 'LNR', 'CIP', 'EDN']);
const prettyName = (name) => {
    if (!name) return '';
    return name.split(/(\s+|[-–—]|\s?&\s?)/).map((token, i, arr) => {
        if (!token.trim()) return token; // preserve whitespace/separators
        if (/^\([A-Z]+\)\W*$/.test(token) || ACRONYMS.has(token)) return token; // (AGS), LLC
        if (/^[IVX]+$/i.test(token) && token.length <= 4) return token.toUpperCase(); // Roman numerals
        const lower = token.toLowerCase();
        // Keep articles lowercase unless they're the first token
        const firstTokenIdx = arr.findIndex(t => t.trim().length > 0);
        if (i !== firstTokenIdx && SMALL_WORDS.has(lower)) return lower;
        return lower.charAt(0).toUpperCase() + lower.slice(1);
    }).join('');
};

// Place names as Hawaiian spells them; the bill's data has none of the marks.
const PLACES = { Hawaii: 'Hawaiʻi', Oahu: 'Oʻahu', Kauai: 'Kauaʻi', Molokai: 'Molokaʻi', Lanai: 'Lānaʻi', Kahoolawe: 'Kahoʻolawe', Manoa: 'Mānoa',
    Lihue: 'Līhuʻe', Halawa: 'Hālawa', Hana: 'Hāna', Keahole: 'Keāhole', Kulani: 'Kūlani', Nawiliwili: 'Nāwiliwili', Upolu: 'ʻUpolu' };
const PLACE = new RegExp(`(?<![ʻ‘’'\\p{L}])(${Object.keys(PLACES).join('|')})(?![\\p{L}])`, 'gu');
const placeName = (name) => String(name ?? '').replace(PLACE, w => PLACES[w]);
const displayName = (name) => placeName(prettyName(name));

function sortDepartments(direction = 'desc') {
    if (!departmentsData?.length) return [];
    return [...departmentsData].sort((a, b) => {
        const tA = (a.operating_budget || 0) + (a.capital_budget || 0) + (a.one_time_appropriations || 0);
        const tB = (b.operating_budget || 0) + (b.capital_budget || 0) + (b.one_time_appropriations || 0);
        return direction === 'asc' ? tA - tB : tB - tA;
    });
}

function downloadCSV(rows, filename) {
    if (!rows.length) return;
    const keys = Object.keys(rows[0]);
    const csv = [keys.join(','), ...rows.map(r => keys.map(k => {
        const v = r[k];
        if (v == null) return '';
        if (typeof v === 'string' && (v.includes(',') || v.includes('"'))) return `"${v.replace(/"/g, '""')}"`;
        return v;
    }).join(','))].join('\n');
    // The mark at the start tells Excel the file is UTF-8; without it ʻokina and kahakō garble
    const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
}

// ---------------------------------------------------------------------------
// Year-aware historical helpers (drive the FY dropdown + per-dept sparklines
// on the HB300 tab — the History tab is now merged into this page)
// ---------------------------------------------------------------------------

// Per-fiscal-year department totals (nominal + real) sourced from
// historical_trends.json. Returns Map<dept_code, {nominal, real}>.
function deptTotalsForFy(fy) {
    const out = new Map();
    const depts = historicalTrendsData?.by_department || [];
    for (const d of depts) {
        const e = d.series.find(s => s.fy === fy);
        if (e) out.set(d.dept_code, { nominal: e.nominal, real: e.real });
    }
    return out;
}

// ---------------------------------------------------------------------------
// Home Page
// ---------------------------------------------------------------------------

window.homePage = async function () {
    if (!departmentsData?.length || !summaryStats) {
        return `<section class="home-page"><div class="loading"><div class="spinner"></div><p>Loading...</p></div></section>`;
    }

    // Years come from the historical series, FY2016–FY2027; without it only
    // FY2026 can be shown. FY2026–27 carry the enacted supplemental (Act 175).
    const meta   = historicalTrendsData?.metadata || null;
    const fyMin  = meta?.fy_range?.[0] ?? 2026;
    const fyMax  = meta?.fy_range?.[1] ?? 2026;

    return `
        <section class="home-page">
            ${band(`<p>Pick a year; FY2026–27 reflect the enacted supplemental (Act 175).</p>${Place.button}`,
                `<span class="name-pre">FY${fyMin}–FY${fyMax}</span> Enacted appropriations by department`, historicalTrendsData?.totals_by_fy, false, linkedYear(historicalTrendsData?.totals_by_fy))}
            <div class="blocks-area">
                <div class="blocks" id="budget-blocks"></div>
                <div class="block-tip" hidden></div>
            </div>
            <p class="blocks-note" id="hb300-fy-help"></p>

            <div class="chart-pair">
                ${meta ? `
                <section class="chart-section">
                    <h3>State Appropriations · FY${fyMin}–FY${fyMax}</h3>
                    <p>Operating + Capital combined across ${meta.acts.length} biennial appropriations acts.</p>
                    <div class="chart-box">${dollarSwitch(meta.base_fy)}<canvas id="hb300-history-chart" role="img" aria-label="State operating and capital appropriations by fiscal year"></canvas></div>
                </section>` : ''}
                ${obligatedData ? `
                <section class="chart-section">
                    <h3>Obligated Costs · FY2018–FY2027</h3>
                    <p>Non-negotiable general-fund “fixed” costs.</p>
                    <div class="chart-box"><canvas id="obligated-chart" role="img" aria-label="Obligated general-fund costs by fiscal year"></canvas></div>
                </section>` : ''}
            </div>

            <div class="controls-bar">
                <div class="action-links">
                    <a href="#/find" class="action-link">Search Programs</a>
                    <a href="#/compare" class="action-link">FY Comparison</a>
                </div>
                <button class="action-link export-btn" id="export-depts">Export CSV</button>
            </div>
            <div id="dept-table"></div>

            <p class="page-note">
                <strong>Enacted budgets by department.</strong>
                FY2016–FY2025 show department totals from each year's enacted appropriations act.
                FY2026–27 reflect the enacted supplemental budget (Act 175, SLH 2026 — the same
                figures the HB1800 tab tracks), with full program detail. For how HB1800 moved
                from request to Act 175, see <a href="#/">HB1800 →</a>
            </p>
        </section>`;
};

// ---------------------------------------------------------------------------
// Department Detail Page (with program drill-down)
// ---------------------------------------------------------------------------

// Budget lines added up by `key`, largest first. The data has a line for each
// program's operating or capital money from each fund.
const totalsBy = (lines, key, name = key) => [...groupBy(lines, l => l[key])].map(([id, rows]) => {
    const sum = (section) => rows.reduce((s, r) => s + (!section || r.section === section ? r.amount : 0), 0);
    return {
        id, name: rows[0][name], total: sum(), op: sum('Operating'), cap: sum('Capital Improvement'),
        pos: rows.reduce((s, r) => s + (r.positions || 0), 0), lines: rows,
    };
}).sort((a, b) => b.total - a.total);
const programTotals = (d) => totalsBy(d.programs || [], 'program_id', 'program_name');

// The parts of a department's page that follow the year picker: its programs, the
// funds behind them, and a note on programs that belong to other departments.
// `d` is a department from departments.json or an Act 175 dataset.
function deptDetail(d) {
    const total = (d.operating_budget || 0) + (d.capital_budget || 0) + (d.one_time_appropriations || 0);
    const programs = programTotals(d);

    // The budget bill sometimes prints a DIFFERENT department as the one
    // spending a program's dollars than the department the program itself
    // belongs to — most often capital construction that AGS builds on behalf
    // of another department. departments.json groups programs by that
    // spending ("expending") agency, so a program here can carry a
    // program_id prefix that doesn't match this department's own code.
    const foreign = programs.filter(p => p.id.slice(0, 3).toUpperCase() !== d.code);
    const note = foreign.length ? `Note: ${foreign.length === 1
        ? `One program below (${foreign[0].id}) belongs`
        : `${foreign.length} programs below (${foreign.map(p => p.id).join(', ')}) belong`}
        to another department, but the budget bill names ${d.code} as the agency spending its money —
        commonly capital construction one department builds on another's behalf. Amounts here reflect
        the bill's own attribution, not the department the project ultimately serves.` : '';

    const funds = Object.entries(d.fund_breakdown || {}).map(([fund, amount]) => ({ name: fund, fund, amount }));
    return {
        total, programs, funds, note,
        programTable: moneyTable(programs.map(p => ({
            ...p, name: escapeHtml(displayName(p.name)), code: p.id, attrs: ` data-program="${p.id}" tabindex="-1"`,
            extra: shareBar([['operating', p.op], ['capital', p.cap]], programs[0].total) + `<span class="share-note">${escapeHtml(sharePct(p.total, total))} of dept</span>`,
        })), { first: 'Program', last: 'Total', cols: [{ label: '', cls: 'extra-cell', show: (r) => r.extra }, ...budgetCols(programs)] }),
        fundTable: barList(funds, total),
    };
}

window.departmentDetailPage = async function (params) {
    const deptId = params?.id;
    if (!deptId) return window.notFoundPage();

    const dept = departmentsData.find(d => d.id === deptId);
    if (!dept) return window.notFoundPage();

    // The department's series runs FY2016–FY2027; without one there is no year
    // to pick, and the page shows FY2026 alone.
    const series = (historicalTrendsData?.by_department || []).find(d => d.dept_code === dept.code)?.series;

    // The department's block from By Department, opened: its name and figures on
    // the green, then its programs drawn to scale
    const [first, rest] = cutFirst(dept.description || '');
    return `
        <section class="department-detail">
            ${band(`<a href="#/enacted" class="back-button" id="dept-back">← Back to By Department</a>${Place.button}`,
                `${officeName(placeName(dept.name))} <span class="dept-code">(${dept.code})</span>`, series, dept.name.length > 38, linkedYear(series))}
            <div class="blocks-area" id="dept-blocks-area" hidden>
                <div class="blocks" id="dept-blocks"></div>
                <div class="block-tip" hidden></div>
            </div>
            <p class="blocks-note" id="dept-fy-help"></p>

            ${first && opening(first, rest && `<p>${rest}</p>`)}
            ${dept.code === 'EDN' ? `
            <p class="page-link"><a href="#/school-food-service">School Food Service — Revenues vs. Expenditures →</a>
                Cash-basis revenues, expenditures &amp; net by fund, FY2021–FY2025</p>` : ''}
            ${/^(CCH|CO[HKM])$/.test(dept.code) ? '' : `
            <p class="page-link"><a href="#/fy2028-29?dept=${dept.code}">The Governor’s FY2028–29 request for this department →</a>
                <span id="dept-request">Operating budget</span></p>`}

            <div class="chart-pair">
                ${series ? `
                <section class="chart-section">
                    <h3>Funding History · FY${series[0].fy}–FY${series[series.length - 1].fy}</h3>
                    <p>Combined operating + capital appropriations across each biennial budget act.</p>
                    <div class="chart-box">${dollarSwitch(historicalTrendsData.metadata.base_fy)}<canvas id="dept-history-chart" role="img" aria-label="This department’s operating and capital appropriations by fiscal year"></canvas></div>
                </section>` : ''}
                <section class="chart-section">
                    <h3>Fund Type Breakdown</h3>
                    <p id="dept-fund-sub"></p>
                    <div id="dept-funds"></div>
                </section>
            </div>

            <section class="programs-section">
                <div class="controls-bar">
                    <h3>Programs <span class="programs-count" id="dept-programs-count"></span></h3>
                    <button class="action-link export-btn" id="export-programs">Export CSV</button>
                </div>
                <p class="page-note" id="dept-programs-note"></p>
                <div id="dept-programs"></div>
            </section>
        </section>`;
};

window.initDepartmentDetailPage = async function () {
    const deptId = window.location.hash.split('?')[0].split('/').pop();
    const dept = departmentsData.find(d => d.id === deptId);
    if (!dept) return;
    const series = (historicalTrendsData?.by_department || []).find(d => d.dept_code === dept.code)?.series || [];

    // This department in the enacted supplemental (Act 175), which covers FY2026
    // and FY2027. Earlier years have totals only, so program and fund detail
    // stays at FY2026 for them.
    const enacted = (fy) => (byDeptDatasets[String(fy)] || []).find(d => d.code === dept.code) || null;

    // The programs on screen: the year picked, or FY2026 for a year with totals only
    document.getElementById('export-programs')?.addEventListener('click', () => {
        const fy = enacted(selectedFy) ? selectedFy : 2026;
        const rows = ((enacted(fy) || dept).programs || []).map(p => ({
            fiscal_year: fy, program_id: p.program_id, program_name: p.program_name,
            section: p.section, fund_type: p.fund_type,
            fund_category: p.fund_category, amount: p.amount,
            positions: p.positions || '',
        }));
        downloadCSV(rows, `${deptId}_programs_fy${fy}.csv`);
    });

    // ---- Programs in blocks ------------------------------------------------
    // Only for years with program detail, and more than one program to compare.
    // A block goes to its program's row in the table.
    const area = document.getElementById('dept-blocks-area'), table = document.getElementById('dept-programs');
    const ownName = `${placeName(dept.name)}, `; // starts most of the University's program names
    let blockRows = [];
    const drawPrograms = initBlocks(document.getElementById('dept-blocks'), () => blockRows);
    const showBlocks = (detail) => {
        blockRows = !detail || detail.programs.length < 2 ? [] : detail.programs.map(p => {
            const name = displayName(p.name);
            return { code: p.id, name: name.replace(ownName, ''), total: p.total, cap: p.cap, pick: true, parts: totalsBy(p.lines, 'fund_category'), tip: [
                name, `${fmtAmount(p.total)} · ${sharePct(p.total, detail.total)} of dept`,
                [p.op && `Operating ${fmtAmount(p.op)}`, p.cap && `Capital ${fmtAmount(p.cap)}`].filter(Boolean).join(' · '),
                ...(p.pos ? [`${fmtCount(p.pos)} positions`] : []),
            ] };
        });
        area.hidden = !blockRows.length;
        drawPrograms();
    };
    area.addEventListener('click', (e) => {
        goToProgram(e.target.closest('.block')?.dataset.code,
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
    });
    const goToProgram = (id, behavior) => {
        const row = [...table.querySelectorAll('[data-program]')].find(r => r.dataset.program === id);
        if (!row) return;
        table.querySelector('.is-target')?.classList.remove('is-target');
        row.classList.add('is-target');
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'center', behavior });
    };

    const set = (id, text, prop = 'textContent') => { document.getElementById(id)[prop] = text; };
    const render = (fy) => {
        const now = enacted(fy), past = series.find(s => s.fy === fy);
        const base = 'FY2026 · Act 175';

        // Figures: the year picked
        const row = now ? { total: deptDetail(now).total, op: now.operating_budget, cap: now.capital_budget, pos: now.positions }
            : past ? { total: past.nominal, op: past.operating_nominal, cap: past.capital_nominal }
            : { total: deptDetail(dept).total, op: dept.operating_budget, cap: dept.capital_budget, pos: dept.positions };
        fillBand(now ? `FY${fy} · Act 175` : `FY${fy}`, row);

        // Funds and programs
        const detail = deptDetail(now || enacted(2026) || dept), n = detail.funds.length;
        showBlocks(now && detail);
        set('dept-fy-help', blockRows.length ? 'The shades inside a block are its funds.' : now || !past ? ''
            : `FY${fy} totals from the corresponding biennial appropriations act. Program and fund detail below reflect ${base}.`);
        set('dept-fund-sub', `Where ${dept.code}'s ${now ? `FY${fy} · Act 175` : base} budget comes from. ${n} fund type${n === 1 ? '' : 's'}.`);
        set('dept-funds', detail.fundTable, 'innerHTML');
        set('dept-programs-count', detail.programs.length);
        set('dept-programs-note', detail.note);
        set('dept-programs', detail.programTable, 'innerHTML');
    };

    // ---- Funding history ---------------------------------------------------
    const canvas = document.getElementById('dept-history-chart');
    let chart = null, dollars = linkedDollars(), selectedFy = linkedYear(series);
    // The way back leads to the year being read
    const backLink = () => { document.getElementById('dept-back').href = `#/enacted${selectedFy === 2026 ? '' : `?fy=${selectedFy % 100}`}`; };
    const keepPlace = () => {
        backLink();
        Place.set({ fy: selectedFy !== 2026 && selectedFy % 100, dollars: dollars === 'real' && dollars });
    };
    const renderChart = () => {
        if (!canvas || typeof Chart === 'undefined') return;
        chart?.destroy();
        const layers = [{ label: 'Operating', data: series.map(s => s[`operating_${dollars}`]), color: CHART_COLORS.operating }];
        const capital = series.map(s => s[`capital_${dollars}`]);
        if (capital.some(v => v > 0)) layers.push({ label: 'Capital', data: capital, color: CHART_COLORS.capital });
        const money = (billions, millions) => (v) => Math.abs(v) >= 1e9 ? `$${(v / 1e9).toFixed(billions)}B` : `$${(v / 1e6).toFixed(millions)}M`;
        const largest = Math.max(...series.map(s => s[dollars]));
        chart = stackedYears(canvas, series.map(s => `FY${s.fy}`), layers, {
            money: money(2, 0), axis: money(1, largest < 1e7 ? 1 : 0), marked: series.findIndex(s => s.fy === selectedFy),
            axisTitle: dollars === 'real' ? `Constant FY${historicalTrendsData.metadata.base_fy} dollars` : 'Nominal dollars',
            onPick: (i) => pickYear(series[i].fy),
        });
    };
    initTextSwitch('dollar-switch', (mode) => { dollars = mode; renderChart(); keepPlace(); });
    initYearBars((fy) => { selectedFy = fy; render(fy); renderChart(); keepPlace(); });
    render(selectedFy);
    renderChart();
    backLink();
    // The Governor's request for the same department. Its file is large, so the page
    // does not wait for it.
    const request = document.getElementById('dept-request');
    if (request) window.loadExecRequest().then(({ data: { rows, programs } }) => {
        const own = rows.filter(([id, section]) => section === 'O' && programs[id].dept === dept.code);
        const [fy27, fy28, fy29] = [3, 4, 5].map(i => own.reduce((s, r) => s + r[i], 0));
        // The request moves a few programs between departments (BED, AGS); its FY2027
        // would then disagree with the total on this page, so it is left out
        const same = Math.abs(fy27 - (enacted(2027)?.operating_budget || 0)) < 5e5;
        request.textContent = `Operating budget: ${fmtAmount(fy28)} in FY2028 and ${fmtAmount(fy29)} in FY2029${same ? `, next to ${fmtAmount(fy27)} enacted for FY2027` : ''}`;
    }).catch(() => {});
    // A link to one program, from Search. Coming Back, the reader's own place wins.
    const program = Place.query().get('program');
    if (program && history.state?.y == null) setTimeout(() => goToProgram(program, 'auto'), 0);
};

// ---------------------------------------------------------------------------
// Search / Filter Page
// ---------------------------------------------------------------------------

// A program's line in the budget, as Search and the FY comparison list it
const budgetLine = (r, q = '') => {
    const id = r.program_id || '';
    return {
        ...r, name: highlight(displayName(r.program_name), q), section: escapeHtml(r.section),
        code: `<a href="#/department/${id.slice(0, 3).toLowerCase()}">${highlight(id, q)}</a>`,
        fund: r.fund_category ? `<span class="fund-chip" data-fund-cat="${escapeHtml(r.fund_category)}">${escapeHtml(r.fund_category)}</span>` : '',
    };
};

window.searchPage = async function () {
    if (!programsData.length) await window.loadPrograms();
    const options = (all, valueOf) => [['', all], ...[...new Set(programsData.map(valueOf))].filter(Boolean).sort().map(v => [v, v])];

    return `
        <section class="search-page">
            <div class="page-top"><a href="#/" class="back-button">← Home</a></div>
            <h2>Search &amp; Filter Programs</h2>
            <div class="tool-row">
                <input type="text" id="search-input" class="search-inline" placeholder="Search by program name or ID..." aria-label="Search by program name or ID">
                ${toolSelect('filter-fund', 'Fund type', options('All Fund Types', p => p.fund_category))}
                ${toolSelect('filter-section', 'Section', options('All Sections', p => p.section))}
                ${toolSelect('filter-dept', 'Department', options('All Departments', p => p.program_id?.slice(0, 3)))}
                <button class="action-link export-btn" id="export-search">Export Results</button>
            </div>
            <p class="tool-count" id="search-summary"></p>
            <div id="search-results"></div>
        </section>`;
};

window.initSearchPage = async function () {
    const value = (id) => document.getElementById(id).value;
    let filtered = programsData;
    const render = () => {
        const q = searchable(value('search-input').trim()), fund = value('filter-fund'), sec = value('filter-section'), dept = value('filter-dept');
        filtered = programsData.filter(p =>
            (!q || searchable(p.program_name).includes(q) || searchable(p.program_id).includes(q))
            && (!fund || p.fund_category === fund) && (!sec || p.section === sec) && (!dept || p.program_id?.startsWith(dept)))
            .sort((a, b) => (b.amount || 0) - (a.amount || 0));

        document.getElementById('search-summary').innerHTML =
            `<strong>${filtered.length}</strong> results — Total: <strong>${fmtAmount(filtered.reduce((s, p) => s + (p.amount || 0), 0))}</strong>`;
        document.getElementById('search-results').innerHTML = moneyTable(filtered.slice(0, 200).map(p => ({ ...budgetLine(p, q), amount: fmtAmount(p.amount || 0) })), {
            first: 'Program', last: 'Amount',
            cols: [textCol('section', 'Section'), textCol('fund', 'Fund'), { ...moneyCol('positions', 'Positions', fmtCount), line: (r) => r.positions ? `${fmtCount(r.positions)} positions` : '' }],
        }) + (filtered.length > 200 ? `<p class="muted">Showing top 200 of ${filtered.length} results</p>` : '');
    };
    ['search-input', 'filter-fund', 'filter-section', 'filter-dept'].forEach(id => document.getElementById(id).addEventListener('input', render));

    document.getElementById('export-search').addEventListener('click', () => {
        const rows = filtered.map(p => ({
            program_id: p.program_id, program_name: p.program_name,
            section: p.section, fund_type: p.fund_type,
            fund_category: p.fund_category, amount: p.amount,
            positions: p.positions || '',
        }));
        downloadCSV(rows, 'budget_search_results.csv');
    });

    render();
};

// ---------------------------------------------------------------------------
// FY Comparison Page
// ---------------------------------------------------------------------------

window.comparePage = async function () {
    if (!fyComparisonData.length) await window.loadFYComparison();

    return `
        <section class="fy-compare-page">
            <div class="page-top"><a href="#/enacted" class="back-button">← Back to By Department</a></div>
            <h2>FY2026 vs FY2027 Comparison</h2>
            <div class="tool-row">
                ${toolSelect('compare-filter', 'Changes to show', [['all', 'All Changes'], ['increases', 'Increases Only'], ['decreases', 'Decreases Only'], ['new', 'New in FY2027'], ['removed', 'Removed in FY2027']])}
                ${toolSelect('compare-section', 'Section', [['', 'All Sections'], ['Operating', 'Operating'], ['Capital Improvement', 'Capital Improvement']])}
                <button class="action-link export-btn" id="export-compare">Export CSV</button>
            </div>
            <p class="tool-count" id="compare-summary"></p>
            <div id="compare-results"></div>
        </section>`;
};

window.initComparePage = async function () {
    let data = fyComparisonData;
    const keep = {
        all: () => true,
        increases: (r) => r.delta > 0,
        decreases: (r) => r.delta < 0,
        new: (r) => !r.amount_fy2026 && r.amount_fy2027 > 0,
        removed: (r) => r.amount_fy2026 > 0 && !r.amount_fy2027,
    };
    const render = () => {
        const sec = document.getElementById('compare-section').value;
        data = fyComparisonData.filter(r => (!sec || r.section === sec) && keep[document.getElementById('compare-filter').value](r))
            .sort((a, b) => (a.delta || 0) - (b.delta || 0));

        document.getElementById('compare-summary').innerHTML =
            `<strong>${data.length}</strong> line items — Net change: <strong>${fmtChange(data.reduce((s, r) => s + (r.delta || 0), 0))}</strong>`;
        document.getElementById('compare-results').innerHTML = moneyTable(data.slice(0, 200).map(r => {
            const delta = r.delta || 0, cls = delta > 0 ? 'positive' : delta < 0 ? 'negative' : '';
            return {
                ...budgetLine(r), amount: `<span class="${cls}">${fmtChange(delta)}</span>`,
                note: `<span class="change-pct">${r.pct_change != null ? fmtPct(r.pct_change) : '—'}</span>`,
            };
        }), {
            first: 'Program', last: 'Change',
            cols: [textCol('section', 'Section'), textCol('fund', 'Fund'), moneyCol('amount_fy2026', 'FY2026'), moneyCol('amount_fy2027', 'FY2027')],
        }) + (data.length > 200 ? `<p class="muted">Showing top 200 of ${data.length}</p>` : '');
    };
    ['compare-filter', 'compare-section'].forEach(id => document.getElementById(id).addEventListener('change', render));

    document.getElementById('export-compare').addEventListener('click', () => {
        const rows = data.map(r => ({
            program_id: r.program_id, program_name: r.program_name,
            section: r.section, fund_type: r.fund_type, fund_category: r.fund_category,
            amount_fy2026: r.amount_fy2026, amount_fy2027: r.amount_fy2027,
            delta: r.delta, pct_change: r.pct_change,
        }));
        downloadCSV(rows, 'fy2026_vs_fy2027_comparison.csv');
    });

    render();
};

// ---------------------------------------------------------------------------
// Historical Trends — 10 years of biennial budget acts, inflation-adjusted
// ---------------------------------------------------------------------------

window.historicalTrendsPage = async function () {
    if (!historicalTrendsData) {
        return `
            <section class="historical-page">
                <div class="error-message">
                    <h2>Historical data unavailable</h2>
                    <p>The <code>historical_trends.json</code> file could not be loaded. Try refreshing the page.</p>
                </div>
            </section>`;
    }

    const meta = historicalTrendsData.metadata;
    const totals = historicalTrendsData.totals_by_fy;
    const fyMin = meta.fy_range[0];
    const fyMax = meta.fy_range[1];
    const baseFy = meta.base_fy;
    const projected = (meta.projected_fys || []);
    const projectedNote = projected.length
        ? `<span class="hist-meta-note">FY${projected.join(', FY')} CPI projected from recent trend.</span>`
        : '';
    const billNotesHtml = (meta.bill_notes || []).map(n =>
        `<li><strong>${n.session}:</strong> ${n.note}</li>`
    ).join('');

    // Act cards, chronological.  Most sessions contribute one card; 2019
    // contributes two (HB2 operating + HB1259 capital) since the biennium
    // was enacted as two separate bills.
    const uniqueSessions = new Set(meta.acts.map(a => a.session)).size;
    const scopeLabel = (scope) => {
        if (scope === 'operating') return 'Operating';
        if (scope === 'capital')   return 'CIP';
        return '';  // combined — no badge
    };
    const actCardsHtml = meta.acts.map(a => {
        const badge = scopeLabel(a.scope);
        const badgeHtml = badge ? `<span class="hist-act-scope">${badge}</span>` : '';
        return `
        <a class="hist-act-card" href="${a.source_url}" target="_blank" rel="noopener" title="${a.act}">
            <span class="hist-act-year">${a.session}</span>
            <span class="hist-act-bill">${a.bill}${badgeHtml}</span>
            <span class="hist-act-fy">FY${a.fy_covered[0]}–${String(a.fy_covered[1]).slice(-2)}</span>
        </a>`;
    }).join('');

    return `
        <section class="historical-page">
            <header class="hist-hero">
                <h2>10 Years of Hawaiʻi's Budget</h2>
                <p class="hist-lead">
                    ${uniqueSessions} biennial appropriations, FY${fyMin}–FY${fyMax}.
                    Toggle <strong>Real (FY${baseFy} $)</strong> to see budget growth net of inflation.
                </p>
                <div class="hist-meta">
                    <span><strong>Source:</strong> ${meta.acts.length} acts across ${uniqueSessions} biennia (CD1, as passed by the Legislature)</span>
                    <span><strong>Inflation index:</strong> ${meta.cpi_source}</span>
                    ${projectedNote}
                </div>
            </header>

            <div class="hist-acts">
                ${actCardsHtml}
            </div>

            <div class="hist-controls">
                <div class="hist-toggle" role="tablist" aria-label="Display mode">
                    <button id="hist-mode-nominal" class="hist-toggle-btn active" data-mode="nominal" type="button">Nominal $</button>
                    <button id="hist-mode-real" class="hist-toggle-btn" data-mode="real" type="button">Real (FY${baseFy} $)</button>
                </div>
                <button id="hist-export-btn" class="hist-export-btn" type="button">Export CSV</button>
            </div>

            <div class="hist-section">
                <h3>Total Appropriations by Fiscal Year</h3>
                <p class="hist-section-sub">Operating + Capital Improvement combined.</p>
                <div class="hist-chart-wrap">
                    <canvas id="hist-totals-chart"></canvas>
                </div>
            </div>

            <div class="hist-section">
                <h3>Composition by Fund Source</h3>
                <p class="hist-section-sub">General Fund vs Special, Federal, Bonds, and other sources.</p>
                <div class="hist-chart-wrap">
                    <canvas id="hist-funds-chart"></canvas>
                </div>
            </div>

            <div class="hist-section">
                <h3>By Department</h3>
                <p class="hist-section-sub">Pick a department to see its 10-year trajectory.</p>
                <div class="hist-dept-controls">
                    <label for="hist-dept-select">Department:</label>
                    <select id="hist-dept-select"></select>
                </div>
                <div class="hist-chart-wrap">
                    <canvas id="hist-dept-chart"></canvas>
                </div>
            </div>

            <div class="hist-section">
                <h3>Year-by-Year Detail</h3>
                <p class="hist-section-sub">Nominal and real-dollar totals with year-over-year change in real dollars.</p>
                <div class="hist-table-wrap">
                    <table class="hist-table">
                        <thead>
                            <tr>
                                <th>Fiscal Year</th>
                                <th class="num">Operating</th>
                                <th class="num">Capital</th>
                                <th class="num">Total (nominal)</th>
                                <th class="num">Total (real, FY${baseFy} $)</th>
                                <th class="num">YoY (real)</th>
                            </tr>
                        </thead>
                        <tbody id="hist-table-body"></tbody>
                    </table>
                </div>
            </div>

            ${billNotesHtml ? `
            <div class="hist-section hist-notes">
                <h4>Coverage notes</h4>
                <ul>${billNotesHtml}</ul>
                <p class="hist-footnote">${meta.notes}</p>
            </div>` : `
            <p class="hist-footnote">${meta.notes}</p>`}
        </section>`;
};

window.initHistoricalTrendsPage = async function () {
    if (!historicalTrendsData) return;

    const data = historicalTrendsData;
    const totals = data.totals_by_fy;
    const baseFy = data.metadata.base_fy;
    const fyLabels = totals.map(t => `FY${t.fy}`);
    const fys = totals.map(t => t.fy);

    let mode = 'nominal';        // 'nominal' | 'real'
    let selectedDept = (data.by_department[0] || {}).dept_code || '';

    let totalsChart = null;
    let fundsChart = null;
    let deptChart = null;

    // Helpers: pull series data based on current mode
    const pickAmount = (entry) => mode === 'real' ? entry.real : entry.nominal;
    const totalKey = () => mode === 'real' ? 'total_real' : 'total_nominal';
    const opKey = () => mode === 'real' ? 'operating_real' : 'operating_nominal';
    const capKey = () => mode === 'real' ? 'capital_real' : 'capital_nominal';

    const fmtBillions = (v) => `$${(v / 1e9).toFixed(2)}B`;

    // Soft palette consistent with the rest of the dashboard
    const palette = [
        '#5a7b68', '#a08e58', '#7d97a3', '#b07560', '#8b6c8e',
        '#6f8d70', '#c2924a', '#5e7d96', '#a87575', '#8b8158',
        '#789689', '#a39378', '#7e93a8', '#b58472', '#928298',
    ];

    // ─── Totals chart (line) ───────────────────────────────────────────
    const renderTotalsChart = () => {
        const canvas = document.getElementById('hist-totals-chart');
        if (!canvas) return;
        if (totalsChart) totalsChart.destroy();

        totalsChart = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: fyLabels,
                datasets: [
                    {
                        label: 'Operating',
                        data: totals.map(t => t[opKey()]),
                        borderColor: '#5a7b68',
                        backgroundColor: 'rgba(90, 123, 104, 0.15)',
                        tension: 0.25,
                        fill: false,
                        borderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 6,
                    },
                    {
                        label: 'Capital Improvement',
                        data: totals.map(t => t[capKey()]),
                        borderColor: '#a08e58',
                        backgroundColor: 'rgba(160, 142, 88, 0.15)',
                        tension: 0.25,
                        fill: false,
                        borderWidth: 2,
                        pointRadius: 4,
                        pointHoverRadius: 6,
                    },
                    {
                        label: 'Total',
                        data: totals.map(t => t[totalKey()]),
                        borderColor: '#3d4a45',
                        backgroundColor: 'rgba(61, 74, 69, 0.10)',
                        tension: 0.25,
                        fill: false,
                        borderWidth: 3,
                        pointRadius: 5,
                        pointHoverRadius: 7,
                        borderDash: [],
                    },
                ],
            },
            options: {
                maintainAspectRatio: false,
                responsive: true,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: true, position: 'top' },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => `${ctx.dataset.label}: ${fmtBillions(ctx.parsed.y)}`,
                        },
                    },
                    datalabels: { display: false },
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { callback: (v) => `$${(v / 1e9).toFixed(0)}B` },
                        title: { display: true, text: mode === 'real' ? `Constant FY${baseFy} dollars` : 'Nominal dollars' },
                    },
                    x: { grid: { display: false } },
                },
            },
        });
    };

    // ─── Funds chart (stacked bar, top 6 fund categories) ──────────────
    const renderFundsChart = () => {
        const canvas = document.getElementById('hist-funds-chart');
        if (!canvas) return;
        if (fundsChart) fundsChart.destroy();

        const TOP_N = 6;
        const top = data.by_fund_category.slice(0, TOP_N);
        const rest = data.by_fund_category.slice(TOP_N);

        const datasets = top.map((f, i) => ({
            label: f.fund_category,
            data: fys.map(fy => {
                const e = f.series.find(s => s.fy === fy);
                return e ? pickAmount(e) : 0;
            }),
            backgroundColor: palette[i % palette.length],
            borderWidth: 0,
        }));

        if (rest.length) {
            const otherData = fys.map(fy => {
                let sum = 0;
                for (const f of rest) {
                    const e = f.series.find(s => s.fy === fy);
                    if (e) sum += pickAmount(e);
                }
                return sum;
            });
            if (otherData.some(v => v > 0)) {
                datasets.push({
                    label: 'Other',
                    data: otherData,
                    backgroundColor: '#c8c8c8',
                    borderWidth: 0,
                });
            }
        }

        fundsChart = new Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: { labels: fyLabels, datasets },
            options: {
                maintainAspectRatio: false,
                responsive: true,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: true, position: 'top' },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => `${ctx.dataset.label}: ${fmtBillions(ctx.parsed.y)}`,
                        },
                    },
                    datalabels: { display: false },
                },
                scales: {
                    x: { stacked: true, grid: { display: false } },
                    y: {
                        stacked: true,
                        beginAtZero: true,
                        ticks: { callback: (v) => `$${(v / 1e9).toFixed(0)}B` },
                    },
                },
            },
        });
    };

    // ─── Department chart (line) ───────────────────────────────────────
    const renderDeptChart = () => {
        const canvas = document.getElementById('hist-dept-chart');
        if (!canvas) return;
        if (deptChart) deptChart.destroy();

        const dept = data.by_department.find(d => d.dept_code === selectedDept);
        if (!dept) return;
        const seriesByFy = new Map(dept.series.map(s => [s.fy, s]));
        const dataPts = fys.map(fy => {
            const e = seriesByFy.get(fy);
            return e ? pickAmount(e) : null;
        });

        deptChart = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: fyLabels,
                datasets: [{
                    label: `${dept.dept_code} — ${dept.dept_name}`,
                    data: dataPts,
                    borderColor: '#5a7b68',
                    backgroundColor: 'rgba(90, 123, 104, 0.18)',
                    tension: 0.25,
                    fill: true,
                    borderWidth: 2.5,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    spanGaps: false,
                }],
            },
            options: {
                maintainAspectRatio: false,
                responsive: true,
                plugins: {
                    legend: { display: true, position: 'top' },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => fmtBillions(ctx.parsed.y),
                        },
                    },
                    datalabels: { display: false },
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { callback: (v) => `$${(v / 1e9).toFixed(2)}B` },
                    },
                    x: { grid: { display: false } },
                },
            },
        });
    };

    // ─── Detail table ─────────────────────────────────────────────────
    const renderTable = () => {
        const tbody = document.getElementById('hist-table-body');
        if (!tbody) return;
        const rows = totals.map((t, i) => {
            const prevReal = i > 0 ? totals[i - 1].total_real : null;
            const yoyReal = prevReal ? (t.total_real - prevReal) / prevReal * 100 : null;
            const yoyCls = yoyReal == null ? '' : (yoyReal > 0 ? 'positive' : yoyReal < 0 ? 'negative' : '');
            const yoyTxt = yoyReal == null ? '—' : `${yoyReal > 0 ? '+' : ''}${yoyReal.toFixed(1)}%`;
            return `
                <tr>
                    <td>FY${t.fy}</td>
                    <td class="num">${fmtBillions(t.operating_nominal)}</td>
                    <td class="num">${fmtBillions(t.capital_nominal)}</td>
                    <td class="num">${fmtBillions(t.total_nominal)}</td>
                    <td class="num">${fmtBillions(t.total_real)}</td>
                    <td class="num ${yoyCls}">${yoyTxt}</td>
                </tr>`;
        }).join('');
        tbody.innerHTML = rows;
    };

    // Populate department selector
    const sel = document.getElementById('hist-dept-select');
    if (sel) {
        sel.innerHTML = data.by_department.map(d =>
            `<option value="${d.dept_code}">${d.dept_code} — ${d.dept_name}</option>`
        ).join('');
        sel.value = selectedDept;
        sel.addEventListener('change', () => {
            selectedDept = sel.value;
            renderDeptChart();
        });
    }

    // Mode toggle
    const renderAll = () => {
        renderTotalsChart();
        renderFundsChart();
        renderDeptChart();
    };
    document.querySelectorAll('.hist-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const newMode = btn.dataset.mode;
            if (newMode === mode) return;
            mode = newMode;
            document.querySelectorAll('.hist-toggle-btn').forEach(b =>
                b.classList.toggle('active', b.dataset.mode === mode)
            );
            renderAll();
        });
    });

    // CSV export
    const exportBtn = document.getElementById('hist-export-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            const rows = totals.map(t => ({
                fiscal_year: t.fy,
                operating_nominal: Math.round(t.operating_nominal),
                operating_real: Math.round(t.operating_real),
                capital_nominal: Math.round(t.capital_nominal),
                capital_real: Math.round(t.capital_real),
                total_nominal: Math.round(t.total_nominal),
                total_real: Math.round(t.total_real),
                deflator: t.deflator,
            }));
            downloadCSV(rows, `hawaii_budget_history_FY${fys[0]}-FY${fys[fys.length - 1]}.csv`);
        });
    }

    renderAll();
    renderTable();
};

// ---------------------------------------------------------------------------
// About / Not Found
// ---------------------------------------------------------------------------

window.aboutPage = async function () {
    return `
        <section class="about-page">
            <h2>About This Tracker</h2>
            ${opening(`This dashboard tracks <strong>HB1800</strong>, Hawaiʻi's supplemental appropriations bill for the FY 2026–2027 biennium.`, `
            <p>It follows the bill from the Governor's request through the House Draft (HD1), Senate Draft (SD1), and Conference Draft (CD1) to show how proposed spending changed through the legislative process. On June 26, 2026 the Governor signed the bill into law as <strong>Act 175</strong> with no line-item vetoes, so the Enacted budget matches CD1.</p>
            <p>The <strong>By Department</strong> tab shows enacted appropriations by department across fiscal years 2016–2027. A year picker steps through each year's enacted budget; FY2026–27 reflect the enacted supplemental (<strong>Act 175</strong>, SLH 2026 — the same figures the HB1800 tab tracks), with full program-level detail. It provides the multi-year context for what HB1800 changed.</p>
            <p>The <strong>FY28–29</strong> tab shows the Governor's request for the next two fiscal years, released in December 2026, next to the enacted FY2027 budget. It is a proposal: the Legislature takes it up in the 2027 session.</p>`)}

            <section>
                <h3>What are HD1, CD1, and Enacted?</h3>
                <div><p><strong>HD1</strong> is the bill as amended by the House. <strong>SD1</strong> is the Senate's version. <strong>CD1</strong> is the Conference Committee's final version, passed by both chambers. <strong>Enacted</strong> is the bill as signed into law (Act 175, June 26, 2026) — the Governor signed CD1 without any line-item vetoes, so the enacted figures are identical to CD1. Comparing the stages reveals which programs gained or lost funding along the way.</p></div>
            </section>

            <section>
                <h3>Features</h3>
                <ul>
                    <li>HD1 vs CD1 draft comparison with Operating/Capital breakdown</li>
                    <li>Collapsible department grouping with fund-type detail tables</li>
                    <li>Multi-select filters for Section, Fund, and change type</li>
                    <li>Sortable columns and full-text search across programs</li>
                    <li>Export filtered data as CSV</li>
                </ul>
            </section>

            <section>
                <h3>Hawaiʻi's Budget Process</h3>
                <div><p>Hawaiʻi's budget bill is a <strong><a href="https://lrb.hawaii.gov/par/overview-of-the-legislative-process/the-budget-process/" target="_blank" rel="noopener">biennial process</a></strong>: the governor prepares a two-year executive budget, the Legislature reviews and amends it, and then it must pass both chambers and be signed into law. In odd-numbered years the governor submits the main budget for the next two fiscal years, and in even-numbered years a supplemental budget can adjust the current biennium.</p>

                <h4>How it starts</h4>
                <p>The process begins inside the executive branch, where state departments <a href="https://budget.hawaii.gov/budget/about-budget/general-budget-process-and-timetable/" target="_blank" rel="noopener">submit spending requests and the Department of Budget and Finance helps shape recommendations before the governor finalizes the proposal</a>. The governor is required to consider the Council on Revenues' forecasts when preparing the budget, because those forecasts help determine how much money the state expects to have.</p>

                <h4>What the Legislature does</h4>
                <p>Once the budget bill reaches the Legislature, it goes through committee hearings, amendments, and the normal lawmaking process. Like other bills, it must receive three readings in each house on separate days, and the House and Senate must agree on the final version before it can move forward.</p>

                <h4>Timing</h4>
                <p>Hawaiʻi's fiscal year runs from July 1 to June 30, and the governor must submit the main budget at least 30 days before the Legislature convenes in an odd-numbered year. The Legislature then works through hearings during session, and the final budget is usually completed near the end of the regular session in spring.</p>

                <h4>Final step</h4>
                <p>After the Legislature passes the bill, it goes to the governor for approval. If the governor signs it, it becomes law; if the governor vetoes it, the Legislature may try to override or revise it under the state's constitutional process.</p>

                <p class="about-summary"><strong>Departments request → the governor proposes → lawmakers revise → the governor signs or vetoes</strong></p></div>
            </section>

            <a href="#/" class="back-button">← Back to Home</a>
        </section>`;
};

window.notFoundPage = async function () {
    return `
        <section class="not-found-page">
            <h2>Page Not Found</h2>
            <p>The page you're looking for doesn't exist.</p>
            <a href="#/" class="back-button">← Back to Home</a>
        </section>`;
};

// ---------------------------------------------------------------------------
// Draft Comparison Data Loader
// ---------------------------------------------------------------------------

window.loadProjects = async function () {
    try {
        const [r26, r27, rGov, r26sd1, r27sd1] = await Promise.all([
            fetch('./js/projects_fy26.json?v=' + Date.now()).catch(() => null),
            fetch('./js/projects_fy27.json?v=' + Date.now()).catch(() => null),
            fetch('./js/governor_projects.json?v=' + Date.now()).catch(() => null),
            fetch('./js/projects_fy26_sd1.json?v=' + Date.now()).catch(() => null),
            fetch('./js/projects_fy27_sd1.json?v=' + Date.now()).catch(() => null),
        ]);
        if (r26 && r26.ok) projectsDataFY26 = await r26.json();
        if (r27 && r27.ok) projectsDataFY27 = await r27.json();
        if (rGov && rGov.ok) governorProjectsData = await rGov.json();
        if (r26sd1 && r26sd1.ok) projectsDataSD1FY26 = await r26sd1.json();
        if (r27sd1 && r27sd1.ok) projectsDataSD1FY27 = await r27sd1.json();
        return { fy26: projectsDataFY26, fy27: projectsDataFY27, gov: governorProjectsData };
    } catch (e) {
        console.warn('Projects data not available:', e.message);
        return null;
    }
};

// Merge amount_sd1 from the HD1→SD1 comparison into matching records of the
// HD1→CD1 comparison.  Match key uses the same identity columns the parser
// uses (program_id + dept + fund_type + fund_category + section + category).
// Records with no SD1 match keep amount_sd1 == null (rendered as em-dash).
function _mergeSD1Amounts(cdData, sdData) {
    if (!cdData || !cdData.comparisons || !sdData || !sdData.comparisons) return;
    const keyOf = r => [
        r.program_id || '', r.department_code || '', r.fund_type || '',
        r.fund_category || '', r.section || '', r.category || '',
    ].join('|');
    const sdMap = new Map();
    for (const r of sdData.comparisons) sdMap.set(keyOf(r), { amt: r.amount_sd1, pos: r.positions_sd1, posTemp: r.positions_temp_sd1 });
    for (const r of cdData.comparisons) {
        const v = sdMap.get(keyOf(r));
        if (v !== undefined) {
            r.amount_sd1 = v.amt;
            r.positions_sd1 = v.pos;
            r.positions_temp_sd1 = v.posTemp;
        }
    }
    // Append SD1-only records (programs SD1 changed that CD1 dropped or didn't touch)
    const cdKeys = new Set(cdData.comparisons.map(keyOf));
    for (const r of sdData.comparisons) {
        if (cdKeys.has(keyOf(r))) continue;
        cdData.comparisons.push({
            program_id: r.program_id, department_code: r.department_code,
            fund_type: r.fund_type, fund_category: r.fund_category,
            section: r.section, category: r.category,
            program_name: r.program_name, department_name: r.department_name,
            amount_hd1: r.amount_hd1, amount_sd1: r.amount_sd1, amount_cd1: null,
            positions_hd1: r.positions_hd1, positions_sd1: r.positions_sd1, positions_cd1: null,
            positions_temp_hd1: r.positions_temp_hd1, positions_temp_sd1: r.positions_temp_sd1, positions_temp_cd1: null,
            change: 0, pct_change: null, change_type: 'unchanged_in_cd1',
        });
    }
}

window.loadDraftComparison = async function () {
    try {
        const [r26, r27, r26sd1, r27sd1] = await Promise.all([
            fetch('./js/draft_comparison_fy26.json?v=' + Date.now()),
            fetch('./js/draft_comparison_fy27.json?v=' + Date.now()),
            fetch('./js/draft_comparison_fy26_sd1.json?v=' + Date.now()).catch(() => null),
            fetch('./js/draft_comparison_fy27_sd1.json?v=' + Date.now()).catch(() => null),
        ]);
        if (r26.ok) draftComparisonData = await r26.json();
        if (r27.ok) draftComparisonDataFY27 = await r27.json();
        if (r26sd1 && r26sd1.ok) draftComparisonDataSD1 = await r26sd1.json();
        if (r27sd1 && r27sd1.ok) draftComparisonDataSD1FY27 = await r27sd1.json();
        _mergeSD1Amounts(draftComparisonData, draftComparisonDataSD1);
        _mergeSD1Amounts(draftComparisonDataFY27, draftComparisonDataSD1FY27);
        return draftComparisonData;
    } catch (e) {
        console.warn('Draft comparison data not available:', e.message);
        return null;
    }
};

// Program purposes — short "Program Objective" text harvested from the
// Governor's Executive Budget PDFs (supplemental FY27 → biennial FY25-27 →
// biennial FY23-25 fallback).  Powers the hover tooltip on program-ID rows
// in the HB1800 draft-comparison table.
let programPurposesData = {};
window.loadProgramPurposes = async function () {
    try {
        const r = await fetch('./js/program_purposes.json?v=' + Date.now());
        if (r.ok) {
            const json = await r.json();
            programPurposesData = json.purposes || {};
        }
    } catch (e) {
        console.warn('Program purposes unavailable:', e.message);
    }
};

// Build the class + data-tooltip attributes for a program-ID element.
// Returns an empty string when no objective exists for the ID so the
// markup stays clean (no empty data-tooltip).  Normalizes whitespace in
// the ID (HB1800 uses "AGR122", some sources emit "AGR 122").
// Structure and display helpers for program-objective popovers.
// The raw text comes from program_purposes.json (Governor's budget PDFs).
// Three cases:
//   1. "To [verb]…" multi-sentence stack → each goal as a <li>
//   2. Long plain prose (3+ sentences, >280 chars) → sentence-split <li>s
//   3. Short / single sentence → plain <p>
function _structurePurposeText(text) {
    if (!text) return '';
    // Case 1: "To [verb]..." pattern — already the most common structure
    const toCount = (text.match(/(?:^|\.\s+)To\s+[a-z]/g) || []).length;
    if (toCount >= 2) {
        const parts = text.replace(/\.\s*$/, '').split(/\.\s+(?=To\b)/);
        return '<ul class="purpose-list">' +
            parts.map(p => `<li>${_escHtml(p.trim())}.</li>`).join('') +
            '</ul>';
    }
    // Case 2: Long prose — split on sentence boundaries into scannable bullets
    const sentences = (text.match(/[^.!?]+[.!?]+/g) || []).map(s => s.trim()).filter(Boolean);
    if (sentences.length >= 3 && text.length > 280) {
        return '<ul class="purpose-list">' +
            sentences.map(s => `<li>${_escHtml(s)}</li>`).join('') +
            '</ul>';
    }
    // Case 3: Short or single-sentence — paragraph is fine
    return `<p class="purpose-text">${_escHtml(text)}</p>`;
}

function _buildPurposePopoverHtml(el) {
    const raw = el.getAttribute('data-purpose') || '';
    if (!raw) return '';
    const programId   = el.getAttribute('data-purpose-id')   || el.textContent?.trim() || '';
    const programName = el.getAttribute('data-purpose-name') || '';
    // Flag truncated descriptions (JSON source caps around 500 chars)
    const isTruncated = raw.length >= 498 || !raw.match(/[.!?]\s*$/);
    const body = _structurePurposeText(raw);
    const header = `<div class="reason-pop-header purpose-pop-header">
        <strong>${_escHtml(programId)}</strong>
        <span class="reason-pop-prog-name">${_escHtml(displayName(programName))}</span>
    </div>`;
    const truncNote = isTruncated
        ? `<p class="purpose-truncated">See official budget documents for full text.</p>` : '';
    return `${header}<div class="reason-section reason-purpose">
        <div class="reason-chamber-label">Program Objective</div>
        ${body}${truncNote}
    </div>`;
}

function purposeTooltipAttrs(programId) {
    const key = String(programId || '').replace(/\s+/g, '');
    const rec = programPurposesData[key];
    if (!rec || !rec.objective) return '';
    const safe = rec.objective
        .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        .replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return ` class="has-purpose" data-purpose="${safe}" data-purpose-id="${_escAttr(key)}" tabindex="0"`;
}

// Build the full attribute block (`class="…" data-tooltip="…"`) for a
// row's change-cell explaining WHY the legislature changed the program's
// funding from the Governor's supplemental.  The change-cell `<td>`
// already carries `amount-cell ${cls}` (positive/negative tint), so the
// helper takes those base classes and emits a SINGLE merged `class`
// attribute — emitting two would let HTML drop the second silently and
// strip our hover hook.
//
// Sources are the HB1800 Senate worksheet (EXEC) and the SD-HD
// DISAGREE worksheet, parsed by `scripts/extract_worksheet_reasons.py`
// and merged into draft_comparison_fy*.json as `reason_sd_change` /
// `reason_hd_change`.  When both chambers' reasons exist we label them
// so the reader can tell whose decision drove which delta; the CSS
// uses `white-space: pre-line` to keep the line break between paragraphs.
// HTML-attribute escape (single helper used by all the popover data-* attrs
// below).  Single-quoted attrs are not in play, so escaping `&"<>` is enough.
function _escAttr(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// First sentence of a department description, for tight hover surfaces that can't
// hold the full paragraph (e.g. the homepage cards' .has-tooltip box). A few
// departments (PSD, LAW) open with reorg/creation history rather than what they
// do, so skip that opener to the next sentence. Returns '' for empty descriptions.
const _REORG_OPENER = /formerly|was renamed|authorized the creation|during the \d{4} session/i;
function deptSummary(description) {
    const text = String(description || '').trim();
    if (!text) return '';
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
    let first = sentences[0].trim();
    if (_REORG_OPENER.test(first) && sentences[1]) first = sentences[1].trim();
    return first;
}

// Pull the HD1 / SD1 amounts from either an aggregated `p` object (which
// uses `hd1` / `d2` summed fields) or a raw `r` row (which uses
// `amount_hd1` / `amount_sd1`).  Returns [hd, sd] — null when missing.
//
// Note: sd1Active is a closure variable scoped to initDraftComparePage and
// NOT accessible here.  We rely on the fact that when SD1 is toggled OFF,
// d2Key === hd1Key, so p.d2 === p.hd1 and the delta is 0 — correct behaviour
// (no divergence chip when we're only showing one draft column).
function _hdSdAmounts(row) {
    if (!row) return [null, null];
    const hd = row.hd1 != null ? row.hd1 : (row.amount_hd1 != null ? row.amount_hd1 : null);
    // Raw comparison rows carry amount_sd1 directly.  Aggregated `p` objects
    // carry the column sum in `d2` (which equals amount_sd1 totals when SD1
    // is active, or amount_hd1 totals when SD1 is toggled off → delta = 0).
    let sd = null;
    if (row.amount_cd1 != null) sd = row.amount_cd1;
    else if (row.amount_sd1 != null) sd = row.amount_sd1;
    else if (row.d2 != null) sd = row.d2;
    return [hd, sd];
}

// Cell attrs for the change cell.  Emits a `has-reason` class plus the
// data-* attrs the popover handler reads on hover.  The popover element
// is created on-demand by ensureReasonPopover() and shared across all
// cells (no per-cell DOM bloat).
function changeReasonCellAttrs(row, baseClass) {
    const base = baseClass ? ` class="${baseClass}"` : '';
    if (!row) return base;
    // Don't surface a reason tooltip when this fiscal year has no net
    // change — the worksheet reasons cover both FY26 and FY27 and can
    // otherwise leak onto rows where the delta is $0 for that year.
    if (!row.change || Math.abs(row.change) < 1) return base;
    const sd = row.reason_sd_change || '';
    const hd = row.reason_hd_change || '';
    if (!sd && !hd) return base;
    const [hdAmt, sdAmt] = _hdSdAmounts(row);
    const cls = `${baseClass ? baseClass + ' ' : ''}has-reason`;
    const attrs = [
        ` class="${cls}"`,
        ` data-reason-sd="${_escAttr(sd)}"`,
        ` data-reason-hd="${_escAttr(hd)}"`,
        ` data-program-id="${_escAttr(row.program_id || '')}"`,
        ` data-program-name="${_escAttr(row.program_name || '')}"`,
        hdAmt != null ? ` data-amt-hd="${hdAmt}"` : '',
        sdAmt != null ? ` data-amt-sd="${sdAmt}"` : '',
        ` tabindex="0"`,
    ];
    return attrs.join('');
}

// Inline HD↔SD divergence chip.  Returns `<span>` markup when the two
// chambers landed on different numbers for this row; empty string
// otherwise.  Reads HD/SD via _hdSdAmounts() so it works for both
// aggregated `p` and raw `r`.  Threshold of $1 absorbs floating-point
// noise without losing real divergences.
function divergenceChipHtml(row) {
    if (!row) return '';
    if (typeof sd1Active !== 'undefined' && !sd1Active) return '';
    const [hdAmt, sdAmt] = _hdSdAmounts(row);
    if (hdAmt == null || sdAmt == null) return '';
    const delta = sdAmt - hdAmt;
    if (Math.abs(delta) < 1) return '';
    const sign = delta > 0 ? '+' : '−';
    const abs = Math.abs(delta);
    let short;
    if (abs >= 1e9) short = `$${(abs / 1e9).toFixed(2)}B`;
    else if (abs >= 1e6) short = `$${(abs / 1e6).toFixed(2)}M`;
    else if (abs >= 1e3) short = `$${(abs / 1e3).toFixed(0)}K`;
    else short = `$${Math.round(abs).toLocaleString()}`;
    const dirClass = delta > 0 ? 'pos' : 'neg';
    const tipText = delta > 0
        ? `Conference added ${short} vs House`
        : `Conference cut ${short} vs House`;
    return ` <span class="hd-sd-pill ${dirClass}" title="${_escAttr(tipText)}">CD ${sign}${short} <span class="hd-sd-pill-meta">vs HD</span></span>`;
}

// ---------------------------------------------------------------------------
// Reason popover — formatted hover/focus card for change-cell tooltips.
// One shared element on the body; cells declare their content via data-*
// attrs on the cell.  Keeps DOM weight small even with hundreds of rows.
// ---------------------------------------------------------------------------

// Hawaii-government acronyms + short tokens worth keeping uppercase in the
// soft-cased reason text.  Worksheets are screamy ALL CAPS; lowercasing
// makes them readable, but program IDs and acronyms still need to pop.
const _REASON_ACRONYMS = new Set([
    'CIP', 'MOF', 'POS', 'FTP', 'FTS', 'FY', 'GO', 'GE', 'EA', 'HD', 'SD',
    'HMS', 'EDN', 'AGR', 'BED', 'TRN', 'LNR', 'UOH', 'DEF', 'PSD', 'AGS',
    'LBR', 'TAX', 'BUF', 'HRD', 'HTH', 'LAW', 'JUD', 'CCA', 'ATG', 'GOV',
    'LTG', 'OHA', 'SUB', 'COH', 'STA', 'DOH', 'DOE', 'DOT', 'DLNR'
]);

// Title-ish-case the screamy worksheet titles.  Goal: readable sentence
// case, but program IDs (3-letter prefix + 3–4 digits) and known
// acronyms stay uppercase.  Hawaii / Hawaiian get title-cased explicitly.
function _softCaseReason(text) {
    if (!text) return '';
    // Full lowercase first, then re-capitalize selectively.
    let out = text.toLowerCase();
    // Program IDs: XXX###[#] — always uppercase
    out = out.replace(/\b([a-z]{3}\d{3,4})\b/g, m => m.toUpperCase());
    // Known acronyms — case-insensitive, restore upper case
    out = out.replace(/\b([a-z]{2,5})\b/g, (m) => {
        const upper = m.toUpperCase();
        return _REASON_ACRONYMS.has(upper) ? upper : m;
    });
    // Hawaii / Hawaiian title-cased
    out = out.replace(/\bhawaii\b/g, 'Hawaii').replace(/\bhawaiian\b/g, 'Hawaiian');
    // Capitalize the very first letter
    out = out.charAt(0).toUpperCase() + out.slice(1);
    return out;
}

// Split the joined reason sentence ("ACTION ONE; ACTION TWO; ACTION THREE.")
// back into its constituent SEQ # actions.  The extractor joins with `; `
// and ends with `.`; we strip the trailing period and split.
function _bulletizeReason(text) {
    if (!text) return [];
    return text.replace(/\.\s*$/, '').split(/;\s+/).filter(s => s.trim());
}

// Compact short-form formatter used for chamber-amount badges in the
// popover.  Mirrors fmtHtml() output but returns plain text.
function _fmtShort(amount) {
    if (amount == null) return '$0';
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '−' : '';
    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(0)}K`;
    return `${sign}$${Math.round(abs).toLocaleString()}`;
}

// Lazily create the singleton popover element.  Detached body child so
// it can sit above any overflow-hidden ancestor without z-index fights.
function _ensureReasonPopover() {
    let pop = document.getElementById('reason-popover');
    if (pop) return pop;
    pop = document.createElement('div');
    pop.id = 'reason-popover';
    pop.className = 'reason-popover';
    pop.setAttribute('role', 'tooltip');
    pop.style.display = 'none';
    document.body.appendChild(pop);
    return pop;
}

// HTML escape for the popover body content (going into innerHTML).
function _escHtml(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Build the popover inner HTML for a given cell.  Reads data-* attrs;
// returns an empty string if neither chamber has reason text (caller
// suppresses the show in that case).
function _buildReasonPopoverHtml(cell) {
    const sd = cell.getAttribute('data-reason-sd') || '';
    const hd = cell.getAttribute('data-reason-hd') || '';
    if (!sd && !hd) return '';
    const programId = cell.getAttribute('data-program-id') || '';
    const programName = cell.getAttribute('data-program-name') || '';
    const hdAmt = parseFloat(cell.getAttribute('data-amt-hd'));
    const sdAmt = parseFloat(cell.getAttribute('data-amt-sd'));

    // Net delta vs the other chamber — resolves apparent contradictions like
    // "Reduce funds; Add funds" which just means a fund-source reallocation.
    // Show "+$1.1M vs HD" or "−$26.8M vs SD" so the reader can verify the
    // net result without doing the mental arithmetic across fund rows.
    const sdDelta = isFinite(sdAmt) && isFinite(hdAmt) ? sdAmt - hdAmt : NaN;
    const hdDelta = isFinite(hdAmt) && isFinite(sdAmt) ? hdAmt - sdAmt : NaN;
    const _signedFmt = (n) => (n > 0 ? '+' : '') + _fmtShort(n);

    const buildSection = (label, raw, amt, klass, delta) => {
        if (!raw) return '';
        const items = _bulletizeReason(raw)
            .map(p => `<li>${_escHtml(_softCaseReason(p))}.</li>`)
            .join('');
        const vsLabel = klass === 'cd1' ? 'vs HD' : 'vs CD';
        // Amount badge: show the chamber's total, plus a "net ±$X vs <other>"
        // suffix when there's a computable delta.  Resolves contradictions like
        // "Reduce funds; Add funds" (= fund reallocation, net may be near-zero).
        const amtBadge = isFinite(amt)
            ? `<span class="reason-amt">${_fmtShort(amt)}</span>` : '';
        const deltaChip = (isFinite(delta) && Math.abs(delta) >= 1)
            ? `<span class="reason-net ${delta >= 0 ? 'pos' : 'neg'}">${_signedFmt(delta)} ${vsLabel}</span>`
            : '';
        return `<div class="reason-section reason-${klass}">
            <div class="reason-chamber-label">${label}${amtBadge}${deltaChip}</div>
            <ul class="reason-list">${items}</ul>
        </div>`;
    };

    const header = programId
        ? `<div class="reason-pop-header">
             <strong>${_escHtml(programId)}</strong>
             <span class="reason-pop-prog-name">${_escHtml(displayName(programName))}</span>
           </div>` : '';

    const hdSection = buildSection('House', hd, hdAmt, 'house', hdDelta);
    const sdSection = buildSection('Conference', sd, sdAmt, 'cd1', sdDelta);
    // House on top when both — chronological order (House drafts first,
    // Senate amends).  When only one chamber has text, just show that one.
    return header + hdSection + sdSection;
}

// Build the Governor's-Message popover for a Gov's Request cell.  Reads the
// detail items + concurrence status (from extract_governor_message.py) off
// the cell's data-* attrs.  Mirrors the reason popover's card structure.
function _buildGovPopoverHtml(cell) {
    const detail = cell.getAttribute('data-gov') || '';
    if (!detail) return '';
    const title = cell.getAttribute('data-gov-title') || '';
    const programId = cell.getAttribute('data-program-id') || '';
    const programName = cell.getAttribute('data-program-name') || '';
    const items = _bulletizeReason(detail)
        .map(s => `<li>${_escHtml(_softCaseReason(s))}.</li>`).join('');
    const titleHtml = title
        ? `<p class="gov-pop-title">${_escHtml(_softCaseReason(title))}</p>` : '';
    const header = programId
        ? `<div class="reason-pop-header">
             <strong>${_escHtml(programId)}</strong>
             <span class="reason-pop-prog-name">${_escHtml(displayName(programName))}</span>
           </div>` : '';
    return `${header}<div class="reason-section reason-gov">
        <div class="reason-chamber-label">Governor's Request</div>
        ${titleHtml}<ul class="reason-list">${items}</ul>
    </div>`;
}

// Build the CD1 "crossed out" popover — the Governor's-Message items the
// Legislature declined to fund, rendered struck through.
function _buildGovCutPopoverHtml(cell) {
    const detail = cell.getAttribute('data-cut') || '';
    if (!detail) return '';
    const title = cell.getAttribute('data-cut-title') || '';
    const programId = cell.getAttribute('data-program-id') || '';
    const programName = cell.getAttribute('data-program-name') || '';
    const items = _bulletizeReason(detail)
        .map(s => `<li><s>${_escHtml(_softCaseReason(s))}.</s></li>`).join('');
    const titleHtml = title
        ? `<p class="gov-pop-title"><s>${_escHtml(_softCaseReason(title))}</s></p>` : '';
    const header = programId
        ? `<div class="reason-pop-header">
             <strong>${_escHtml(programId)}</strong>
             <span class="reason-pop-prog-name">${_escHtml(displayName(programName))}</span>
           </div>` : '';
    return `${header}<div class="reason-section reason-govcut">
        <div class="reason-chamber-label gov-cut-label">Crossed out in CD1</div>
        <p class="gov-cut-note">Requested by the Governor, not funded by the Legislature:</p>
        ${titleHtml}<ul class="reason-list gov-cut-list">${items}</ul>
    </div>`;
}

// Position the popover relative to the triggering cell.  Three-step
// fallback to keep tall popovers fully on-screen:
//   1. Try below-right of the cell.
//   2. If it overflows the bottom and there's more room above, flip up.
//   3. If it still overflows (popover is taller than the available
//      vertical slot), pin to the larger slot and let the popover's
//      max-height + overflow-y CSS rule scroll the content internally.
function _positionReasonPopover(pop, cell) {
    const r = cell.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Reset any prior pinned max-height so we measure the natural size.
    pop.style.maxHeight = '';
    pop.style.display = 'block';
    pop.style.visibility = 'hidden';
    pop.style.left = '0px';
    pop.style.top = '0px';
    const popRect = pop.getBoundingClientRect();
    const popH = popRect.height;
    const popW = popRect.width;

    // Horizontal: right-anchored, clamped to viewport.
    let left = r.right + window.scrollX - popW;
    if (left < window.scrollX + margin) left = r.left + window.scrollX;
    left = Math.max(window.scrollX + margin,
                    Math.min(left, window.scrollX + vw - popW - margin));

    // Vertical: prefer below the cell, but fall back to above when below
    // overflows.  If neither fits, anchor to whichever side has more room
    // and cap height so the popover scrolls instead of clipping.
    const spaceBelow = vh - r.bottom - margin;
    const spaceAbove = r.top - margin;
    const gap = 6;
    let top;
    if (popH + gap <= spaceBelow) {
        top = r.bottom + window.scrollY + gap;
    } else if (popH + gap <= spaceAbove) {
        top = r.top + window.scrollY - popH - gap;
    } else if (spaceBelow >= spaceAbove) {
        top = r.bottom + window.scrollY + gap;
        pop.style.maxHeight = `${Math.max(160, spaceBelow - gap)}px`;
    } else {
        const cap = Math.max(160, spaceAbove - gap);
        top = r.top + window.scrollY - cap - gap;
        pop.style.maxHeight = `${cap}px`;
    }

    pop.style.left = `${left}px`;
    pop.style.top  = `${top}px`;
    pop.style.visibility = 'visible';
}

// One-time wire-up of delegated hover/focus handlers.  Idempotent: a
// flag on the body avoids double-binding when the page re-renders.
function initReasonPopoverHandlers() {
    if (document.body.dataset.reasonPopBound === '1') return;
    document.body.dataset.reasonPopBound = '1';
    const pop = _ensureReasonPopover();
    let activeCell = null;
    let hideTimer = null;

    // Find the nearest triggering element — either a change-reason cell
    // or a program-objective ID.  Both share the same popover element.
    const _triggerEl = (target) =>
        target.closest('.has-reason') || target.closest('.has-purpose')
        || target.closest('.has-gov') || target.closest('.has-govcut');

    const show = (cell) => {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
        if (activeCell === cell) return;
        const html = cell.classList.contains('has-purpose')
            ? _buildPurposePopoverHtml(cell)
            : cell.classList.contains('has-govcut')
                ? _buildGovCutPopoverHtml(cell)
                : cell.classList.contains('has-gov')
                    ? _buildGovPopoverHtml(cell)
                    : _buildReasonPopoverHtml(cell);
        if (!html) return;
        // Tag popover type so CSS can style accordingly
        pop.dataset.popType = cell.classList.contains('has-purpose') ? 'purpose'
            : cell.classList.contains('has-govcut') ? 'govcut'
            : cell.classList.contains('has-gov') ? 'gov' : 'reason';
        activeCell = cell;
        pop.innerHTML = html;
        _positionReasonPopover(pop, cell);
    };
    const hideSoon = () => {
        hideTimer = setTimeout(() => {
            pop.style.display = 'none';
            activeCell = null;
        }, 80);  // small grace so the user can move into the popover itself
    };
    const cancelHide = () => {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    };

    document.addEventListener('mouseover', (e) => {
        const cell = _triggerEl(e.target);
        if (cell) show(cell);
        else if (e.target.closest('#reason-popover')) cancelHide();
    });
    document.addEventListener('mouseout', (e) => {
        const cell = _triggerEl(e.target);
        if (cell && !cell.contains(e.relatedTarget) && !pop.contains(e.relatedTarget)) {
            hideSoon();
        } else if (e.target.closest('#reason-popover') &&
                   !pop.contains(e.relatedTarget) &&
                   (!activeCell || !activeCell.contains(e.relatedTarget))) {
            hideSoon();
        }
    });
    document.addEventListener('focusin', (e) => {
        const cell = _triggerEl(e.target);
        if (cell) show(cell);
    });
    document.addEventListener('focusout', (e) => {
        const cell = _triggerEl(e.target);
        if (cell && !cell.contains(e.relatedTarget)) hideSoon();
    });
    // Hide on scroll/resize — repositioning during scroll feels janky.
    window.addEventListener('scroll', () => {
        if (activeCell) { pop.style.display = 'none'; activeCell = null; }
    }, { passive: true });
    window.addEventListener('resize', () => {
        if (activeCell) { pop.style.display = 'none'; activeCell = null; }
    });
}

// ---------------------------------------------------------------------------
// Department Breakdown Hover Card
// ---------------------------------------------------------------------------

// Pieces of the breakdown card, shared by the program and project tables.
// `kind` is the bar color a section goes with: add, cut, add-moved, cut-moved.
const bdHeader = (code, name, desc = '') => `<div class="dept-bd-header">
        <span class="dept-chip">${_escHtml(code)}</span><span>${_escHtml(name)}</span>
    </div>${desc ? `<p class="dept-bd-desc">${_escHtml(desc)}</p>` : ''}`;
const bdSection = (label, kind, total, rows) => `<div class="dept-bd-section">
        <div class="dept-bd-section-head"><i class="${kind}"></i><span>${label}</span><span class="dept-bd-amt">${total}</span></div>
        ${rows}
    </div>`;
const bdRow = (id, name, amount, { attrs = '', dest = '', badge = '' } = {}) => `<div class="dept-bd-row"${attrs}>
        <span class="dept-bd-pid">${_escHtml(id)}</span>
        <span class="dept-bd-name">${_escHtml(name)}${badge}${dest ? ` <span class="dept-bd-dest">${_escHtml(dest)}</span>` : ''}</span>
        <span class="dept-bd-amt">${amount}</span>
    </div>`;
const bdNet = (amount, note = '') => `<div class="dept-bd-net">
        <span>Net Change${note ? ` <span class="dept-bd-dest">${note}</span>` : ''}</span><span class="dept-bd-amt">${amount}</span>
    </div>`;

// Build the inner HTML for the dept-level change breakdown card.
// Groups programs into Transfers / Increases / Reductions; skips unchanged.
// Pre-computed at render time and stored in data-dept-bd="..." so the card
// just reads the attribute on mouseenter — no runtime state lookup needed.
function buildDeptBreakdownHTML(deptCode, deptName, programs, splitProgramsMap) {
    const fmt = (v) => {
        const sign = v < 0 ? '−' : v > 0 ? '+' : '';
        const abs = Math.abs(v);
        if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
        if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
        if (abs >= 1e3) return `${sign}$${Math.round(abs / 1e3)}K`;
        return `${sign}$${abs.toLocaleString()}`;
    };
    const fmtAbs = (v) => {
        const a = Math.abs(v);
        if (a >= 1e9) return `$${(a / 1e9).toFixed(2)}B`;
        if (a >= 1e6) return `$${(a / 1e6).toFixed(2)}M`;
        if (a >= 1e3) return `$${Math.round(a / 1e3)}K`;
        return `$${a.toLocaleString()}`;
    };

    const transfers = [], increases = [], reductions = [];
    for (const p of programs) {
        if (!p.change) continue;
        if (p.isTransfer) transfers.push(p);
        else if (p.change > 0) increases.push(p);
        else reductions.push(p);
    }
    const byAbs = (a, b) => Math.abs(b.change) - Math.abs(a.change);
    transfers.sort(byAbs); increases.sort(byAbs); reductions.sort(byAbs);

    // Split transfers by direction so we can render two distinct sub-sections
    // (Moving OUT / Moving IN) instead of one mixed bucket.
    const transfersOut = transfers.filter(p => p.change < 0);
    const transfersIn  = transfers.filter(p => p.change > 0);

    // Group transfer rows by counterpart dept (via splitProgramsMap). The result
    // is an array of [counterpartLabel, programs[]] entries, sorted by gross size.
    const groupByCounterpart = (bucket) => {
        const groups = new Map();
        for (const p of bucket) {
            const sm = splitProgramsMap ? splitProgramsMap.get(p.program_id) : null;
            const counterparts = sm ? [...sm.keys()].filter(d => d !== deptCode) : [];
            const key = counterparts.length ? counterparts.join(', ') : '—';
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(p);
        }
        const entries = [...groups.entries()];
        entries.forEach(([, v]) => v.sort(byAbs));
        entries.sort((a, b) => {
            const sa = a[1].reduce((s, p) => s + Math.abs(p.change || 0), 0);
            const sb = b[1].reduce((s, p) => s + Math.abs(p.change || 0), 0);
            return sb - sa;
        });
        return entries;
    };

    // A click on a row jumps to the program in the main table (data-jump-*,
    // handled in initDeptBreakdownCardHandlers).
    const renderRow = (p, { hideDest } = {}) => {
        const splitMap = splitProgramsMap ? splitProgramsMap.get(p.program_id) : null;
        const dest = splitMap ? [...splitMap.keys()].filter(d => d !== deptCode) : [];
        const word = !p.isTransfer ? '' : p.change < 0 ? 'to ' : 'from ';
        return bdRow(p.program_id, displayName(p.program_name), fmt(p.change), {
            // Grouped transfer rows already have the department above them
            dest: hideDest || !dest.length ? '' : word + dest.join(', '),
            attrs: ` role="button" tabindex="0" data-jump-dept="${_escAttr(deptCode)}" data-jump-prog="${_escAttr(p.program_id)}" aria-label="Jump to ${_escAttr(p.program_id)} in the table"`,
        });
    };
    const sum = (bucket) => bucket.reduce((s, p) => s + (p.change || 0), 0);
    const changes = (label, kind, bucket) => bucket.length
        ? bdSection(label, kind, fmt(sum(bucket)), bucket.map(p => renderRow(p)).join('')) : '';
    // Moved money is grouped by the department at the other end
    const transfersBy = (label, kind, bucket, word) => bucket.length
        ? bdSection(label, kind, fmtAbs(sum(bucket)), groupByCounterpart(bucket).map(([other, progs]) =>
            `<div class="dept-bd-group"><span>${word} <strong>${_escHtml(other)}</strong></span>${
                progs.length > 1 ? `<span>${fmtAbs(sum(progs))} · ${progs.length} programs</span>` : ''}</div>`
            + progs.map(p => renderRow(p, { hideDest: true })).join('')).join('')) : '';

    // The department's description is the copy its own page shows; county
    // pass-throughs and a few departments have none.
    const desc = (departmentsData.find(d => d.code === deptCode) || {}).description || '';
    const body = changes('Increases', 'add', increases)
        + changes('Reductions', 'cut', reductions)
        + transfersBy('Moving out', 'cut-moved', transfersOut, 'to')
        + transfersBy('Moving in', 'add-moved', transfersIn, 'from');
    return bdHeader(deptCode, deptName, desc)
        + (body || '<p class="dept-bd-desc">No program-level changes</p>')
        + bdNet(fmt(sum(programs.filter(p => !p.isTransfer))), transfers.length ? 'apart from money moved' : '');
}

function _ensureDeptBreakdownCard() {
    let card = document.getElementById('dept-breakdown-card');
    if (card) return card;
    card = document.createElement('div');
    card.id = 'dept-breakdown-card';
    card.setAttribute('role', 'tooltip');
    card.style.display = 'none';
    document.body.appendChild(card);
    return card;
}

// One-time wire-up of delegated hover handlers for the dept change cell.
// Idempotent: a flag on the body prevents double-binding on re-renders.
// Card is interactive (no pointer-events: none) so users can scroll its
// internal contents — that's why hide is delayed and cancelled when the
// mouse moves into the card itself.
function initDeptBreakdownCardHandlers() {
    if (document.body.dataset.deptBdBound === '1') return;
    document.body.dataset.deptBdBound = '1';
    const card = _ensureDeptBreakdownCard();
    let activeCell = null;
    let hideTimer = null;

    const show = (cell) => {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
        if (activeCell === cell) return;
        activeCell = cell;
        card.innerHTML = cell.getAttribute('data-dept-bd') || '';
        // Reset scroll position to top whenever a new dept is shown
        card.scrollTop = 0;
        _positionReasonPopover(card, cell);
    };
    const hideSoon = () => {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            card.style.display = 'none';
            activeCell = null;
            hideTimer = null;
        }, 120);
    };
    const cancelHide = () => {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    };

    document.addEventListener('mouseover', (e) => {
        const cell = e.target.closest('[data-dept-bd]');
        if (cell) {
            show(cell);
        } else if (e.target.closest('#dept-breakdown-card')) {
            cancelHide();
        }
    });
    document.addEventListener('mouseout', (e) => {
        const cell = e.target.closest('[data-dept-bd]');
        const inCard = card.contains(e.relatedTarget);
        if (cell && !cell.contains(e.relatedTarget) && !inCard) {
            hideSoon();
        } else if (e.target.closest('#dept-breakdown-card') &&
                   !inCard &&
                   (!activeCell || !activeCell.contains(e.relatedTarget))) {
            hideSoon();
        }
    });

    // Click on a row inside the card → jump to the matching row in the main
    // table. The page-level handler (window._deptBdJumpToRow) lives in
    // initDraftComparePage's closure where it can mutate expandedDepts and
    // trigger render(). Keyboard (Enter/Space) gets the same treatment so the
    // tooltip is operable without a mouse.
    const tryJump = (target) => {
        const row = target?.closest?.('[data-jump-prog]');
        if (!row) return false;
        const dept = row.getAttribute('data-jump-dept');
        const prog = row.getAttribute('data-jump-prog');
        if (typeof window._deptBdJumpToRow !== 'function') return false;
        // Hide card BEFORE jumping so it doesn't follow scroll/render.
        card.style.display = 'none';
        activeCell = null;
        window._deptBdJumpToRow(dept, prog);
        return true;
    };
    card.addEventListener('click', (e) => {
        if (tryJump(e.target)) {
            e.preventDefault();
            e.stopPropagation();
        }
    });
    card.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (tryJump(e.target)) {
            e.preventDefault();
            e.stopPropagation();
        }
    });

    // Hide on page scroll (but NOT on scroll inside the card — that bubbles
    // to document via wheel events but doesn't fire window 'scroll').
    window.addEventListener('scroll', () => {
        if (activeCell) { card.style.display = 'none'; activeCell = null; }
    }, { passive: true });
    window.addEventListener('resize', () => {
        if (activeCell) { card.style.display = 'none'; activeCell = null; }
    });
}

// ---------------------------------------------------------------------------
// Draft Comparison Page
// ---------------------------------------------------------------------------

// The five stages of the bill, in order. `who` says whose draft it is in a word
// or two, and `tip` explains it on hover.
const BILL_STAGES = [
    { id: 'gov', label: 'Gov.', who: 'Request', tip: 'The original budget proposed by the Governor' },
    { id: 'hd1', label: 'HD1', who: 'House', tip: 'The House version of the budget bill' },
    { id: 'sd1', label: 'SD1', who: 'Senate', tip: 'The Senate version of the budget bill' },
    { id: 'cd1', label: 'CD1', who: 'Agreed', tip: 'The budget agreed on by the House and Senate.' },
    { id: 'enacted', label: 'Enacted', who: 'Act 175', tip: 'Signed into law by the Governor as Act 175 on June 26, 2026 — identical to CD1 (no line-item vetoes).' },
];

window.draftComparePage = async function () {
    const hasData = (draftComparisonData && draftComparisonData.comparisons) ||
                    (draftComparisonDataFY27 && draftComparisonDataFY27.comparisons);
    if (!hasData) {
        return `
            <section class="compare-page">
                <h2>Draft Comparison</h2>
                <div class="empty-state">
                    <p>No draft comparison data available yet.</p>
                    <p>To generate a comparison, run:</p>
                    <pre>python scripts/download_bill.py HB1800 --all
python scripts/compare_drafts.py --draft1 HD1 --draft2 SD1 --fy 2026 --output docs/js/draft_comparison_fy26.json
python scripts/compare_drafts.py --draft1 HD1 --draft2 SD1 --fy 2027 --output docs/js/draft_comparison_fy27.json</pre>
                </div>
            </section>`;
    }

    const years = [draftComparisonData && 26, draftComparisonDataFY27 && 27].filter(Boolean);
    const fyToggle = `<div class="fy-seg-ctrl">${years.map(y =>
        `<button type="button" id="fy-btn-${y}" data-fy="${y}">FY20${y}</button>`).join('')}</div>`;

    // One cell per stage, plus the net, for each row of the breakdown.
    const cells = (id) => [...BILL_STAGES.map(s => s.id), 'net'].map(col =>
        `<span class="stage-bd" id="${id}-${col}" data-col="${col}"></span>`).join('');

    return `
        <section class="compare-page">
            <div class="compare-scope-row">
                <span class="compare-scope-label">Viewing</span>
                ${fyToggle}
            </div>

            <!-- The bill's stages. Each one is a switch: the stages that are on
                 are the ones the table compares, first to last. The wave shows
                 each total against the Governor's request. -->
            <div class="stage-strip" id="stage-strip" role="group" aria-labelledby="stage-lead">
                <p class="stage-lead" id="stage-lead">Choose which budget stages to compare</p>
                ${BILL_STAGES.map(s => `<button type="button" class="stage has-tooltip" data-node="${s.id}" data-col="${s.id}" data-tooltip="${s.tip}">
                    <span class="stage-name"><i class="stage-box"></i>${s.label}</span>
                    <span class="stage-who">${s.who}</span>
                    <span class="stage-amt" id="tl-amt-${s.id}"></span>
                    <span class="stage-sub" id="tl-sub-${s.id}"></span>
                </button>`).join('')}
                <div class="stage-net">
                    <span class="stage-net-name">Net Change</span>
                    <button type="button" class="stage-more" id="tl-expand-btn" aria-expanded="false" aria-label="Operating and capital breakdown">Breakdown</button>
                    <span class="stage-amt" id="tl-amt-net"></span>
                    <span class="stage-sub" id="tl-sub-net"></span>
                    <span class="net-split">${[['op', 'Operating'], ['cap', 'Capital']].map(([id, name]) => `
                        <span>${name}</span>
                        <span class="net-bar"><i id="net-bar-${id}"></i></span>
                        <span class="net-amt" id="net-amt-${id}"></span>`).join('')}
                    </span>
                </div>
                <svg class="stage-wave" id="stage-wave" aria-hidden="true"></svg>
                <p class="stage-wave-note">Each total against the Governor&rsquo;s request</p>
                <div class="stage-bd-label"><span class="has-tooltip" data-tooltip="The operating budget pays for the state&rsquo;s ongoing, day-to-day services like salaries, programs, and utilities each year.">Operating <span id="tl-bd-share-op"></span></span></div>
                ${cells('tl-bd-op')}
                <div class="stage-bd-label"><span class="has-tooltip" data-tooltip="The capital budget pays for building and fixing long-term physical projects like schools, roads, and other facilities.">Capital <span id="tl-bd-share-cap"></span></span></div>
                ${cells('tl-bd-cap')}
            </div>

            <div class="search-row">
                <span class="tool-select">
                    <span id="draft-count"></span>
                    <select id="draft-filter" aria-label="Which programs to show">
                        <option value="all">All Changes</option>
                        <option value="modified">Modified Only</option>
                    </select>
                </span>
                <input type="text" id="draft-search" class="search-inline" placeholder="Search..." aria-label="Search programs and departments">
                ${['Section', 'Fund'].map(name => `<div class="tool-menu" id="filter-${name.toLowerCase()}">
                    <button type="button" class="tool-menu-btn" aria-expanded="false">${name}</button>
                    <div class="tool-menu-panel"></div>
                </div>`).join('')}
                <div class="change-key">
                    <span><i class="key-cut"></i>Reductions</span>
                    <span><i class="key-add"></i>Increases</span>
                    <span><i class="key-moved"></i>Moved</span>
                </div>
                <span class="reading-guide-pill" id="reading-guide-box" tabindex="0">
                    How to read this
                    <div class="reading-guide-panel">
                        <p class="reading-guide-summary">Some changes are real cuts/increases; others are <strong>funds reshuffled between depts</strong>.</p>
                        <div class="rg-chips">
                            <p class="rg-chips-title">Chips on a program row</p>
                            <dl class="rg-chips-defs">
                                <dt><span class="pair-chip pair-chip-out">→ AGS</span></dt>
                                <dd>moved <em>to</em> that dept</dd>
                                <dt><span class="pair-chip pair-chip-in">← BED</span></dt>
                                <dd>moved <em>from</em> that dept</dd>
                                <dt><span class="pair-chip pair-chip-neutral">↔ EDN</span></dt>
                                <dd>also under that dept</dd>
                                <dt><span class="data-note">⚠</span></dt>
                                <dd>data anomaly (hover)</dd>
                            </dl>
                            <p class="rg-chips-help">Hover a chip to highlight; click to jump.</p>
                        </div>
                        <details class="rg-chips rg-funds">
                            <summary>Fund-chip colors</summary>
                            <dl class="rg-chips-defs rg-funds-defs">
                                <dt><span class="fund-chip" data-fund-cat="General Funds">A</span></dt>
                                <dd>State General (tax revenue)</dd>
                                <dt><span class="fund-chip" data-fund-cat="Special Funds">B T W</span></dt>
                                <dd>State Dedicated</dd>
                                <dt><span class="fund-chip" data-fund-cat="Federal Funds">N P</span></dt>
                                <dd>Federal</dd>
                                <dt><span class="fund-chip" data-fund-cat="General Obligation Bond Fund">C E</span></dt>
                                <dd>Borrowed (bond debt)</dd>
                                <dt><span class="fund-chip" data-fund-cat="Interdepartmental Transfers">U S R X</span></dt>
                                <dd>Transfers / Other</dd>
                            </dl>
                        </details>
                        <details class="rg-chips rg-funds rg-positions">
                            <summary>Position counts</summary>
                            <dl class="rg-chips-defs rg-positions-defs">
                                <dt>26 perm</dt>
                                <dd><strong>Permanent</strong> — ongoing established jobs (FTE)</dd>
                                <dt>6 temp</dt>
                                <dd><strong>Temporary</strong> — time-limited, often grant-funded</dd>
                            </dl>
                            <p class="rg-chips-help">Shown under each stage's dollars, so headcount changes track Gov → CD1.</p>
                        </details>
                    </div>
                </span>
            </div>
            <p class="search-note" id="draft-note" hidden></p>
            <div id="draft-results"></div>

            <div id="projects-section" class="projects-section">
                <h3>Capital Projects</h3>
                <p class="section-desc">Project-level detail for capital appropriations. Click a <span class="section-chip section-chip-link">Capital Improvement →</span> chip on any program row to jump to that program's projects.</p>
                <div id="projects-list"></div>
            </div>

            <div id="fund-detail-section"></div>

            <div class="draft-meta-bar">
                <span>See also: <a href="https://hiappleseed.org/publications/hawaii-budget-primer-fy202526" target="_blank" rel="noopener">Hawaiʻi Budget Primer FY2025–26</a></span>
            </div>
        </section>`;
};

window.initDraftComparePage = async function () {
    initReasonPopoverHandlers();
    initDeptBreakdownCardHandlers();
    const hasData = (draftComparisonData && draftComparisonData.comparisons) ||
                    (draftComparisonDataFY27 && draftComparisonDataFY27.comparisons);
    if (!hasData) return;

    // The router has no teardown hook, and this runs on every visit to the tab.
    // Listeners on document and window are tied to this signal, so the last
    // visit's are dropped before new ones go on.
    window._draftVisit?.abort();
    window._draftVisit = new AbortController();
    const { signal } = window._draftVisit;
    const comparePage = document.querySelector('.compare-page');

    let activeData = draftComparisonData || draftComparisonDataFY27;
    let activeProjects = draftComparisonData ? projectsDataFY26 : projectsDataFY27;
    let expandedProjectPrograms = new Set();
    let sortCol = 'change';
    let sortDir = 'abs';        // 'asc', 'desc', or 'abs': biggest change first, up or down
    let projSortCol = 'change'; // capital projects table sort
    let projSortDir = 'abs';
    // Frozen order — captured on FY toggle so rows don't reshuffle around the
    // anchor. Cleared when the user explicitly clicks a sort column header.
    let frozenDeptOrder = null;        // Array<string> | null — dept codes, main table
    let frozenProgOrder = null;        // Map<deptCode, Array<program_id>> | null
    let frozenProjDeptOrder = null;    // Array<string> | null — capital projects table
    let frozenFundOrder = null;        // Array<string> | null — fund detail table
    let checkedSections = null; // null = all
    let checkedFunds = null;    // null = all
    let expandedDepts = new Set();
    let expandedFundTypes = new Set();
    let expandedPrograms = new Set();
    let expandedFunds = new Set();
    // Which stages are being compared. The default is the two ends (Gov →
    // Enacted); the middle stages are off until switched on in the strip.
    // Enacted (Act 175, signed 6/26/2026) is CD1 signed into law with no
    // line-item vetoes, so it reuses the amount_cd1 figures throughout: there
    // is no separate enacted dataset.
    const stageOn = { gov: true, hd1: false, sd1: false, cd1: false, enacted: true };
    const activeStages = () => BILL_STAGES.map(s => s.id).filter(id => stageOn[id]);
    let showBreakdown = false; // whether the Operating/Capital rows show under the stages

    // --- URL state persistence ---
    // Key filter state is encoded into the hash query string so views can be shared.
    // Example: #/?fy=27&q=airport&mode=decreases&sort=change&dir=desc
    // Fund and section choices and open departments go in the link too. Rows open
    // further in are kept for the Back button only (Place, in place.js).
    const defaultDir = (col) => col === 'change' ? 'abs' : 'asc';
    const readUrlState = () => {
        const qs = (typeof window._routeQueryString !== 'undefined')
            ? window._routeQueryString
            : (window.location.hash.split('?')[1] || '');
        const p = new URLSearchParams(qs);
        const sort = p.get('sort') || 'change';
        return {
            fy:    p.get('fy')    || '26',
            q:     p.get('q')     || '',
            mode:  p.get('mode')  || 'all',
            sort,
            dir:   p.get('dir')   || defaultDir(sort),
            nodes: p.get('nodes') || 'gov,enacted',
            sec:   p.get('sec'),
            fund:  p.get('fund'),
            open:  p.get('open'),
        };
    };
    const draftFilterEl = document.getElementById('draft-filter');
    const draftSearchEl = document.getElementById('draft-search');
    const syncUrlState = () => {
        const fy = activeData === draftComparisonDataFY27 ? '27' : '26';
        const nodes = activeStages().join(',');
        // The shorter list: the ones ticked, or "not" and the ones left out
        const chosen = (set, all) => {
            if (!set) return '';
            const off = all.filter(v => !set.has(v));
            return !set.size ? 'none' : off.length < set.size ? ['not', ...off].join('|') : [...set].join('|');
        };
        Place.set({
            fy:    fy !== '26' && fy,
            q:     draftSearchEl.value,
            mode:  draftFilterEl.value !== 'all' && draftFilterEl.value,
            sort:  sortCol !== 'change' && sortCol,
            dir:   sortDir !== defaultDir(sortCol) && sortDir,
            nodes: nodes !== 'gov,enacted' && nodes,
            sec:   chosen(checkedSections, getAllSections()),
            fund:  chosen(checkedFunds, getAllFunds()),
            open:  [...expandedDepts].join(),
        }, {
            programs: [...expandedPrograms], funds: [...expandedFunds], fundTypes: [...expandedFundTypes],
            projects: [...expandedProjectPrograms], projSort: [projSortCol, projSortDir], breakdown: showBreakdown,
        });
    };
    // Apply what the link carries before the first render
    const _initState = readUrlState();
    draftSearchEl.value = _initState.q;
    draftFilterEl.value = _initState.mode;
    if (draftFilterEl.selectedIndex < 0) draftFilterEl.value = 'all';
    sortCol = _initState.sort;
    sortDir = _initState.dir;
    if (_initState.fy === '27' && draftComparisonDataFY27) {
        activeData    = draftComparisonDataFY27;
        activeProjects = projectsDataFY27;
    }
    {
        const nodes = _initState.nodes.split(',').filter(id => id in stageOn);
        if (nodes.length >= 2) for (const id in stageOn) stageOn[id] = nodes.includes(id);

        // A choice the data does not have is dropped; none left means all
        const chosen = (text, key) => {
            if (!text) return null;
            if (text === 'none') return new Set();
            const known = [...new Set(activeData.comparisons.map(r => r[key]))].filter(Boolean), listed = text.split('|');
            const on = known.filter(v => listed.includes(v) !== (listed[0] === 'not'));
            return on.length && on.length < known.length ? new Set(on) : null;
        };
        checkedSections = chosen(_initState.sec, 'section');
        checkedFunds = chosen(_initState.fund, 'fund_category');
        if (_initState.open) expandedDepts = new Set(_initState.open.split(','));
        const was = Place.view();
        expandedPrograms = new Set(was.programs);
        expandedFunds = new Set(was.funds);
        expandedFundTypes = new Set(was.fundTypes);
        expandedProjectPrograms = new Set(was.projects);
        if (was.projSort) [projSortCol, projSortDir] = was.projSort;
        showBreakdown = !!was.breakdown;
    }

    // Build baseline lookup from governorRequestData.
    // Key includes department_code + section so that a program which exists
    // under dept A in the governor's request but was moved/added under dept B
    // in the legislature's drafts doesn't inherit dept A's baseline value.
    const baselineLookup = new Map();
    for (const r of (governorRequestData || [])) {
        baselineLookup.set(`${r.department_code}_${r.program_id}_${r.fund_type}_${r.section}`, r);
    }

    // Inject amount_baseline into each comparison record (once at init)
    const injectBaseline = (dataset) => {
        const fyKey = dataset.metadata.fiscal_year === 2026 ? 'amount_fy2026' : 'amount_fy2027';
        const posKey = dataset.metadata.fiscal_year === 2026 ? 'positions_fy2026' : 'positions_fy2027';
        const posTempKey = dataset.metadata.fiscal_year === 2026 ? 'positions_temp_fy2026' : 'positions_temp_fy2027';
        // Governor's Message mid-session amendments count toward the Gov's
        // Request — fold the signed GM delta into the baseline amount.
        const gmKey = dataset.metadata.fiscal_year === 2026 ? 'gm_delta_fy2026' : 'gm_delta_fy2027';
        for (const r of dataset.comparisons) {
            const match = baselineLookup.get(`${r.department_code}_${r.program_id}_${r.fund_type}_${r.section}`);
            r.amount_baseline = match ? ((match[fyKey] || 0) + (match[gmKey] || 0)) : 0;
            r.positions_baseline = match ? (match[posKey] ?? null) : null;
            r.positions_temp_baseline = match ? (match[posTempKey] ?? null) : null;
        }
    };
    if (draftComparisonData) injectBaseline(draftComparisonData);
    if (draftComparisonDataFY27) injectBaseline(draftComparisonDataFY27);

    // Inject "orphan" Gov records: programs that exist in the Gov request under
    // dept A but are absent entirely from HD1/SD1 under dept A (typically because
    // the program was moved to dept B in the legislature's drafts). Without this,
    // those Gov dollars are dropped from the tables — the table totals drift
    // from the timeline totals by exactly that amount. By injecting a synthetic
    // "removed" comparison row at dept A carrying the Gov amount as baseline and
    // zeros for HD1/SD1, the dept-A total now reflects the actual dept A → dept B
    // flow and the paired program row under dept B is recognized as the sibling.
    const injectOrphans = (dataset) => {
        if (!dataset || !governorRequestData) return;
        const fyKey = dataset.metadata.fiscal_year === 2026 ? 'amount_fy2026' : 'amount_fy2027';
        const posKey = dataset.metadata.fiscal_year === 2026 ? 'positions_fy2026' : 'positions_fy2027';
        const posTempKey = dataset.metadata.fiscal_year === 2026 ? 'positions_temp_fy2026' : 'positions_temp_fy2027';
        const gmKey = dataset.metadata.fiscal_year === 2026 ? 'gm_delta_fy2026' : 'gm_delta_fy2027';
        const hd1Key = 'amount_' + dataset.metadata.draft1.toLowerCase();
        const sd1Key = 'amount_' + dataset.metadata.draft2.toLowerCase();
        const present = new Set();
        for (const r of dataset.comparisons) {
            present.add(`${r.department_code}_${r.program_id}_${r.fund_type}_${r.section}`);
        }
        for (const g of governorRequestData) {
            const key = `${g.department_code}_${g.program_id}_${g.fund_type}_${g.section}`;
            if (present.has(key)) continue;
            const amt = (g[fyKey] || 0) + (g[gmKey] || 0);
            if (amt === 0) continue;
            dataset.comparisons.push({
                program_id: g.program_id,
                program_name: g.program_name || '',
                department_code: g.department_code,
                department_name: g.department_name || '',
                fund_type: g.fund_type,
                fund_category: g.fund_category || '',
                section: g.section,
                [hd1Key]: 0,
                [sd1Key]: 0,
                amount_sd1: 0,
                positions_hd1: null,
                positions_sd1: null,
                positions_cd1: null,
                positions_temp_hd1: null,
                positions_temp_sd1: null,
                positions_temp_cd1: null,
                change: 0,
                pct_change: 0,
                change_type: 'removed',
                amount_baseline: amt,
                positions_baseline: g[posKey] ?? null,
                positions_temp_baseline: g[posTempKey] ?? null,
                _govOrphan: true,
            });
        }
    };
    if (draftComparisonData) injectOrphans(draftComparisonData);
    if (draftComparisonDataFY27) injectOrphans(draftComparisonDataFY27);

    // A department's name as the bill spells it. The Governor's request, where
    // the rows added above come from, shortens some ("Budget & Finance").
    const billNames = new Map();
    for (const dataset of [draftComparisonData, draftComparisonDataFY27]) {
        for (const r of dataset?.comparisons || []) {
            if (!r._govOrphan && r.department_name) billNames.set(r.department_code, r.department_name);
        }
    }
    const deptName = (code, other) => placeName(billNames.get(code) || other || code);

    // Derived getters: leftmost active = d1, rightmost active = d2.
    // The five-stage timeline (Gov → HD1 → SD1 → CD1 → Enacted) means the
    // rightmost active node falls back through Enacted → CD1 → SD1 → HD1 as
    // columns are toggled off. The Enacted stage has no dataset of its own —
    // Act 175 was signed with no line-item vetoes, so it maps to amount_cd1.
    const getD1Key = () => {
        if (stageOn.gov) return 'amount_baseline';
        if (stageOn.hd1) return 'amount_hd1';
        if (stageOn.sd1) return 'amount_sd1';
        return 'amount_cd1'; // CD1 or Enacted — same figures
    };
    const getD2Key = () => {
        if (stageOn.enacted) return 'amount_cd1'; // Enacted == CD1
        if (stageOn.cd1) return 'amount_cd1';
        if (stageOn.sd1) return 'amount_sd1';
        if (stageOn.hd1) return 'amount_hd1';
        return 'amount_baseline';
    };
    const getD1Label = () => {
        if (stageOn.gov) return "Gov's Request";
        if (stageOn.hd1) return 'HD1';
        if (stageOn.sd1) return 'SD1';
        return stageOn.cd1 ? 'CD1' : 'Enacted';
    };
    const getD2Label = () => {
        if (stageOn.enacted) return 'Enacted';
        if (stageOn.cd1) return 'CD1';
        if (stageOn.sd1) return 'SD1';
        if (stageOn.hd1) return 'HD1';
        return "Gov's Request";
    };
    const shortLabel = (label) => label === "Gov's Request" ? 'Gov.' : label;
    // Under "Change", once middle columns make its two ends less obvious
    const changeSpan = () => showHD1Col() || showSD1Col()
        ? `<span class="th-sub">${shortLabel(getD1Label())} → ${shortLabel(getD2Label())}</span>` : '';
    // Position counts (perm+temp) parallel the dollar columns. Each amount key
    // has a matching positions key on the comparison records.
    const POS_KEY = {
        amount_baseline: 'positions_baseline',
        amount_hd1: 'positions_hd1',
        amount_sd1: 'positions_sd1',
        amount_cd1: 'positions_cd1',
    };
    const POS_TEMP_KEY = {
        amount_baseline: 'positions_temp_baseline',
        amount_hd1: 'positions_temp_hd1',
        amount_sd1: 'positions_temp_sd1',
        amount_cd1: 'positions_temp_cd1',
    };
    const posKeyFor = (amountKey) => POS_KEY[amountKey] || null;

    // Governor's Message detail belongs to the Gov's Request column. These
    // helpers only fire when Gov is the d1 column (stageOn.gov) and the program
    // has detail. govCellAttrs returns a SINGLE merged class + data-* block
    // (consumed by the .has-gov popover); govFlag renders the in-cell hint and
    // the "not funded" chip.
    const govShows = (p) => !!(p && stageOn.gov && getD1Key() === 'amount_baseline' && p.reason_gov);
    const govCellAttrs = (p, baseClass) => {
        if (!govShows(p)) return baseClass ? ` class="${baseClass}"` : '';
        return ` class="${baseClass} has-gov"`
            + ` data-gov-title="${_escAttr(p.reason_gov_title || '')}"`
            + ` data-gov="${_escAttr(p.reason_gov)}"`
            + ` data-gov-concur="${p.gov_not_concur ? '1' : '0'}"`
            + ` data-program-id="${_escAttr(p.program_id || '')}"`
            + ` data-program-name="${_escAttr(p.program_name || '')}"`
            + ` tabindex="0"`;
    };
    const govFlag = (p) => govShows(p)
        ? `<span class="gov-msg-hint" aria-hidden="true">ⓘ</span>` : '';

    // CD1 column: the items the Governor requested that the Legislature crossed
    // out (gov_not_concur). Shows a "✗ cut" hint + a hover listing those items
    // struck through. Only when CD1 is the active d2 column.
    const cd1CutShows = (p) => !!(p && (stageOn.cd1 || stageOn.enacted) && getD2Key() === 'amount_cd1'
        && p.gov_not_concur && p.reason_gov);
    const cd1CutCellAttrs = (p, baseClass) => {
        if (!cd1CutShows(p)) return baseClass ? ` class="${baseClass}"` : '';
        return ` class="${baseClass} has-govcut"`
            + ` data-cut="${_escAttr(p.reason_gov)}"`
            + ` data-cut-title="${_escAttr(p.reason_gov_title || '')}"`
            + ` data-program-id="${_escAttr(p.program_id || '')}"`
            + ` data-program-name="${_escAttr(p.program_name || '')}"`
            + ` tabindex="0"`;
    };
    const cd1CutFlag = (p) => cd1CutShows(p)
        ? `<span class="gov-cut-hint" aria-hidden="true">✗ cut</span>` : '';

    // HD1 is a visible middle column only when it is active AND is not itself an endpoint
    const showHD1Col = () => stageOn.hd1 && getD1Label() !== 'HD1' && getD2Label() !== 'HD1';
    // SD1 is a visible middle column when it is active AND is not itself an endpoint
    const showSD1Col = () => stageOn.sd1 && getD1Label() !== 'SD1' && getD2Label() !== 'SD1';
    // CD1 never renders as a middle column: the only stage after it is Enacted,
    // which carries identical figures (Act 175 = CD1 signed with no vetoes), so
    // a CD1 column beside an Enacted endpoint would duplicate every value.

    // Shorten fund category names for display (e.g., "General Funds" → "General")
    const shortFund = (cat) => {
        if (!cat) return '';
        const map = {
            'General Funds': 'General',
            'Special Funds': 'Special',
            'Federal Funds': 'Federal',
            'Other Federal Funds': 'Other Federal',
            'General Obligation Bond Fund': 'GO Bond',
            'Revenue Bond Funds': 'Revenue Bond',
            'Revolving Funds': 'Revolving',
            'Trust Funds': 'Trust',
            'Interdepartmental Transfers': 'Interdept',
            'Private Contributions': 'Private',
            'County Funds': 'County',
            'Other Funds': 'Other',
        };
        return map[cat] || cat.replace(/ Funds?$/, '');
    };

    // --- The bill's stages: five totals, and the wave under them ---

    const stageIds = BILL_STAGES.map(s => s.id);
    const stageLabel = (id) => BILL_STAGES.find(s => s.id === id).label;
    const strip = document.getElementById('stage-strip');
    const stageWave = document.getElementById('stage-wave');

    // Operating, capital and overall totals at each stage, for one year's data
    const stageTotals = (dataset) => {
        const fy = dataset.metadata.fiscal_year;
        const bySection = (section) => {
            const rows = dataset.comparisons.filter(r => r.section === section);
            const sum = (key) => rows.reduce((s, r) => s + (r[key] || 0), 0);
            // The full request rather than the joined rows, so no program is
            // missed. Includes the Governor's Message mid-session amendments.
            const gov = (governorRequestData || []).filter(r => r.section === section)
                .reduce((s, r) => s + (r[`amount_fy${fy}`] || 0) + (r[`gm_delta_fy${fy}`] || 0), 0);
            const cd1 = sum('amount_cd1');
            // Act 175 == CD1 (signed with no line-item vetoes)
            return { gov, hd1: sum('amount_hd1'), sd1: sum('amount_sd1'), cd1, enacted: cd1 };
        };
        const op = bySection('Operating'), cap = bySection('Capital Improvement');
        return { op, cap, all: Object.fromEntries(stageIds.map(id => [id, op[id] + cap[id]])) };
    };
    const totalsByYear = new Map([draftComparisonData, draftComparisonDataFY27].filter(Boolean)
        .map(d => [d, stageTotals(d)]));

    // The wave is the difference from the Governor's request at every stage:
    // above the line is more, below it is less. Both years share one scale, so
    // a wave twice as tall is twice the money.
    const waveRange = Math.max(...[...totalsByYear.values()].map(({ all }) => {
        const v = Object.values(all);
        return Math.max(...v) - Math.min(...v);
    }), 1);
    const drawWave = (all) => {
        const W = stageWave.clientWidth, H = stageWave.clientHeight, pad = 13;
        if (!H) return; // the reader has already moved to another tab
        const left = stageWave.getBoundingClientRect().left;
        const x = [...strip.querySelectorAll('.stage')].map(b => b.getBoundingClientRect().left - left + 9);
        const diff = stageIds.map(id => all[id] - all.gov);
        const px = (H - 2 * pad) / waveRange;
        const base = H / 2 + (Math.max(...diff) + Math.min(...diff)) / 2 * px;
        const y = diff.map(d => base - d * px);
        const at = (i) => `${x[i].toFixed(1)} ${y[i].toFixed(1)}`;
        let line = `M0 ${y[0].toFixed(1)}L${at(0)}`;
        for (let i = 1; i < x.length; i++) {
            const mid = ((x[i - 1] + x[i]) / 2).toFixed(1);
            line += `C${mid} ${y[i - 1].toFixed(1)} ${mid} ${y[i].toFixed(1)} ${at(i)}`;
        }
        line += `L${W} ${y[y.length - 1].toFixed(1)}`;
        const area = `${line}L${W} ${base}L0 ${base}Z`;
        const on = (i) => stageOn[stageIds[i]] ? ' class="on"' : '';
        stageWave.setAttribute('viewBox', `0 0 ${W} ${H}`);
        stageWave.innerHTML = `
            <clipPath id="wave-above"><rect width="${W}" height="${base}"/></clipPath>
            <clipPath id="wave-below"><rect y="${base}" width="${W}" height="${H}"/></clipPath>
            <path class="wave-add" d="${area}" clip-path="url(#wave-above)"/>
            <path class="wave-cut" d="${area}" clip-path="url(#wave-below)"/>
            ${x.map((_, i) => `<path${on(i)} d="M${x[i].toFixed(1)} 0V${y[i].toFixed(1)}"/>`).join('')}
            <path class="wave-line" d="${line}"/>
            ${x.map((_, i) => `<circle${on(i)} cx="${x[i].toFixed(1)}" cy="${y[i].toFixed(1)}" r="${stageOn[stageIds[i]] ? 8 : 5.5}"/>`).join('')}`;
    };

    // Moves the amounts and the wave together from the figures last shown to the
    // new ones: up from $0 the first time, from one year to the other after that.
    // The last figures live on window, so coming back to this tab stays still.
    let painted = null;
    const paintTotals = (all) => {
        painted = all;
        for (const id in all) {
            document.getElementById(`tl-amt-${id}`).textContent = (id === 'net' ? fmtChange : fmtAmount)(all[id]);
        }
        drawWave(all);
    };
    let tween = 0, tweenEnd = 0;
    const showTotals = (to) => {
        const from = window._draftTotalsShown || Object.fromEntries(Object.keys(to).map(id => [id, 0]));
        window._draftTotalsShown = to;
        cancelAnimationFrame(tween);
        clearTimeout(tweenEnd);
        const still = Object.keys(to).every(id => from[id] === to[id]);
        if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return paintTotals(to);
        const t0 = performance.now(), dur = 550;
        const tick = (t) => {
            const p = Math.min(Math.max(t - t0, 0) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
            paintTotals(p < 1 ? Object.fromEntries(Object.keys(to).map(id => [id, from[id] + (to[id] - from[id]) * eased])) : to);
            if (p < 1) tween = requestAnimationFrame(tick);
        };
        tween = requestAnimationFrame(tick);
        // Frames stop while the page is hidden or scrolled out of an embed;
        // this makes sure the real figures are in place either way.
        tweenEnd = setTimeout(() => { cancelAnimationFrame(tween); paintTotals(to); }, dur + 200);
    };

    const updateStageStrip = () => {
        const { op, cap, all } = totalsByYear.get(activeData);
        const on = activeStages();
        const first = on[0], last = on[on.length - 1];
        const change = (by) => by[last] - by[first];
        const set = (id, text) => { document.getElementById(id).textContent = text; };

        for (const id of stageIds) {
            set(`tl-sub-${id}`, { gov: 'baseline', enacted: 'became law' }[id] || fmtChange(all[id] - all.gov, 0));
            set(`tl-bd-op-${id}`, fmtAmount(op[id]));
            set(`tl-bd-cap-${id}`, fmtAmount(cap[id]));
        }
        set('tl-bd-op-net', fmtChange(change(op)));
        set('tl-bd-cap-net', fmtChange(change(cap)));

        // What the net change is made of: a bar each, out from the middle, the
        // larger of the two filling its side
        const parts = { op: change(op), cap: change(cap) };
        const widest = Math.max(...Object.values(parts).map(Math.abs), 1);
        for (const [id, v] of Object.entries(parts)) {
            set(`net-amt-${id}`, fmtChange(v));
            const bar = document.getElementById(`net-bar-${id}`);
            bar.className = v < 0 ? 'is-cut' : '';
            bar.style.width = `${Math.abs(v) / widest * 50}%`;
        }

        const net = change(all), pct = Math.abs(net / all[first]) * 100;
        set('tl-sub-net', `${net === 0 ? '0' : (net > 0 ? '+' : '−') + pct.toFixed(pct >= 0.01 ? 2 : 3)}%, `
            + `${stageLabel(first)} → ${stageLabel(last)}`);

        // Operating and capital shares of the last stage being compared
        set('tl-bd-share-op', `${Math.round(op[last] / all[last] * 100)}%`);
        set('tl-bd-share-cap', `${Math.round(cap[last] / all[last] * 100)}%`);

        for (const el of strip.querySelectorAll('[data-col]')) {
            el.classList.toggle('is-off', el.dataset.col in stageOn && !stageOn[el.dataset.col]);
        }
        for (const btn of strip.querySelectorAll('.stage')) {
            const id = btn.dataset.node;
            btn.setAttribute('aria-pressed', stageOn[id]);
            // Two stages always stay on: there is nothing to compare with one.
            btn.setAttribute('aria-disabled', stageOn[id] && on.length <= 2);
        }
        strip.classList.toggle('show-breakdown', showBreakdown);
        document.getElementById('tl-expand-btn').setAttribute('aria-expanded', showBreakdown);

        showTotals({ ...all, net });
    };

    // --- Build checkbox options from data ---

    const getAllSections = () => [...new Set(activeData.comparisons.map(r => r.section))].filter(Boolean).sort();
    const getAllFunds = () => [...new Set(activeData.comparisons.map(r => r.fund_category))].filter(Boolean).sort();

    // --- Main table: the pieces every row is built from ---

    // Amount columns shown, first stage to last.
    const amountCols = () => [
        ['d1', getD1Label()],
        ...(showHD1Col() ? [['hd1', 'HD1']] : []),
        ...(showSD1Col() ? [['sd1', 'SD1']] : []),
        ['d2', getD2Label()],
    ];

    // One cell per amount column. `row` holds the amounts, `under` what goes
    // below a number, `attrs` a cell's own class and data attributes; all three
    // are keyed d1, hd1, sd1, d2.
    const amountCells = (row, under = {}, attrs = {}) => amountCols().map(([key]) =>
        `<td${attrs[key] || ' class="amount-cell"'}>${fmtHtml(row[key])}${under[key] || ''}</td>`).join('');

    const positionsUnder = (row) => ({
        d1: posChip(row.posD1, row.posTempD1),
        hd1: posChip(row.posHD1, row.posTempHD1),
        sd1: posChip(row.posSD1, row.posTempSD1),
        d2: posChip(row.posD2, row.posTempD2),
    });

    // The Change cell is the chart. Dark is money really added or cut and sits
    // against the axis; pale is money moved between departments and sits outside
    // it. The two can point opposite ways, so each side of the axis is stacked on
    // its own. Lengths are in $M; the table's --k (barScale) turns them into width.
    const changeCell = ({ real = 0, moved = 0 }, attrs = ' class="change-bar"', bar = true) => {
        const net = real + moved;
        const reach = { add: 0, cut: 0 };
        const bars = [];
        for (const [value, kind] of bar ? [[real, ''], [moved, ' moved']] : []) {
            if (!value) continue;
            const side = value > 0 ? 'add' : 'cut';
            const size = Math.abs(value) / 1e6;
            bars.push({ side, kind, size, at: reach[side] });
            reach[side] += size;
        }
        const html = bars.map(b => `<i class="${b.side}${b.kind}${b.at ? ' next' : ''}`
            + `${b.at + b.size === reach[b.side] ? ' end' : ''}" style="--v:${b.size};--at:${b.at}"></i>`).join('');
        // The number goes on the empty side of the axis, past any bar there.
        const dir = net > 0 ? 'up' : net < 0 ? 'down' : 'none';
        const past = net > 0 ? reach.cut : reach.add;
        return `<td${attrs}>${html}`
            + `<span class="change-num ${dir}"${past ? ` style="--at:${past}"` : ''}>${fmtChange(net)}</span></td>`;
    };
    const asChange = (delta, isMoved) => isMoved ? { moved: delta } : { real: delta };

    // A change without a bar, for the fund and project tables
    const trendCell = (delta, base, attrs = ' class="amount-cell"') => {
        const pct = base ? delta / base * 100 : 100;
        return `<td${attrs}>${fmtChange(delta)}${delta ? `<span class="change-pct">${fmtPct(pct, Math.abs(pct) < 0.05 ? 3 : 1)}</span>` : ''}</td>`;
    };

    // Bars mean the same amount at every level of the table, so the scale comes
    // from the widest department, program, section or fund. --k is the width of
    // $1M and --x0 the axis: as wide as the cell allows once each side has room
    // for its longest bar, or for its number where the number is what sits there.
    const barScale = (changes) => {
        let lo = 0, hi = 0, pastLo = 0, pastHi = 0;
        for (const { real = 0, moved = 0 } of changes) {
            const right = (Math.max(real, 0) + Math.max(moved, 0)) / 1e6;
            const left = (Math.max(-real, 0) + Math.max(-moved, 0)) / 1e6;
            lo = Math.max(lo, left);
            hi = Math.max(hi, right);
            if (right > left) pastLo = Math.max(pastLo, left);
            else pastHi = Math.max(pastHi, right);
        }
        const per = (n) => Math.max(n, 0.01).toFixed(3);
        return `--lo:${lo};--past-lo:${pastLo};--s1:${per(lo + hi)};--s2:${per(lo + pastHi)};`
            + `--s3:${per(pastLo + hi)};--s4:${per(pastLo + pastHi)}`;
    };

    const arrowBtn = (open, label) => `<button type="button" class="dept-arrow${open ? ' open' : ''}" `
        + `aria-expanded="${open}" aria-label="${escapeHtml(label)}">▶</button>`;
    const setRowOpen = (row, open) => {
        row.classList.toggle('open', open);
        const arrow = row.querySelector('.dept-arrow');
        arrow.classList.toggle('open', open);
        arrow.setAttribute('aria-expanded', open);
    };

    const nameCell = (cls, name, meta = '') => `<td${cls ? ` class="${cls}"` : ''}><div class="row-name">${name}</div>`
        + `${meta ? `<div class="row-meta">${meta}</div>` : ''}</td>`;

    // "General", or "3 funds" with the names on hover
    const fundChip = (funds) => {
        const names = [...funds];
        if (!names.length) return '';
        return names.length > 1
            ? `<span class="fund-chip fund-chip-multi" data-funds="${escapeHtml(names.join(' · '))}">${names.length} funds</span>`
            : `<span class="fund-chip" data-fund-cat="${escapeHtml(names[0])}">${shortFund(names[0])}</span>`;
    };

    // A section's name. Capital Improvement links down to its projects.
    const sectionChip = (section, programId, deptCode) =>
        section === 'Capital Improvement' && activeProjects?.projects_by_program?.[programId]?.length
            ? `<a class="section-chip section-chip-link" href="javascript:void(0)" data-scroll-projects="${deptCode}">${section} →</a>`
            : `<span class="section-chip">${section}</span>`;

    // Orders departments, and the programs inside each one, by the sorted column.
    // An order frozen by a year switch comes first, so an open row keeps its place.
    const sortRows = (rows, valueOf, frozen, idOf) => {
        const sign = sortDir === 'asc' ? 1 : -1;
        const compare = (a, b) => typeof a === 'string' ? a.localeCompare(b)
            : sortDir === 'abs' ? Math.abs(a) - Math.abs(b) : a - b;
        return rows.sort((a, b) => (frozen ? rankIn(frozen, idOf(a)) - rankIn(frozen, idOf(b)) : 0)
            || sign * compare(valueOf(a), valueOf(b)));
    };

    // --- Main render ---

    const programTitle = (id) => displayName(activeData.comparisons.find(r => r.program_id === id)?.program_name || '');
    // Why the table is empty, and the way out of it
    const emptyText = (find, filtered) => {
        const has = (rows) => (word) => {
            const m = findMatcher(word);
            return rows.some(r => m.row(r.department_code, r.program_id, r.program_name, r.program_id, r.department_name));
        };
        const clear = '<button type="button" class="meant" data-clear-filters>Clear the filters</button>';
        if (!find.q) return `No programs match these filters. ${clear}`;
        const quoted = `“${escapeHtml(find.raw)}”`;
        if (has(activeData.comparisons)(find.raw)) return `No programs match ${quoted} with these filters. ${clear}`;
        return `No programs match ${quoted}.${meantButton(didYouMean(find.raw, has(filtered)))}`;
    };

    const render = () => {
        const meta = activeData.metadata;
        const d1Key = getD1Key(), d2Key = getD2Key();
        const hd1Key = 'amount_' + meta.draft1.toLowerCase(); // always 'amount_hd1'
        const mode = draftFilterEl.value;
        const find = findMatcher(draftSearchEl.value), q = find.q;

        // Section and Fund menus (null = all), then the change filter
        let data = activeData.comparisons.filter(r =>
            (!checkedSections || checkedSections.has(r.section))
            && (!checkedFunds || checkedFunds.has(r.fund_category))
            && (mode !== 'modified' || (r.change_type === 'modified' && r.change !== 0)));

        // Search comes last so the count can read "12 of 704"
        const totalBeforeSearch = data.length;
        const filtered = data;
        if (q) data = data.filter(r => find.row(r.department_code, r.program_id, r.program_name, r.program_id, r.department_name));

        document.getElementById('draft-count').innerHTML =
            `<strong>${data.length}</strong>${q ? ` of ${totalBeforeSearch}` : ''} program${data.length === 1 && !q ? '' : 's'}`;
        syncFilterMenus();

        const delta = (r) => (r[d2Key] || 0) - (r[d1Key] || 0);
        const amountOf = { d1: d1Key, d2: d2Key, hd1: hd1Key, sd1: 'amount_sd1' };
        sortRows(data, r => sortCol === 'program_name' ? (r.program_name || '')
            : amountOf[sortCol] ? r[amountOf[sortCol]] || 0 : delta(r));

        const totals = (rows) => {
            const t = { d1: 0, hd1: 0, sd1: 0, d2: 0 };
            for (const r of rows) for (const key in t) t[key] += r[amountOf[key]] || 0;
            t.delta = t.d2 - t.d1;
            return t;
        };

        // Group by department
        const deptRows = [...groupBy(data, r => r.department_code || 'OTHER')].map(([code, rows]) =>
            ({ code, name: deptName(code, rows[0].department_name), rows }));

        // Build cross-reference map: program_id → Map<deptCode, {d1, d2, delta}>
        const splitPrograms = new Map();
        for (const r of activeData.comparisons) {
            const pid = r.program_id;
            const dc  = r.department_code;
            if (!pid || !dc) continue;
            if (!splitPrograms.has(pid)) splitPrograms.set(pid, new Map());
            const sm = splitPrograms.get(pid);
            if (!sm.has(dc)) sm.set(dc, { d1: 0, d2: 0 });
            const entry = sm.get(dc);
            entry.d1 += r[d1Key] || 0;
            entry.d2 += r[d2Key] || 0;
        }
        // Only keep programs that appear in 2+ departments; compute delta
        for (const [pid, sm] of splitPrograms) {
            if (sm.size < 2) { splitPrograms.delete(pid); continue; }
            for (const vals of sm.values()) vals.delta = vals.d2 - vals.d1;
        }

        // Department position total for a stage: dedupe each program's count
        // (positions repeat across a program's fund rows) then sum across the
        // department's programs. Returns null when no program has positions.
        const deptStagePositions = (rows, key) => {
            if (!key) return null;
            const byProg = new Map();
            for (const r of rows) {
                const v = r[key];
                if (v == null || v === '' || Number.isNaN(Number(v))) continue;
                const pid = r.program_id || '';
                const nv = Number(v);
                const cur = byProg.get(pid);
                byProg.set(pid, cur == null ? nv : Math.max(cur, nv));
            }
            if (byProg.size === 0) return null;
            let sum = 0;
            for (const v of byProg.values()) sum += v;
            return sum;
        };
        const depts = sortRows(deptRows.map(d => ({
            ...d,
            ...totals(d.rows),
            posD1: deptStagePositions(d.rows, posKeyFor(d1Key)),
            posD2: deptStagePositions(d.rows, posKeyFor(d2Key)),
            posHD1: deptStagePositions(d.rows, 'positions_hd1'),
            posSD1: deptStagePositions(d.rows, 'positions_sd1'),
            posTempD1: deptStagePositions(d.rows, POS_TEMP_KEY[d1Key]),
            posTempD2: deptStagePositions(d.rows, POS_TEMP_KEY[d2Key]),
            posTempHD1: deptStagePositions(d.rows, 'positions_temp_hd1'),
            posTempSD1: deptStagePositions(d.rows, 'positions_temp_sd1'),
        })), d => sortCol === 'program_name' ? d.name.replace('Department of the ', 'Department of ')
            : amountOf[sortCol] ? d[sortCol] : d.delta, frozenDeptOrder, d => d.code);

        // Per-section and per-fund transfer lookups — same shape as splitPrograms
        // but keyed by "pid|section" and "pid|section|fund", so section and fund rows
        // can carry pair chips and pale "moved" bars too.
        const splitBySection = new Map();
        const splitByFund    = new Map();
        for (const r of activeData.comparisons) {
            const pid = r.program_id, dc = r.department_code;
            if (!pid || !dc || !splitPrograms.has(pid)) continue;
            const sKey = `${pid}|${r.section || ''}`;
            if (!splitBySection.has(sKey)) splitBySection.set(sKey, new Map());
            const sm = splitBySection.get(sKey);
            if (!sm.has(dc)) sm.set(dc, { d1: 0, d2: 0 });
            sm.get(dc).d1 += r[d1Key] || 0;
            sm.get(dc).d2 += r[d2Key] || 0;
            const fKey = `${pid}|${r.section || ''}|${r.fund_category || ''}`;
            if (!splitByFund.has(fKey)) splitByFund.set(fKey, new Map());
            const fm = splitByFund.get(fKey);
            if (!fm.has(dc)) fm.set(dc, { d1: 0, d2: 0 });
            fm.get(dc).d1 += r[d1Key] || 0;
            fm.get(dc).d2 += r[d2Key] || 0;
        }
        for (const [k, m] of splitBySection) {
            if (m.size < 2) { splitBySection.delete(k); continue; }
            for (const v of m.values()) v.delta = v.d2 - v.d1;
        }
        for (const [k, m] of splitByFund) {
            if (m.size < 2) { splitByFund.delete(k); continue; }
            for (const v of m.values()) v.delta = v.d2 - v.d1;
        }

        // Chips naming the other departments a program (or one of its sections or
        // funds) also sits under. `splitMap`: Map<dept_code, {delta}>, 2+ entries.
        // Hovering a chip highlights the paired rows; clicking jumps to them.
        const buildPairChips = (pid, thisDept, splitMap) => {
            if (!splitMap || splitMap.size < 2) return '';
            const thisDelta = splitMap.get(thisDept)?.delta || 0;
            const SIG = 100_000; // $100K significance threshold per side
            return [...splitMap.keys()].filter(d => d !== thisDept).map(d => {
                const other = splitMap.get(d)?.delta || 0;
                // This dept LOST while the other GAINED → outgoing (→), the reverse
                // → incoming (←), both the same way or near zero → neutral (↔)
                const paired = Math.abs(thisDelta) > SIG && Math.abs(other) > SIG && (thisDelta < 0) !== (other < 0);
                const [arrow, cls] = !paired ? ['↔', 'neutral'] : thisDelta < 0 ? ['→', 'out'] : ['←', 'in'];
                const tip = `Also under ${d} (${fmtChange(other)}). Hover to highlight; click to jump.`;
                return `<a class="pair-chip pair-chip-${cls}" href="javascript:void(0)" data-scroll-dept="${d}" data-pair-key="${pid}" title="${tip}">${arrow}&nbsp;${d}</a>`;
            }).join('');
        };

        // Auto-expand departments when searching
        const autoExpand = q.length > 0;

        // Active fiscal year for inline toggle
        const activeYear = (activeData === draftComparisonData) ? 26 : 27;

        // --- Data-quality annotations ---
        // Known bill-drafting anomalies surfaced as inline ⚠ tooltips.
        const DATA_NOTES = {
            // UOH100 FY27 HD1: Part II explicitly zeroes Revenue Bond (E) capital
            // via a continuation override not present in Section 14, which still
            // records $28.5M. Both parsers are correct; the bill disagrees with
            // itself. Part II is the authoritative appropriation.
            'UOH100': {
                fy27: 'HD1 Part II sets Revenue Bond capital (fund E) to $0 via an explicit zero override. Section 14 project detail still records $28.5M — an apparent bill-drafting omission. HD1 E figures above follow Part II.'
            },
            // SUB501: "Subsidies" is a cross-departmental accounting roll-up in
            // Part II. Capital projects funded through SUB are physically listed
            // under the originating departments in Section 14, so SUB501 will
            // appear short relative to Part II in any project-level comparison.
            'SUB501': {
                any: 'Subsidies (SUB501) is a cross-departmental accounting code. Capital project detail is listed under the originating departments in Section 14, not under SUB — so project-level totals will appear lower than the Part II appropriation.'
            },
            // AGS820: HD1-introduced new program ($360K Operating, fund A,
            // both FY26 and FY27). The bill SD1 carries it through unchanged.
            // The Senate Money Committee Report's published Operating SD1
            // FY26 total ($19,772,640,288) is exactly $360K LESS than a
            // line-by-line sum of Section 13 — the report appears to net
            // AGS820's $360K addition against AGS901's $360K reduction
            // rather than counting both. Our totals reflect the bill's
            // actual line items.
            'AGS820': {
                any: 'AGS820 (Hawaiʻi Broadband and Digital Equity Office) is a new HD1-introduced program at $360K/year (fund A). The Senate Money Committee Report\'s published SD1 FY26 Operating total appears to net AGS820\'s addition against AGS901\'s offsetting $360K reduction rather than counting both — so our line-by-line total will run $360K higher than the Senate report\'s aggregate.'
            },
            // EDN407 FY27 Capital: Section 13 program total ($30M EDN dept
            // fund C) exceeds the sum of Section 14 itemized projects ($25M
            // for HAWAII LIBRARY HEALTH/SAFETY) by $5M. The capital projects
            // table will appear $5M short relative to the main table for this
            // program — a bill drafting inconsistency between the two sections.
            'EDN407': {
                fy27: 'Section 13 program total for EDN407 fund C ($30M FY27) exceeds the sum of Section 14 itemized projects ($25M for HAWAII LIBRARY HEALTH/SAFETY) by $5M. Inconsistency in the bill itself — the project list will appear short by that amount.'
            },
        };

        /**
         * Returns an HTML badge string for known data-quality notes on a program,
         * or '' if none apply.
         */
        const buildDataNote = (programId, fy) => {
            const entry = DATA_NOTES[programId];
            if (!entry) return '';
            const msg = entry[`fy${fy}`] || entry.any || '';
            if (!msg) return '';
            const escaped = msg.replace(/"/g, '&quot;');
            return ` <span class="data-note" title="${escaped}" aria-label="Data note: ${escaped}">⚠</span>`;
        };

        // Positions are a program-level figure that repeats on every fund row,
        // so they are deduped with max() — never summed (that would inflate by the
        // number of fund rows). null means "no position line for this program".
        const maxPos = (a, b) => {
            if (b == null || b === '') return a;
            const nb = Number(b);
            if (Number.isNaN(nb)) return a;
            return a == null ? nb : Math.max(a, nb);
        };

        // Aggregate records by program_id within each department
        const aggregatePrograms = (rows) => {
            const pMap = new Map();
            for (const r of rows) {
                const pid = r.program_id || '';
                if (!pMap.has(pid)) {
                    pMap.set(pid, {
                        program_id: pid, program_name: r.program_name || '',
                        department_code: r.department_code, department_name: r.department_name,
                        d1: 0, d2: 0, hd1: 0, sd1: 0, funds: new Set(), sections: new Set(),
                        posBaseline: null, posHd1: null, posSd1: null, posCd1: null,
                        posTempBaseline: null, posTempHd1: null, posTempSd1: null, posTempCd1: null,
                        hasAdded: false, hasRemoved: false, rawRows: [],
                        // Worksheet reasons (from extract_worksheet_reasons.py) live on
                        // every raw row of a program; copy onto the aggregated view so
                        // changeReasonTooltipAttrs(p) can read them at render time.
                        reason_sd_change: r.reason_sd_change || '',
                        reason_hd_change: r.reason_hd_change || '',
                        // Governor's Message detail (extract_governor_message.py) —
                        // surfaced as a tooltip on the Gov's Request cell.
                        reason_gov: r.reason_gov || '',
                        reason_gov_title: r.reason_gov_title || '',
                        gov_not_concur: r.gov_not_concur || false,
                    });
                }
                const p = pMap.get(pid);
                p.d1 += r[d1Key] || 0;
                p.d2 += r[d2Key] || 0;
                p.hd1 += r[hd1Key] || 0;
                p.sd1 += r.amount_sd1 || 0;
                p.posBaseline = maxPos(p.posBaseline, r.positions_baseline);
                p.posHd1 = maxPos(p.posHd1, r.positions_hd1);
                p.posSd1 = maxPos(p.posSd1, r.positions_sd1);
                p.posCd1 = maxPos(p.posCd1, r.positions_cd1);
                p.posTempBaseline = maxPos(p.posTempBaseline, r.positions_temp_baseline);
                p.posTempHd1 = maxPos(p.posTempHd1, r.positions_temp_hd1);
                p.posTempSd1 = maxPos(p.posTempSd1, r.positions_temp_sd1);
                p.posTempCd1 = maxPos(p.posTempCd1, r.positions_temp_cd1);
                if (r.fund_category) p.funds.add(r.fund_category);
                if (r.section) p.sections.add(r.section);
                if (r.change_type === 'added') p.hasAdded = true;
                if (r.change_type === 'removed') p.hasRemoved = true;
                p.rawRows.push(r);
            }
            // For split programs (appear in multiple departments), augment this dept's
            // aggregation with records from other departments — but only for sections
            // that the current dept already has. This ensures the section/fund sub-rows
            // (and the program-level total) reflect the FULL program allocation, not just
            // the slice booked to this dept in the current draft.
            // Example: HMS220 Capital Improvement under HMS was $0 HD1 because the $68M
            // was booked under BED in HD1 and only transferred to HMS in SD1. With this
            // augmentation, HMS/HMS220 Capital now correctly shows $68M HD1.
            for (const p of pMap.values()) {
                if (!splitPrograms.has(p.program_id)) continue;
                // Save pre-augmentation (dept-scoped) totals so we can later compute
                // each program's individual contribution to the dept-vs-program mismatch.
                p.d1DeptScope  = p.d1;
                p.d2DeptScope  = p.d2;
                p.hd1DeptScope = p.hd1;
                p.sd1DeptScope = p.sd1;
                const mySections = new Set(p.rawRows.map(r => r.section));
                for (const r of activeData.comparisons) {
                    if (r.program_id !== p.program_id) continue;
                    if (r.department_code === p.department_code) continue;
                    if (!mySections.has(r.section)) continue;
                    p.d1  += r[d1Key]  || 0;
                    p.d2  += r[d2Key]  || 0;
                    p.hd1 += r[hd1Key] || 0;
                    p.sd1 += r.amount_sd1 || 0;
                    p.posBaseline = maxPos(p.posBaseline, r.positions_baseline);
                    p.posHd1 = maxPos(p.posHd1, r.positions_hd1);
                    p.posSd1 = maxPos(p.posSd1, r.positions_sd1);
                    p.posCd1 = maxPos(p.posCd1, r.positions_cd1);
                    p.posTempBaseline = maxPos(p.posTempBaseline, r.positions_temp_baseline);
                    p.posTempHd1 = maxPos(p.posTempHd1, r.positions_temp_hd1);
                    p.posTempSd1 = maxPos(p.posTempSd1, r.positions_temp_sd1);
                    p.posTempCd1 = maxPos(p.posTempCd1, r.positions_temp_cd1);
                    if (r.fund_category) p.funds.add(r.fund_category);
                    p.rawRows.push(r);
                }
            }
            return [...pMap.values()].map(p => {
                // For split programs (same program_id across multiple depts), the
                // cross-dept augmentation makes p.d1/p.d2 the combined total — which
                // nets to $0 change even when one dept lost $49.75M to another.
                // Show the dept-scoped slice instead so the actual movement is visible.
                const isSplit = p.d1DeptScope !== undefined;
                p.change = isSplit
                    ? (p.d2DeptScope  - p.d1DeptScope)
                    : (p.d2 - p.d1);
                // Display columns: show dept-scoped slice for split programs so the
                // Gov/HD1/SD1 cells are arithmetically consistent with the change cell.
                p.displayD1  = isSplit ? p.d1DeptScope  : p.d1;
                p.displayD2  = isSplit ? p.d2DeptScope  : p.d2;
                p.displayHD1 = isSplit ? p.hd1DeptScope : p.hd1;
                p.displaySD1 = isSplit ? p.sd1DeptScope : p.sd1;
                // Position counts are program-level (not dept-scoped); map each
                // active stage to its deduped count.
                const posOf = (amountKey) => {
                    switch (amountKey) {
                        case 'amount_baseline': return p.posBaseline;
                        case 'amount_hd1': return p.posHd1;
                        case 'amount_sd1': return p.posSd1;
                        case 'amount_cd1': return p.posCd1;
                        default: return null;
                    }
                };
                const posTempOf = (amountKey) => {
                    switch (amountKey) {
                        case 'amount_baseline': return p.posTempBaseline;
                        case 'amount_hd1': return p.posTempHd1;
                        case 'amount_sd1': return p.posTempSd1;
                        case 'amount_cd1': return p.posTempCd1;
                        default: return null;
                    }
                };
                p.posD1  = posOf(getD1Key());
                p.posD2  = posOf(getD2Key());
                p.posHD1 = p.posHd1;
                p.posSD1 = p.posSd1;
                p.posTempD1  = posTempOf(getD1Key());
                p.posTempD2  = posTempOf(getD2Key());
                p.posTempHD1 = p.posTempHd1;
                p.posTempSD1 = p.posTempSd1;
                p.isTransfer = isSplit && p.change !== 0;
                // Use dept-scoped values so split programs that are 100%
                // transferred OUT of this dept (d2DeptScope === 0 here even
                // though augmented p.d2 picked up sibling-dept rows) are
                // correctly tagged 'removed' — drives the badge under the
                // program's name. Non-split programs are unaffected
                // (displayD1/D2 === d1/d2).
                p.change_type = p.hasAdded   && p.displayD1 === 0 ? 'added'
                              : p.hasRemoved && p.displayD2 === 0 ? 'removed'
                              : 'modified';
                p.isMixed = p.sections.size > 1;
                p.section = p.isMixed ? 'Mixed' : [...p.sections][0] || '';
                return p;
            });
        };

        // Sub-row badge: section/fund rows don't carry change_type, so derive
        // the "new" / "removed" label from d1/d2 directly. Same visual as the
        // program-row typeBadge, just computed inline.
        const subRowBadge = (d1, d2) => {
            if ((d1 || 0) > 0 && (d2 || 0) === 0) return '<span class="badge badge-remove">removed</span>';
            if ((d1 || 0) === 0 && (d2 || 0) > 0) return '<span class="badge badge-add">new</span>';
            return '';
        };

        // --- Rows ---

        // Fund rows, the innermost level: one per fund among `rows`
        const fundRows = (rows, p, section, { deep, shown, attrs }) => {
            return [...groupBy(rows, r => r.fund_category || '(unknown)')].map(([fund, fundRecords]) => {
                const f = totals(fundRecords);
                const split = splitByFund.get(`${p.program_id}|${section}|${fund}`);
                return `<tr class="prog-fund-row${shown ? '' : ' hidden'}" data-dept="${p.department_code}" ${attrs}>
                    ${nameCell(`fund-indent${deep ? ' fund-indent-deep' : ''}`, `<span class="fund-chip" data-fund-cat="${escapeHtml(fund)}">${escapeHtml(fund)}</span>`
                        + buildPairChips(p.program_id, p.department_code, split) + subRowBadge(f.d1, f.d2))}
                    ${amountCells(f)}
                    ${changeCell(asChange(f.delta, split))}
                </tr>`;
            }).join('');
        };

        const programRows = (p, dept, deptOpen) => {
            // A split program pulls in its sibling departments' records (see
            // aggregatePrograms); the rows below it show this department's only.
            const own = p.rawRows.filter(r => r.department_code === p.department_code);
            const split = splitPrograms.get(p.program_id);
            const progKey = `${dept.code}:${p.program_id}`;
            const fundKey = `${progKey}:${p.section}`;
            const hasFunds = !p.isMixed && p.funds.size > 1;
            const open = p.isMixed ? autoExpand || expandedPrograms.has(progKey) : hasFunds && expandedFunds.has(fundKey);
            const badge = p.change_type === 'added' ? ' <span class="badge badge-add">new</span>'
                : p.change_type === 'removed' ? ' <span class="badge badge-remove">removed</span>' : '';
            const under = positionsUnder(p);
            under.d1 += govFlag(p);
            under.d2 += cd1CutFlag(p);

            let html = `<tr class="dept-detail-row${p.isMixed ? ' prog-group-row' : hasFunds ? ' prog-fund-group' : ''}${open ? ' open' : ''}${deptOpen ? '' : ' hidden'}" data-dept="${dept.code}" data-prog="${progKey}"${hasFunds ? ` data-fund-key="${fundKey}"` : ''}${split ? ` data-pair-key="${p.program_id}"` : ''}>
                ${nameCell('detail-indent', `<strong${purposeTooltipAttrs(p.program_id)}>${highlight(p.program_id, q)}</strong> ${highlight(displayName(p.program_name), q)}${buildDataNote(p.program_id, activeYear)}${badge}`,
                    (p.isMixed || hasFunds ? arrowBtn(open, `${p.isMixed ? 'Sections' : 'Funds'} in ${p.program_id}`) : '')
                    + (p.isMixed ? '<span class="section-chip">Mixed</span>' : sectionChip(p.section, p.program_id, dept.code))
                    + fundChip(p.funds) + buildPairChips(p.program_id, dept.code, split) + divergenceChipHtml(p))}
                ${amountCells({ d1: p.displayD1, hd1: p.displayHD1, sd1: p.displaySD1, d2: p.displayD2 }, under,
                    { d1: govCellAttrs(p, 'amount-cell'), d2: cd1CutCellAttrs(p, 'amount-cell') })}
                ${changeCell(asChange(p.change, p.isTransfer), changeReasonCellAttrs(p, 'change-bar'))}
            </tr>`;

            if (hasFunds) {
                html += fundRows(own, p, p.section, { shown: deptOpen && open, attrs: `data-fund-key="${fundKey}"` });
            } else if (p.isMixed) for (const section of [...p.sections].sort()) {
                const rows = own.filter(r => r.section === section);
                const s = totals(rows);
                const funds = new Set(rows.map(r => r.fund_category).filter(Boolean));
                const secSplit = splitBySection.get(`${p.program_id}|${section}`);
                const secKey = `${progKey}:${section}`;
                const secOpen = expandedFunds.has(secKey);
                const isGroup = funds.size > 1;
                html += `<tr class="prog-section-row${isGroup ? ' prog-fund-group' : ''}${isGroup && secOpen ? ' open' : ''}${deptOpen && open ? '' : ' hidden'}" data-dept="${dept.code}" data-prog="${progKey}"${isGroup ? ` data-fund-key="${secKey}"` : ''}>
                    ${nameCell('section-indent', (isGroup ? arrowBtn(secOpen, `Funds in ${p.program_id}, ${section}`) : '')
                        + sectionChip(section, p.program_id, dept.code) + fundChip(funds)
                        + buildPairChips(p.program_id, dept.code, secSplit) + subRowBadge(s.d1, s.d2))}
                    ${amountCells(s)}
                    ${changeCell(asChange(s.delta, secSplit))}
                </tr>`;
                if (isGroup) html += fundRows(rows, p, section, {
                    deep: true, shown: deptOpen && open && secOpen, attrs: `data-prog="${progKey}" data-fund-key="${secKey}"`,
                });
            }
            return html;
        };

        let bodyHtml = '';
        for (const dept of depts) {
            const isOpen = autoExpand || expandedDepts.has(dept.code);
            const programs = sortRows(aggregatePrograms(dept.rows), p => sortCol === 'program_name' ? p.program_name
                : { d1: p.displayD1, hd1: p.displayHD1, sd1: p.displaySD1, d2: p.displayD2 }[sortCol] ?? p.change,
                frozenProgOrder?.get(dept.code), p => p.program_id);

            // The department's number is its FULL change, so the rows sum to the
            // headline total and match the Senate Money Committee Report's
            // per-department figures. The bar splits it into what was really
            // added or cut and what moved to or from another department; the
            // hover card lists the programs behind each.
            const moved = programs.filter(p => p.isTransfer);
            const movedNet = moved.reduce((s, p) => s + p.change, 0);
            const movedGross = moved.reduce((s, p) => s + Math.abs(p.change), 0);

            bodyHtml += `<tbody class="dept-block" data-dept-block="${dept.code}">
            <tr class="dept-group-row${isOpen ? ' open' : ''}" data-dept="${dept.code}">
                ${nameCell('', officeName(dept.name, q), arrowBtn(isOpen, `Programs in ${dept.name}`)
                    + `<span>${highlight(dept.code, q)} · ${programs.length} program${programs.length === 1 ? '' : 's'}${movedGross ? ` · ${fmtAmount(movedGross)} moved` : ''}</span>`)}
                ${amountCells(dept, positionsUnder(dept))}
                ${changeCell({ real: dept.delta - movedNet, moved: movedNet },
                    ` class="change-bar" data-dept-bd="${_escAttr(buildDeptBreakdownHTML(dept.code, dept.name, programs, splitPrograms))}"`)}
            </tr>
            ${programs.map(p => programRows(p, dept, isOpen)).join('')}
            </tbody>`;
        }
        if (!depts.length) {
            bodyHtml = `<tbody><tr><td class="empty-row" colspan="${amountCols().length + 2}">${emptyText(find, filtered)}</td></tr></tbody>`;
        } else {
            // Positions add up across departments; null where none has any
            const sum = (key) => depts.reduce((s, d) => d[key] == null ? s : (s || 0) + d[key], null);
            const all = { d1: sum('d1'), hd1: sum('hd1'), sd1: sum('sd1'), d2: sum('d2') };
            for (const key of ['D1', 'HD1', 'SD1', 'D2']) {
                all[`pos${key}`] = sum(`pos${key}`);
                all[`posTemp${key}`] = sum(`posTemp${key}`);
            }
            bodyHtml += `<tbody class="totals-block"><tr class="totals-row">
                ${nameCell('', 'Total', `${depts.length} dept${depts.length === 1 ? '' : 's'}`)}
                ${amountCells(all, positionsUnder(all))}
                ${changeCell({ real: all.d2 - all.d1 }, undefined, false)}
            </tr></tbody>`;
        }

        // Every change the table can show, for the bar scale: the whole year,
        // so the bars keep their size while the reader filters, plus the rows
        // in view, where a filter can leave a department with a bigger change.
        const changes = [];
        for (const rows of [activeData.comparisons, data]) {
            const parts = new Map(), wholes = new Map();
            for (const r of rows) {
                const inProgram = r.program_id, inSection = `${inProgram}|${r.section || ''}`, inFund = `${inSection}|${r.fund_category || ''}`;
                for (const [key, split] of [[inProgram, splitPrograms], [inSection, splitBySection], [inFund, splitByFund]]) {
                    const id = `${r.department_code}:${key}`;
                    if (!parts.has(id)) parts.set(id, { real: 0, moved: 0 });
                    parts.get(id)[split.has(key) ? 'moved' : 'real'] += delta(r);
                }
                if (!wholes.has(r.department_code)) wholes.set(r.department_code, { real: 0, moved: 0 });
                wholes.get(r.department_code)[splitPrograms.has(inProgram) ? 'moved' : 'real'] += delta(r);
            }
            changes.push(...parts.values(), ...wholes.values());
        }

        // Fund detail table, grouped by fund type
        const fundGroups = [...groupBy(data, r => r.fund_type || '?')].map(([type, rows]) => ({
            type, rows, category: rows[0].fund_category || type, ...totals(rows),
            churn: rows.reduce((s, r) => s + Math.abs(r.change || 0), 0),
        })).sort((a, b) => (frozenFundOrder ? rankIn(frozenFundOrder, a.type) - rankIn(frozenFundOrder, b.type) : 0)
            || b.churn - a.churn);

        let fundHtml = '';
        for (const fg of fundGroups) {
            const isOpen = autoExpand || expandedFundTypes.has(fg.type);
            const fundNote = fg.type === 'C'
                ? ` <span class="fund-note" title="General obligation bonds are loans the state repays over time. Changes here reflect shifts in which capital projects get bond financing — not cuts to the underlying programs.">ℹ bond-financed capital projects</span>`
                : '';
            // Each program's share of this fund's total in the last stage
            const shares = stackedBarSvg(fg.rows.map(r => ({
                label: `${r.program_id || ''} ${displayName(r.program_name)}`.trim(),
                value: Math.abs(r[d2Key] || 0),
            })), fg.d2);
            fundHtml += `<tbody class="fund-block" data-fund-block="${fg.type}">
            <tr class="fund-group-row${isOpen ? ' open' : ''}" data-fund-type="${fg.type}">
                ${nameCell('', `<span class="fund-chip" data-fund-cat="${fg.category}">${fg.type}</span> ${fg.category}${fundNote}`,
                    `${arrowBtn(isOpen, `Programs paid from ${fg.category}`)}<span>${fg.rows.length} program${fg.rows.length === 1 ? '' : 's'}</span>${shares}`)}
                ${amountCells(fg)}
                ${trendCell(fg.delta, fg.d1)}
            </tr>
            ${fg.rows.map(r => {
                const row = totals([r]);
                return `<tr class="fund-detail-row${isOpen ? '' : ' hidden'}" data-fund-type="${fg.type}">
                    ${nameCell('detail-indent', `<strong${purposeTooltipAttrs(r.program_id)}>${highlight(r.program_id || '', q)}</strong> ${highlight(displayName(r.program_name), q)}`, divergenceChipHtml(r))}
                    ${amountCells(row)}
                    ${trendCell(row.delta, row.d1, changeReasonCellAttrs(row.delta !== 0 ? r : null, 'amount-cell'))}
                </tr>`;
            }).join('')}
            </tbody>`;
        }
        if (fundGroups.length) {
            const all = totals(data);
            fundHtml += `<tbody class="totals-block"><tr class="totals-row">
                ${nameCell('', 'Total', `${fundGroups.length} fund type${fundGroups.length === 1 ? '' : 's'}`)}
                ${amountCells(all)}
                ${trendCell(all.delta, all.d1)}
            </tr></tbody>`;
        }

        const cols = amountCols();
        const head = (col, label, opts) => sortHead('data-sort', col, sortCol === col, sortDir, label, opts);
        const yearToggle = draftComparisonData && draftComparisonDataFY27
            ? `<span class="fy-inline-toggle" id="fy-inline-toggle">${[26, 27].map(y =>
                `<button type="button" class="fy-inline-btn${activeYear === y ? ' active' : ''}" data-fy-inline="${y}">20${y}</button>`).join('')}</span>` : '';

        document.getElementById('draft-results').innerHTML = `
            <div class="table-scroll">
            <table class="data-table bar-table stack-table" id="draft-table" data-cols="${cols.length}" style="${barScale(changes)}">
                <thead><tr>
                    ${head('program_name', 'Program', { cls: 'th-program-col', after: yearToggle })}
                    ${cols.map(([key, label]) => head(key, label, { cls: 'amount-cell' })).join('')}
                    ${head('change', 'Change', { cls: 'change-bar', below: changeSpan() })}
                </tr></thead>
                ${bodyHtml}
            </table>
            </div>
            <div class="table-export-row"><button class="action-link export-btn" id="export-drafts">Export CSV</button></div>`;

        document.getElementById('fund-detail-section').innerHTML = !fundGroups.length ? '' : `
            <h3 class="fund-detail-heading"><span class="has-tooltip" data-tooltip="Chip color = where the money comes from:&#10;&#10;● State General — A (general fund tax revenue)&#10;● State Dedicated — B, T, W (state funds set aside for a purpose)&#10;● Federal — N, P (US government money)&#10;● Borrowed — C, E (state takes on bond debt)&#10;● Transfers / Other — U, S, R, X&#10;&#10;Letter codes:&#10;A — General funds for everyday state spending&#10;B — Special funds set aside for specific purposes&#10;C — General obligation bond funds for public projects&#10;E — Revenue bond funds repaid from project earnings&#10;N/P — Federal aid from the U.S. government&#10;S — County funds from county governments&#10;T — Trust funds held for specific long-term purposes&#10;U — Interdepartmental transfers between state agencies&#10;W — Revolving funds replenished by program revenue&#10;R — Private contributions and grants&#10;X — Miscellaneous other funds">Fund Detail</span></h3>
            <div class="table-scroll">
            <table class="data-table stack-table" id="fund-detail-table" data-cols="${cols.length}">
                <thead><tr>
                    <th>Fund / Program</th>
                    ${cols.map(([, label]) => `<th class="amount-cell">${label}</th>`).join('')}
                    <th class="amount-cell">Change${changeSpan()}</th>
                </tr></thead>
                ${fundHtml}
            </table>
            </div>
            <div class="table-export-row"><button class="action-link export-btn" id="export-fund-detail">Export CSV</button></div>`;

        const note = !q ? '' : [depts.length && aliasNote(find, c => deptName(c), programTitle), everyTab(find.raw)].filter(Boolean).join(' ');
        const noteEl = document.getElementById('draft-note');
        noteEl.innerHTML = note;
        noteEl.hidden = !note;

        window._lastDraftResults = data;
        window._lastDraftMeta = meta;

        renderProjects();

        // Persist current state to URL so the view is shareable
        syncUrlState();

        // Re-evaluate whether each table needs its own scroll pane (deferred:
        // syncTableScrollMode is defined in the init block below, and the
        // toggle needs post-layout widths anyway).
        setTimeout(() => window.syncTableScrollMode?.(), 0);
    };

    // --- Render Section 14 capital projects section ---

    // Normalize a project name for cross-source matching:
    // Normalise project names for Gov PDF ↔ HD1/SD1 matching.
    // Handles: "LUMP SUM" prefix, leading numeric codes ("009 ", "- "),
    // trailing island/statewide suffixes (", OAHU" etc.), "&" → "AND",
    // ", AND" → " AND", and common abbreviations used in the Gov PDF.
    const normProjectName = (s) => {
        const ABBR = {
            // Common
            PLNS:'PLANS', DSGN:'DESIGN', CONSTR:'CONSTRUCTION', EQUIP:'EQUIPMENT',
            INFSN:'INFUSION', RNTL:'RENTAL', HSING:'HOUSING', HSNG:'HOUSING',
            RVLVING:'REVOLVING', RVLVNG:'REVOLVING', FND:'FUND',
            RENVTNS:'RENOVATIONS', UPGRDS:'UPGRADES',
            DEPT:'DEPARTMENT', DVLPMNT:'DEVELOPMENT', PRDVLPMNT:'PREDEVELOPMENT',
            // Added for better gov-PDF matching
            LND:'LAND', ACQSTN:'ACQUISITION', DIV:'DIVISION',
            CNSERVTN:'CONSERVATION', CNTR:'CENTER', CORR:'CORRECTIONAL',
            RENOV:'RENOVATION', RENOVN:'RENOVATION', UPGR:'UPGRADES',
            IMPS:'IMPROVEMENTS', IMPRVMNT:'IMPROVEMENT', INCL:'INCLUDING',
            MED:'MEDICAL', HLTH:'HEALTH', FAC:'FACILITY', FACS:'FACILITIES',
            BLDG:'BUILDING', BLDGS:'BUILDINGS',
        };
        const ABBR_KEYS = Object.keys(ABBR).join('|');
        const LOC = /,\s*(OAHU|HAWAII|MAUI|KAUAI|MOLOKAI|LANAI|STATEWIDE|ALL ISLANDS)\s*$/i;
        let n = (s || '')
            .replace(/^LUMP\s+SUM\s+/i, '')   // "LUMP SUM …"
            .replace(/^\d+\s+/,        '')    // "009 …", "1 …"
            .replace(/^-\s+/,          '')    // "- …"
            .trim().toUpperCase().replace(/\s+/g, ' ')
            .replace(LOC, '')                 // trailing location
            .replace(/,\s*AND\b/g, ' AND')    // ", AND" → " AND"
            .replace(/\s*&\s*/g, ' AND ')     // "&" → "AND"
            .replace(/,/g, '');                // drop remaining commas (punctuation varies)
        // Expand abbreviations (whole-word only)
        n = n.replace(new RegExp('\\b(' + ABBR_KEYS + ')\\b', 'g'), m => ABBR[m] || m);
        // "FAC-WIDE" → "FACILITY-WIDE" (hyphen compound)
        n = n.replace(/\bFAC-WIDE\b/g, 'FACILITY-WIDE');
        return n.replace(/\s+/g, ' ').trim();
    };

    const renderProjects = () => {
        const listEl = document.getElementById('projects-list');
        const sectionEl = document.getElementById('projects-section');
        if (!listEl || !sectionEl) return;

        if (!activeProjects || !activeProjects.projects_by_program) {
            sectionEl.style.display = 'none';
            return;
        }
        sectionEl.style.display = '';

        const meta = activeProjects.metadata;
        // Always keep HD1/SD1 keys for the bill-draft comparison columns
        const hd1Key = `amount_${meta.draft1.toLowerCase()}`; // 'amount_hd1'
        const sd1Key = `amount_${meta.draft2.toLowerCase()}`; // 'amount_sd1'

        // Which fiscal year are we displaying? (drives the gov amount key)
        const govFyKey = activeData.metadata.fiscal_year === 2026 ? 'amount_fy2026' : 'amount_fy2027';

        // Build gov lookup: "(program_id):(normed_name):(fund_category)" → gov amount
        // Only populated when stageOn.gov and governor_projects data is loaded.
        const govMap = new Map();
        // Secondary lookup: "(program_id):(normed_name)" → {fund_category → amount}
        // Used as fallback when fund_category differs between gov and HD1.
        const govByProgName = new Map();
        if (stageOn.gov && governorProjectsData && governorProjectsData.projects_by_program) {
            for (const projs of Object.values(governorProjectsData.projects_by_program)) {
                for (const p of projs) {
                    const nm = normProjectName(p.project_name);
                    const k = `${p.program_id}:${nm}:${p.fund_category}`;
                    const amt = p[govFyKey] || 0;
                    govMap.set(k, (govMap.get(k) || 0) + amt);
                    const pk = `${p.program_id}:${nm}`;
                    if (!govByProgName.has(pk)) govByProgName.set(pk, new Map());
                    const fm = govByProgName.get(pk);
                    fm.set(p.fund_category, (fm.get(p.fund_category) || 0) + amt);
                }
            }
        }

        // Program-level Gov CIP totals from governor_request.json.
        // Used as the authoritative d1 for dept-level summary rows when stageOn.gov,
        // because project-name mismatches (abbreviations, truncation) cause govMap
        // lookups to return null for many projects, making the summed total show $0.
        const govCipProgTotals = new Map(); // program_id → total for govFyKey
        if (stageOn.gov && governorRequestData) {
            for (const r of governorRequestData) {
                if (r.section !== 'Capital Improvement') continue;
                govCipProgTotals.set(r.program_id,
                    (govCipProgTotals.get(r.program_id) || 0) + (r[govFyKey] || 0));
            }
        }

        // Determine the effective d1/d2 labels matching the program-level comparison table
        const projD1Label = stageOn.gov ? "Gov's Req." : meta.draft1;
        const projD2Label = stageOn.sd1 ? meta.draft2 : meta.draft1;
        const showProjHD1 = stageOn.gov && stageOn.hd1 && stageOn.sd1; // middle HD1 column

        // Flatten all projects and group by department_code
        const deptMap = new Map(); // deptCode → { code, name, projects[] }
        for (const projects of Object.values(activeProjects.projects_by_program)) {
            for (const pr of projects) {
                const dc = pr.department_code || '(unknown)';
                if (!deptMap.has(dc)) {
                    deptMap.set(dc, {
                        code: dc,
                        name: deptName(dc, pr.department_name),
                        projects: [],
                    });
                }
                deptMap.get(dc).projects.push(pr);
            }
        }

        // Helper functions hoisted before loop so they can be used for dept-level sorting
        const getGovAmt = (pr) => {
            if (!stageOn.gov || govMap.size === 0) return null;
            const hName = normProjectName(pr.project_name);
            const k = `${pr.program_id}:${hName}:${pr.fund_category}`;
            if (govMap.has(k)) return govMap.get(k);
            // Bidirectional prefix match (min 25 chars overlap).
            // Covers both gov PDF truncation and HD1 truncation cases.
            const prefix = `${pr.program_id}:`;
            const suffix = `:${pr.fund_category}`;
            for (const [gk, val] of govMap) {
                if (!gk.startsWith(prefix) || !gk.endsWith(suffix)) continue;
                const gName = gk.slice(prefix.length, gk.length - suffix.length);
                if (gName.length >= 25 && hName.startsWith(gName)) return val;
                if (hName.length >= 25 && gName.startsWith(hName)) return val;
            }
            // Name-only fallback: same program + same normed name, but fund_category
            // differs. Returns the largest non-zero amount under that (program,name) key.
            // Covers cases like TRN501 where HD1 lists a project under one fund and the
            // gov splits it across multiple funds (Federal vs Revenue Bond etc.).
            const pk = `${pr.program_id}:${hName}`;
            if (govByProgName.has(pk)) {
                let best = 0;
                for (const v of govByProgName.get(pk).values()) {
                    if (v > best) best = v;
                }
                return best;
            }
            return null;
        };
        // Note: getD1Amt is used for per-project sorting before the fallback
        // map is populated, so it falls back to 0 on unmatched projects.
        // The render loop uses resolveGovAmt() below for the actual display value.
        const getD1Amt = (pr) => stageOn.gov ? (getGovAmt(pr) ?? 0) : (pr[hd1Key] || 0);
        const getD2Amt = (pr) => stageOn.sd1 ? (pr[sd1Key] || 0) : (pr[hd1Key] || 0);

        // Helper: program-level gov total for a set of projects (uses govCipProgTotals)
        const govD1ForProjects = (projects) => {
            const seen = new Set();
            let total = 0;
            for (const pr of projects) {
                if (!seen.has(pr.program_id)) {
                    seen.add(pr.program_id);
                    total += govCipProgTotals.get(pr.program_id) || 0;
                }
            }
            return total;
        };

        // Pro-rata Gov fallback: for projects whose names don't match the
        // governor's project list (abbreviations, truncation, Section 14 /
        // worksheet wording differences), distribute the program's Gov total
        // across unmatched projects proportional to their HD1 amount. This
        // preserves program totals and surfaces a Gov figure for every row
        // instead of showing "—" on nearly every project in a program.
        const govFallback = new Map(); // pr → fallback amount
        if (stageOn.gov && govCipProgTotals.size > 0) {
            const byProg = new Map();
            for (const d of deptMap.values()) {
                for (const pr of d.projects) {
                    if (!byProg.has(pr.program_id)) byProg.set(pr.program_id, []);
                    byProg.get(pr.program_id).push(pr);
                }
            }
            for (const [pid, projs] of byProg) {
                const progTotal = govCipProgTotals.get(pid) || 0;
                if (progTotal <= 0) continue;
                let matchedSum = 0;
                const unmatched = [];
                for (const pr of projs) {
                    const m = getGovAmt(pr);
                    if (m !== null) matchedSum += m;
                    else unmatched.push(pr);
                }
                if (unmatched.length === 0) continue;
                const leftover = progTotal - matchedSum;
                if (leftover <= 0) continue;
                const unmatchedHd1Sum = unmatched.reduce((s, pr) => s + (pr[hd1Key] || 0), 0);
                if (unmatchedHd1Sum > 0) {
                    for (const pr of unmatched) {
                        govFallback.set(pr, leftover * ((pr[hd1Key] || 0) / unmatchedHd1Sum));
                    }
                } else {
                    const each = leftover / unmatched.length;
                    for (const pr of unmatched) govFallback.set(pr, each);
                }
            }
        }
        // Resolve a project's Gov amount, preferring the exact/fuzzy name match
        // and falling back to the pro-rata estimate when no name match exists.
        const resolveGovAmt = (pr) => {
            const direct = getGovAmt(pr);
            if (direct !== null) return direct;
            if (govFallback.has(pr)) return govFallback.get(pr);
            return null;
        };

        // Inject "orphan" governor projects: projects that appear in the gov
        // CIP request with a non-zero amount but have NO matching HD1/SD1 row.
        // Without this, those gov amounts show up in the dept-level delta but
        // are invisible at the project level — every row shows $0 change while
        // the summary shows e.g. −$1.5M (AGR141 Wahiawa Dam dropped in HD1).
        // Parallels injectOrphans() in the main comparison table.
        if (stageOn.gov && governorProjectsData && governorProjectsData.projects_by_program) {
            // Track which govMap keys were "consumed" by an existing HD1 project.
            // Use the same direct + fuzzy logic as getGovAmt so we don't inject
            // a duplicate for a project the fuzzy matcher already handled.
            const consumedGovKeys = new Set();
            for (const d of deptMap.values()) {
                for (const pr of d.projects) {
                    const nm = normProjectName(pr.project_name);
                    const directKey = `${pr.program_id}:${nm}:${pr.fund_category}`;
                    if (govMap.has(directKey)) {
                        consumedGovKeys.add(directKey);
                    } else {
                        // Mark fuzzy-matched keys consumed
                        const prefix = `${pr.program_id}:`;
                        const suffix = `:${pr.fund_category}`;
                        for (const gk of govMap.keys()) {
                            if (!gk.startsWith(prefix) || !gk.endsWith(suffix)) continue;
                            const gName = gk.slice(prefix.length, gk.length - suffix.length);
                            if (gName.length >= 25 && nm.startsWith(gName)) { consumedGovKeys.add(gk); break; }
                            if (nm.length >= 25 && gName.startsWith(nm)) { consumedGovKeys.add(gk); break; }
                        }
                    }
                }
            }
            // Scan gov projects; inject any with a positive FY amount not consumed.
            for (const projs of Object.values(governorProjectsData.projects_by_program)) {
                for (const gp of projs) {
                    const amt = gp[govFyKey] || 0;
                    if (amt <= 0) continue;
                    const nm = normProjectName(gp.project_name);
                    const k  = `${gp.program_id}:${nm}:${gp.fund_category}`;
                    if (consumedGovKeys.has(k)) continue;
                    // Also skip if any fuzzy match against deptMap projects would cover it
                    const prefix = `${gp.program_id}:`;
                    const suffix = `:${gp.fund_category}`;
                    let fuzzyCovered = false;
                    for (const ck of consumedGovKeys) {
                        if (!ck.startsWith(prefix) || !ck.endsWith(suffix)) continue;
                        const ckName = ck.slice(prefix.length, ck.length - suffix.length);
                        if (ckName.length >= 25 && nm.startsWith(ckName)) { fuzzyCovered = true; break; }
                        if (nm.length >= 25 && ckName.startsWith(nm)) { fuzzyCovered = true; break; }
                    }
                    if (fuzzyCovered) continue;
                    // Inject a synthetic "removed" project row
                    const dc = gp.department_code || '(unknown)';
                    if (!deptMap.has(dc)) {
                        deptMap.set(dc, {
                            code: dc,
                            name: deptName(dc, gp.department_name),
                            projects: [],
                        });
                    }
                    const progName = activeData.comparisons.find(r => r.program_id === gp.program_id)?.program_name || '';
                    deptMap.get(dc).projects.push({
                        project_id: gp.project_id,
                        project_name: gp.project_name,
                        program_id: gp.program_id,
                        program_name: progName,
                        department_code: dc,
                        department_name: gp.department_name || '',
                        fund_category: gp.fund_category || '',
                        fund_type: gp.fund_type || '',
                        [hd1Key]: 0,
                        [sd1Key]: 0,
                        change_type: 'removed',
                        scope: '',
                        _gov_orphan: true,
                    });
                }
            }
        }

        // Sort depts by projSortCol using pre-computed aggregate totals
        const depts = [...deptMap.values()].map(d => {
            // Use program-level gov totals for d1 so sorting is correct even when
            // individual project names don't match govMap (abbreviations, truncation)
            const d1  = stageOn.gov ? govD1ForProjects(d.projects)
                                  : d.projects.reduce((s, pr) => s + (pr[hd1Key] || 0), 0);
            const d2  = d.projects.reduce((s, pr) => s + getD2Amt(pr), 0);
            const hd1 = d.projects.reduce((s, pr) => s + (pr[hd1Key] || 0), 0);
            return { ...d, _d1: d1, _d2: d2, _hd1: hd1, _delta: d2 - d1 };
        }).sort((a, b) => {
            if (frozenProjDeptOrder) {
                const ra = rankIn(frozenProjDeptOrder, a.code);
                const rb = rankIn(frozenProjDeptOrder, b.code);
                if (ra !== rb) return ra - rb;
            }
            const getVal = (d) => {
                if (projSortCol === 'd1')     return d._d1;
                if (projSortCol === 'd2')     return d._d2;
                if (projSortCol === 'hd1')    return d._hd1;
                if (projSortCol === 'change') return d._delta;
                return d.code.toLowerCase(); // program / project / default → by dept code
            };
            const va = getVal(a), vb = getVal(b);
            if (typeof va === 'string') return projSortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
            return projSortDir === 'abs' ? Math.abs(vb) - Math.abs(va) : projSortDir === 'asc' ? va - vb : vb - va;
        });

        // Filter by current search query
        const find = findMatcher(draftSearchEl.value), q = find.q;

        let bodyRows = '';
        let visibleCount = 0;
        let totalsD1 = 0, totalsD2 = 0, totalsHD1 = 0, totalsProjCount = 0;
        // For stageOn.gov footer: programs may appear under multiple depts (e.g.
        // BED170 → BED+AGS). Per-dept d1Total uses program-level rollup, so
        // summing it across depts double-counts cross-dept programs. Track which
        // programs we've already counted globally to dedupe the footer total.
        const globalProgsSeenForD1 = new Set();

        for (const dept of depts) {
            // Apply search filter per project
            const filteredProjects = q
                ? dept.projects.filter(pr =>
                    find.row(dept.code, pr.program_id, dept.code, dept.name, pr.program_id, pr.program_name, pr.project_name))
                : [...dept.projects];

            if (filteredProjects.length === 0) continue;
            visibleCount++;
            bodyRows += `<tbody class="dept-block" data-dept-block="${dept.code}">`;

            // Sort by user-selected column. For Gov d1, use the resolved
            // amount (incl. pro-rata fallback) so sort order matches display.
            const sortD1 = (pr) => stageOn.gov ? (resolveGovAmt(pr) ?? 0) : (pr[hd1Key] || 0);
            filteredProjects.sort((a, b) => {
                const getVal = (pr) => {
                    if (projSortCol === 'd1')      return sortD1(pr);
                    if (projSortCol === 'd2')      return getD2Amt(pr);
                    if (projSortCol === 'hd1')     return pr[hd1Key] || 0;
                    if (projSortCol === 'change')  return getD2Amt(pr) - sortD1(pr);
                    if (projSortCol === 'program') return (pr.program_id || '').toLowerCase();
                    if (projSortCol === 'project') return (pr.project_name || '').toLowerCase();
                    return Number(pr.project_id) || 0;
                };
                const va = getVal(a), vb = getVal(b);
                if (typeof va === 'string')
                    return projSortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
                return projSortDir === 'abs' ? Math.abs(vb) - Math.abs(va) : projSortDir === 'asc' ? va - vb : vb - va;
            });

            // Gov d1 uses program-level governor_request.json totals so the dept summary
            // row is correct even when individual project names don't match govMap.
            const d1Total = stageOn.gov ? govD1ForProjects(filteredProjects)
                                      : filteredProjects.reduce((s, pr) => s + (pr[hd1Key] || 0), 0);
            const d2Total  = filteredProjects.reduce((s, pr) => s + getD2Amt(pr), 0);
            const hd1Total = filteredProjects.reduce((s, pr) => s + (pr[hd1Key] || 0), 0);
            // For stageOn.gov, dedupe program_id GLOBALLY across depts in the
            // footer total — three CIP programs (BED170, PSD900, HMS220) own
            // projects under multiple depts and would otherwise be summed twice.
            if (stageOn.gov) {
                for (const pr of filteredProjects) {
                    if (!globalProgsSeenForD1.has(pr.program_id)) {
                        globalProgsSeenForD1.add(pr.program_id);
                        totalsD1 += govCipProgTotals.get(pr.program_id) || 0;
                    }
                }
            } else {
                totalsD1 += d1Total;
            }
            totalsD2 += d2Total;
            totalsHD1 += hd1Total;
            totalsProjCount += filteredProjects.length;
            const delta = d2Total - d1Total;
            const isOpen = expandedProjectPrograms.has(dept.code);

            // Hover card for the dept change cell: the projects behind it.
            // Same data-dept-bd attribute + initDeptBreakdownCardHandlers
            // infrastructure as the program-level comparison table.
            const projDeptBdHtml = (() => {
                const rows = filteredProjects
                    .map(pr => ({ pr, change: getD2Amt(pr) - sortD1(pr) }))
                    .filter(r => r.change !== 0)
                    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
                if (!rows.length) return '';
                const section = (label, kind, bucket) => !bucket.length ? ''
                    : bdSection(label, kind, fmtChange(bucket.reduce((s, r) => s + r.change, 0)), bucket.map(({ pr, change }) =>
                        bdRow(`#${pr.project_id}`, pr.project_name || '', fmtChange(change), {
                            badge: pr.change_type === 'added' ? ' <span class="badge badge-add">new</span>'
                                : pr.change_type === 'removed' ? ' <span class="badge badge-remove">removed</span>' : '',
                        })).join(''));
                return bdHeader(dept.code, dept.name)
                    + section('Increases', 'add', rows.filter(r => r.change > 0))
                    + section('Reductions', 'cut', rows.filter(r => r.change < 0))
                    + bdNet(fmtChange(delta));
            })();

            bodyRows += `<tr class="dept-group-row project-dept-row${isOpen ? ' open' : ''}" data-project-dept="${dept.code}">
                <td colspan="4"><div class="row-name">${officeName(dept.name, q)}</div>
                    <div class="row-meta">${arrowBtn(isOpen, `Projects in ${dept.name}`)}<span>${highlight(dept.code, q)} · ${filteredProjects.length} project${filteredProjects.length === 1 ? '' : 's'}</span></div></td>
                <td class="amount-cell">${fmtHtml(d1Total)}</td>
                ${showProjHD1 ? `<td class="amount-cell">${fmtHtml(hd1Total)}</td>` : ''}
                <td class="amount-cell">${fmtHtml(d2Total)}</td>
                <td class="amount-cell"${projDeptBdHtml ? ` data-dept-bd="${_escAttr(projDeptBdHtml)}"` : ''}>${fmtChange(delta)}</td>
            </tr>`;

            // Individual project rows (hidden until dept expanded)
            for (const pr of filteredProjects) {
                const govAmt = resolveGovAmt(pr);
                const change = getD2Amt(pr) - sortD1(pr);
                const badge = pr.change_type === 'added' ? ' <span class="badge badge-add">new</span>'
                    : pr.change_type === 'removed' ? ' <span class="badge badge-remove">removed</span>' : '';
                bodyRows += `<tr class="project-row${isOpen ? '' : ' hidden'}" data-project-dept="${dept.code}">
                    <td class="project-program-cell"><strong${purposeTooltipAttrs(pr.program_id)}>${highlight(pr.program_id, q)}</strong><div class="project-prog-name">${highlight(displayName(pr.program_name), q)}</div></td>
                    <td class="project-num">${pr.project_id}</td>
                    <td class="project-title"><div class="project-name">${highlight(pr.project_name, q)}${badge}</div>${pr.scope ? `<div class="project-scope">${pr.scope}</div>` : ''}</td>
                    <td><span class="fund-chip" data-fund-cat="${pr.fund_category || ''}">${shortFund(pr.fund_category)}</span></td>
                    <td class="amount-cell">${stageOn.gov ? (govAmt === null ? '—' : fmtHtml(govAmt)) : fmtHtml(pr[hd1Key] || 0)}</td>
                    ${showProjHD1 ? `<td class="amount-cell">${fmtHtml(pr[hd1Key] || 0)}</td>` : ''}
                    <td class="amount-cell">${fmtHtml(getD2Amt(pr))}</td>
                    <td class="amount-cell">${fmtChange(change)}</td>
                </tr>`;
            }
            bodyRows += `</tbody>`;
        }

        if (visibleCount === 0) {
            listEl.innerHTML = `<div class="empty-state"><p>No capital projects match the current filter.</p></div>`;
            return;
        }
        bodyRows += `<tbody class="totals-block"><tr class="totals-row">
            <td colspan="4"><div class="row-name">Total</div><div class="row-meta">${totalsProjCount} project${totalsProjCount === 1 ? '' : 's'} · ${visibleCount} dept${visibleCount === 1 ? '' : 's'}</div></td>
            <td class="amount-cell">${fmtHtml(totalsD1)}</td>
            ${showProjHD1 ? `<td class="amount-cell">${fmtHtml(totalsHD1)}</td>` : ''}
            <td class="amount-cell">${fmtHtml(totalsD2)}</td>
            <td class="amount-cell">${fmtChange(totalsD2 - totalsD1)}</td>
        </tr></tbody>`;

        const head = (col, label, opts) => sortHead('data-sort-proj', col, projSortCol === col, projSortDir, label, opts);
        const projYear = activeProjects === projectsDataFY26 ? 26 : 27;
        const yearToggle = projectsDataFY26 && projectsDataFY27
            ? `<span class="fy-inline-toggle">${[26, 27].map(y =>
                `<button type="button" class="fy-inline-btn${projYear === y ? ' active' : ''}" data-fy-inline="${y}">20${y}</button>`).join('')}</span>` : '';
        listEl.innerHTML = `<table class="data-table project-table stack-table">
            <thead><tr>
                ${head('program', 'Program', { cls: 'th-program-col', after: yearToggle })}
                <th>#</th>
                ${head('project', 'Project')}
                <th>Fund</th>
                ${head('d1', stageOn.gov ? projD1Label : meta.draft1, { cls: 'amount-cell' })}
                ${showProjHD1 ? head('hd1', 'HD1', { cls: 'amount-cell' }) : ''}
                ${head('d2', projD2Label, { cls: 'amount-cell' })}
                ${head('change', 'Change', { cls: 'amount-cell', below: `<span class="th-sub">${projD1Label} → ${projD2Label}</span>` })}
            </tr></thead>
            ${bodyRows}
        </table>`;
    };

    // --- Toolbar: which programs, search, and the Section and Fund menus ---

    const filterMenus = [
        { id: 'filter-section', name: 'Section', options: getAllSections, picked: () => checkedSections, pick: (set) => { checkedSections = set; } },
        { id: 'filter-fund', name: 'Fund', options: getAllFunds, picked: () => checkedFunds, pick: (set) => { checkedFunds = set; } },
    ].map(m => ({ ...m, el: document.getElementById(m.id) }));

    // Button text and ticks follow the state. The boxes are rebuilt only when
    // the choices change, so an open menu stays put while the reader ticks.
    const syncFilterMenus = () => {
        for (const { el, name, options, picked } of filterMenus) {
            const all = options(), on = picked();
            el.querySelector('.tool-menu-btn').textContent = on ? `${name} (${on.size}/${all.length})` : name;
            const panel = el.querySelector('.tool-menu-panel');
            if (panel.dataset.options !== all.join('|')) {
                panel.dataset.options = all.join('|');
                panel.innerHTML = all.map(o =>
                    `<label><input type="checkbox" value="${escapeHtml(o)}"> ${escapeHtml(o)}</label>`).join('');
            }
            for (const box of panel.querySelectorAll('input')) box.checked = !on || on.has(box.value);
        }
    };
    const openMenu = (menu) => {
        for (const { el } of filterMenus) {
            el.classList.toggle('open', el === menu);
            el.querySelector('.tool-menu-btn').setAttribute('aria-expanded', el === menu);
        }
        if (!menu) return;
        // Slide the list left when it would run off a narrow screen
        const panel = menu.querySelector('.tool-menu-panel');
        panel.style.left = '0';
        const over = panel.getBoundingClientRect().right - (document.documentElement.clientWidth - 20);
        if (over > 0) panel.style.left = `${-over}px`;
    };
    for (const { el, pick } of filterMenus) {
        const btn = el.querySelector('.tool-menu-btn');
        btn.addEventListener('click', () => openMenu(el.classList.contains('open') ? null : el));
        el.querySelector('.tool-menu-panel').addEventListener('change', () => {
            const boxes = [...el.querySelectorAll('input')];
            const on = boxes.filter(b => b.checked).map(b => b.value);
            pick(on.length === boxes.length ? null : new Set(on));
            render();
        });
        el.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            openMenu(null);
            btn.focus();
        });
    }
    document.addEventListener('click', (e) => { if (!e.target.closest('.tool-menu')) openMenu(null); }, { signal });
    draftFilterEl.addEventListener('change', () => render());
    draftSearchEl.addEventListener('input', () => {
        render();
        // Typing from further down the page: the first match goes right under the search box
        const bar = draftSearchEl.closest('.search-row').getBoundingClientRect().bottom;
        const first = resultsEl.getBoundingClientRect().top;
        if (first < bar - 4) Place.scrollTo(Place.scrollTop() + first - bar);
        Place.repin?.();
    });

    // --- Clicks and hovers inside the tables ---

    const resultsEl = document.getElementById('draft-results');

    // Opens or closes a row of the main table, then walks down its department:
    // a row shows when every row above it, up to the department, is open.
    const toggleRow = (row, openSet, key) => {
        const open = !row.classList.contains('open');
        openSet[open ? 'add' : 'delete'](key);
        setRowOpen(row, open);
        let dept = false, prog = false, group = false;
        for (const tr of row.parentElement.rows) {
            const is = (cls) => tr.classList.contains(cls);
            const show = (shown) => { tr.classList.toggle('hidden', !shown); return shown && is('open'); };
            if (is('dept-group-row')) dept = is('open');
            else if (is('dept-detail-row')) prog = group = show(dept);
            else if (is('prog-section-row')) group = show(prog);
            else show(group);
        }
    };
    // The other two tables have one level: a group row and the rows under it.
    const toggleGroup = (row, openSet, key) => {
        const open = !row.classList.contains('open');
        openSet[open ? 'add' : 'delete'](key);
        setRowOpen(row, open);
        for (const tr of row.parentElement.rows) if (tr !== row) tr.classList.toggle('hidden', !open);
    };
    const scrollToRow = (selector) => requestAnimationFrame(() => {
        comparePage.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    comparePage.addEventListener('click', (e) => {
        const hit = (selector) => e.target.closest(selector);

        const meant = hit('[data-meant]');
        if (meant) {
            draftSearchEl.value = meant.dataset.meant;
            render();
            return draftSearchEl.focus();
        }
        if (hit('[data-clear-filters]')) {
            checkedSections = checkedFunds = null;
            draftFilterEl.value = 'all';
            render();
            return draftSearchEl.focus();
        }

        // Year switch inside a table head
        const year = hit('[data-fy-inline]');
        if (year) return setYear(Number(year.dataset.fyInline));

        // Paired-department chip: open that department and go to it
        const pairChip = hit('.pair-chip');
        if (pairChip) {
            const dept = pairChip.dataset.scrollDept;
            expandedDepts.add(dept);
            render();
            return scrollToRow(`.dept-group-row[data-dept="${dept}"]`);
        }
        // "Capital Improvement →": open that department's projects and go to them
        const projectsChip = hit('[data-scroll-projects]');
        if (projectsChip) {
            const dept = projectsChip.dataset.scrollProjects;
            expandedProjectPrograms.add(dept);
            renderProjects();
            return scrollToRow(`.project-dept-row[data-project-dept="${dept}"]`);
        }

        // Column heads. A fresh render replaces the button, so focus is put back.
        const th = hit('th[data-sort]');
        if (th) {
            const col = th.dataset.sort;
            sortDir = sortCol === col ? nextDir(col, sortDir) : firstDir(col);
            sortCol = col;
            frozenDeptOrder = null;
            frozenProgOrder = null;
            render();
            return resultsEl.querySelector(`th[data-sort="${col}"] button`).focus({ preventScroll: true });
        }
        const projTh = hit('th[data-sort-proj]');
        if (projTh) {
            const col = projTh.dataset.sortProj;
            projSortDir = projSortCol === col ? nextDir(col, projSortDir) : firstDir(col);
            projSortCol = col;
            frozenProjDeptOrder = null;
            renderProjects();
            return comparePage.querySelector(`th[data-sort-proj="${col}"] button`).focus({ preventScroll: true });
        }

        // Rows that open
        const row = hit('tr');
        if (!row) return;
        const { dept, prog, fundKey, projectDept, fundType } = row.dataset;
        if (row.matches('.project-dept-row')) toggleGroup(row, expandedProjectPrograms, projectDept);
        else if (row.matches('.fund-group-row')) toggleGroup(row, expandedFundTypes, fundType);
        else if (row.matches('.dept-group-row')) toggleRow(row, expandedDepts, dept);
        else if (row.matches('.prog-fund-group')) toggleRow(row, expandedFunds, fundKey);
        else if (row.matches('.prog-group-row')) toggleRow(row, expandedPrograms, prog);
        else return;
        syncUrlState();
    });

    // Hovering a paired-department chip lights up every row for that program
    const highlightPair = (key) => {
        for (const tr of resultsEl.querySelectorAll('tr.pair-highlight')) tr.classList.remove('pair-highlight');
        if (key) for (const tr of resultsEl.querySelectorAll(`tr[data-pair-key="${key}"]`)) tr.classList.add('pair-highlight');
    };
    resultsEl.addEventListener('mouseover', (e) => {
        const chip = e.target.closest('.pair-chip');
        if (chip) highlightPair(chip.dataset.pairKey);
    });
    resultsEl.addEventListener('mouseout', (e) => {
        if (e.target.closest('.pair-chip')) highlightPair(null);
    });

    // Jump-to-row from the dept change-cell breakdown card. Opens the dept,
    // re-renders, then scrolls the matching program row into view and flashes
    // it briefly so the user's eye can track where they landed. Exposed on
    // window so the card click handler (separate closure) can reach in.
    window._deptBdJumpToRow = (deptCode, programId) => {
        if (!deptCode) return;
        expandedDepts.add(deptCode);
        render();
        requestAnimationFrame(() => {
            // Prefer the program row; fall back to the dept group row.
            const row = resultsEl.querySelector(`.dept-detail-row[data-prog="${deptCode}:${programId}"]`)
                || resultsEl.querySelector(`.dept-group-row[data-dept="${deptCode}"]`);
            if (!row) return;
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            row.classList.add('row-flash');
            setTimeout(() => row.classList.remove('row-flash'), 1500);
        });
    };

    // --- Year switch ---

    // Expanded-state Sets are intentionally NOT reset when the year changes:
    // their keys (dept code, program id, fund key, fund type) are stable across
    // years. A reader with a row open keeps it where it is on screen, and the
    // rows keep their order, until a column head is clicked.
    const captureFrozenOrder = () => {
        const order = (selector, key) => [...comparePage.querySelectorAll(selector)].map(r => r.dataset[key]);
        frozenDeptOrder = order('#draft-table .dept-group-row', 'dept');
        frozenProgOrder = new Map(frozenDeptOrder.map(code =>
            [code, order(`#draft-table .dept-detail-row[data-dept="${code}"]`, 'prog').map(key => key.split(':')[1])]));
        frozenProjDeptOrder = order('.project-dept-row', 'projectDept');
        frozenFundOrder = order('.fund-group-row', 'fundType');
    };
    const clearFrozenOrder = () => {
        frozenDeptOrder = null;
        frozenProgOrder = null;
        frozenProjDeptOrder = null;
        frozenFundOrder = null;
    };
    // Comparator helper: rank by position in a frozen order array (missing
    // entries sink to the end). Returns 0 when equally ranked.
    const rankIn = (arr, key) => {
        const i = arr ? arr.indexOf(key) : -1;
        return i < 0 ? Infinity : i;
    };

    // The topmost open row on screen
    const captureFYAnchor = () => {
        for (const row of comparePage.querySelectorAll('.dept-group-row.open, .fund-group-row.open')) {
            const top = row.getBoundingClientRect().top;
            if (top < 0 || top > window.innerHeight) continue;
            const { dept, projectDept, fundType } = row.dataset;
            const selector = fundType ? `.fund-group-row[data-fund-type="${fundType}"]`
                : projectDept ? `.project-dept-row[data-project-dept="${projectDept}"]`
                : `.dept-group-row[data-dept="${dept}"]`;
            return { selector, top };
        }
        return null;
    };
    const restoreFYAnchor = (anchor) => requestAnimationFrame(() => {
        const row = anchor && comparePage.querySelector(anchor.selector);
        if (row) window.scrollBy(0, row.getBoundingClientRect().top - anchor.top);
    });

    const yearButtons = [26, 27].map(y => document.getElementById(`fy-btn-${y}`)).filter(Boolean);
    const syncYearButtons = () => {
        for (const btn of yearButtons) {
            const on = activeData === (btn.dataset.fy === '27' ? draftComparisonDataFY27 : draftComparisonData);
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-pressed', on);
        }
    };
    const setYear = (fy) => {
        const next = fy === 27 ? draftComparisonDataFY27 : draftComparisonData;
        if (!next || next === activeData) return;
        const anchor = captureFYAnchor();
        if (anchor) captureFrozenOrder(); else clearFrozenOrder();
        activeData = next;
        activeProjects = fy === 27 ? projectsDataFY27 : projectsDataFY26;
        syncYearButtons();
        updateStageStrip();
        render();
        restoreFYAnchor(anchor);
    };
    for (const btn of yearButtons) btn.addEventListener('click', () => setYear(Number(btn.dataset.fy)));
    syncYearButtons();

    // "Viewing" sits beside the page's lead sentence. Once it scrolls away, the
    // table heads show a year switch of their own.
    const scopeRow = comparePage.querySelector('.compare-scope-row');
    document.getElementById('app-lead-slot').replaceChildren(scopeRow);
    scopeRow.insertAdjacentHTML('beforeend', Place.button);
    const scopeWatch = new IntersectionObserver(([entry]) =>
        comparePage.classList.toggle('year-offscreen', !entry.isIntersecting));
    scopeWatch.observe(scopeRow);
    signal.addEventListener('abort', () => scopeWatch.disconnect());

    // --- Stages ---

    strip.addEventListener('click', (e) => {
        const btn = e.target.closest('.stage');
        if (!btn || btn.getAttribute('aria-disabled') === 'true') return;
        stageOn[btn.dataset.node] = !stageOn[btn.dataset.node];
        updateStageStrip();
        render();
    });
    document.getElementById('tl-expand-btn').addEventListener('click', () => {
        showBreakdown = !showBreakdown;
        updateStageStrip();
        syncUrlState();
    });
    const waveWatch = new ResizeObserver(() => { if (painted) drawWave(painted); });
    waveWatch.observe(stageWave);

    // --- Fund chip tooltip (JS-rendered, appended to body to escape table clipping) ---
    (() => {
        let tip = null;
        document.getElementById('draft-results').addEventListener('mouseover', (e) => {
            const chip = e.target.closest('.fund-chip-multi');
            if (!chip || !chip.dataset.funds) return;
            if (!tip) {
                tip = document.createElement('div');
                tip.className = 'fund-tooltip';
                document.body.appendChild(tip);
            }
            tip.textContent = chip.dataset.funds.split(' · ').join('\n');
            const r = chip.getBoundingClientRect();
            tip.style.display = 'block';
            const tw = tip.offsetWidth;
            let left = r.left + r.width / 2 - tw / 2 + window.scrollX;
            left = Math.max(8, Math.min(left, window.innerWidth - tw - 8));
            tip.style.left = left + 'px';
            tip.style.top = (r.bottom + window.scrollY + 6) + 'px';
        });
        document.getElementById('draft-results').addEventListener('mouseout', (e) => {
            const chip = e.target.closest('.fund-chip-multi');
            if (chip && tip) tip.style.display = 'none';
        });
    })();

    // --- Other controls ---

    document.getElementById('draft-results')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button.export-btn');
        if (!btn) return;
        const meta = window._lastDraftMeta || activeData.metadata;
        const d1Key = getD1Key(), d2Key = getD2Key();
        if (btn.id === 'export-drafts') {
            // Column names reflect the ACTIVE comparison endpoints (Gov's
            // Request / HD1 / SD1 / CD1 / Enacted), not the dataset's
            // draft1/draft2, which stay HD1/CD1 regardless of the toggles.
            const d1Name = getD1Label().replace(/[^\w]+/g, '_');
            const d2Name = getD2Label().replace(/[^\w]+/g, '_');
            const rows = (window._lastDraftResults || activeData.comparisons).map(r => ({
                program_id: r.program_id, program_name: r.program_name,
                department_code: r.department_code, department_name: r.department_name,
                section: r.section, fund_type: r.fund_type, fund_category: r.fund_category,
                [d1Name]: r[d1Key], [d2Name]: r[d2Key],
                [`${d1Name}_positions`]: r[posKeyFor(d1Key)] ?? '',
                [`${d2Name}_positions`]: r[posKeyFor(d2Key)] ?? '',
                change: r.change, pct_change: r.pct_change, change_type: r.change_type,
            }));
            downloadCSV(rows, `${meta.bill_number}_${d1Name}_vs_${d2Name}_FY${meta.fiscal_year}.csv`);
        }
    });

    document.getElementById('fund-detail-section')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button.export-btn');
        if (!btn || btn.id !== 'export-fund-detail') return;
        const meta = window._lastDraftMeta || activeData.metadata;
        const d1Key = getD1Key(), d2Key = getD2Key();
        const d1Name = getD1Label().replace(/[^\w]+/g, '_');
        const d2Name = getD2Label().replace(/[^\w]+/g, '_');
        const rows = activeData.comparisons.map(r => ({
            fund_type: r.fund_type, fund_category: r.fund_category,
            program_id: r.program_id, program_name: r.program_name,
            department_code: r.department_code, department_name: r.department_name,
            section: r.section,
            [d1Name]: r[d1Key], [d2Name]: r[d2Key],
            [`${d1Name}_positions`]: r[posKeyFor(d1Key)] ?? '',
            [`${d2Name}_positions`]: r[posKeyFor(d2Key)] ?? '',
            change: r.change, pct_change: r.pct_change,
        }));
        downloadCSV(rows, `${meta.bill_number}_fund_detail_FY${meta.fiscal_year}.csv`);
    });

    // --- Initial render ---
    updateStageStrip();
    render();

    // Keep --compare-search-h and each table's --compare-thead-h in sync with the
    // sticky toolbar and table heads: open dept/fund rows stick directly below
    // their thead, and the three tables' heads differ in height.
    const searchRow = comparePage.querySelector(':scope > .search-row');
    const syncBarHeight = () => {
        comparePage.style.setProperty('--compare-search-h', searchRow.offsetHeight + 'px');
        // On a phone the lines above the search box slide away and the box stays
        comparePage.style.setProperty('--compare-tuck', Math.max(0, draftSearchEl.offsetTop - 10) + 'px');
        for (const table of comparePage.querySelectorAll('.data-table')) {
            table.style.setProperty('--compare-thead-h', table.tHead.offsetHeight + 'px');
        }
    };
    new ResizeObserver(syncBarHeight).observe(searchRow);

    // Decide per render whether the main table needs its own scroll pane.
    // Default (table fits the page): the pane has no overflow and the page is
    // the only vertical scroller — no nested-scroll trap, and the thead pins
    // below the sticky toolbar at page level. Only when the table is genuinely
    // wider than the page (3–4 stages on) does .is-wide restore the contained
    // pane with its own sticky context.
    window.syncTableScrollMode = () => {
        for (const pane of comparePage.querySelectorAll('.table-scroll')) {
            pane.classList.toggle('is-wide', pane.firstElementChild.scrollWidth > pane.clientWidth + 4);
        }
        syncBarHeight();
    };
    window.syncTableScrollMode();
    window.addEventListener('resize', window.syncTableScrollMode, { signal });

    // Floating back-to-top — the compare page is a single long scroll;
    // give deep scrollers a one-tap way home. Created once, page-global.
    if (!document.querySelector('.back-to-top')) {
        const topBtn = document.createElement('button');
        topBtn.className = 'back-to-top';
        topBtn.setAttribute('aria-label', 'Back to top');
        topBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 7.75 6 4.25l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        document.body.appendChild(topBtn);
        topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        const onTopBtnScroll = () => topBtn.classList.toggle('show', window.scrollY > window.innerHeight * 1.25);
        window.addEventListener('scroll', onTopBtnScroll, { passive: true });
        onTopBtnScroll();
    }

    // Cap the reading-guide panel to the space below its pill so it never
    // extends past the fold; with overflow-y:auto it scrolls internally
    // instead of forcing a page scroll.
    const guide = document.getElementById('reading-guide-box');
    const capReadingGuide = () => {
        const below = window.innerHeight - guide.getBoundingClientRect().bottom - 24;
        guide.querySelector('.reading-guide-panel').style.maxHeight = Math.min(380, Math.max(200, below)) + 'px';
    };
    guide.addEventListener('mouseenter', capReadingGuide);
    guide.addEventListener('focusin', capReadingGuide);
};

// ---------------------------------------------------------------------------
// Init hooks
// ---------------------------------------------------------------------------
window.initHomePage = async function () {
    if (!departmentsData?.length) return;

    let selectedFy = linkedYear(historicalTrendsData?.totals_by_fy);
    let dollars = linkedDollars();     // 'nominal' or 'real', for the history chart
    const sort = { col: 'total', dir: 'desc', ...Place.view().sort };
    const keepPlace = () => Place.set({ fy: selectedFy !== 2026 && selectedFy % 100, dollars: dollars === 'real' && dollars }, { sort: { ...sort } });

    const idByCode  = new Map(departmentsData.map(d => [d.code, d.id]));
    const deptTotal = (d) => (d.operating_budget || 0) + (d.capital_budget || 0) + (d.one_time_appropriations || 0);
    const history   = new Map((historicalTrendsData?.by_department || []).map(d => [d.dept_code, d]));

    // Program-level detail dataset for a year (Act 175 for FY2026–27), or null
    // for FY2016–2025, which the historical series covers.
    const detailFor = (fy) => byDeptDatasets[String(fy)] || null;

    // Every department with money in the selected year, in one shape for all years
    const deptRows = () => {
        const detail = detailFor(selectedFy);
        const rows = detail
            ? detail.map(d => ({
                code: d.code, name: d.name, total: deptTotal(d), op: d.operating_budget || 0,
                cap: d.capital_budget || 0, ot: d.one_time_appropriations || 0, pos: d.positions || 0,
                parts: programTotals(d),
            }))
            : [...history.values()].map(d => {
                const s = d.series.find(e => e.fy === selectedFy);
                return s && { code: d.dept_code, name: d.dept_name, total: s.nominal, op: s.operating_nominal, cap: s.capital_nominal, ot: 0, pos: 0 };
            }).filter(Boolean);
        // Only state departments have pages. The county codes (CCH/COH/COK/COM)
        // are grants passed through, listed so the total is right.
        return rows.map(r => ({ ...r, name: placeName(r.name), href: idByCode.has(r.code) ? `#/department/${idByCode.get(r.code)}${selectedFy === 2026 ? '' : `?fy=${selectedFy % 100}`}` : '' }));
    };

    // ---- Totals, and the line under the blocks ---------------------------
    const renderFigures = (rows) => {
        const sum = (key) => rows.reduce((s, r) => s + r[key], 0);
        fillBand(`FY${selectedFy}${detailFor(selectedFy) ? ' · Act 175' : ''}`, { total: sum('total'), op: sum('op'), cap: sum('cap'), pos: sum('pos') }, 'Budget');
        document.getElementById('hb300-fy-help').textContent = detailFor(selectedFy)
            ? `FY${selectedFy} enacted supplemental — Act 175 (HB1800), SLH 2026. Full operating, capital, and program detail. The shades inside a block are its programs.`
            : `FY${selectedFy} totals from the corresponding biennial appropriations act.`;
    };

    // ---- The blocks ------------------------------------------------------
    const blockRows = () => {
        const rows = deptRows(), total = rows.reduce((s, r) => s + r.total, 0);
        return rows.map(r => ({ ...r, blue: DEPT_BLUES[r.code], tip: [
            r.name,
            `${fmtAmount(r.total)} · ${(r.total / total * 100).toFixed(1)}% of total`,
            [r.op && `Operating ${fmtAmount(r.op)}`, r.cap && `Capital ${fmtAmount(r.cap)}`].filter(Boolean).join(' · '),
            ...(r.pos ? [`${fmtCount(r.pos)} positions`] : []),
            ...(r.href || r.code === 'SUB' ? [] : [`State grants to ${r.name} — no separate department page`]),
        ] }));
    };
    const drawAll = initBlocks(document.getElementById('budget-blocks'), blockRows, { tall: 540, phoneTall: 600, type: 42 });

    // ---- Departments, one row each ---------------------------------------
    // Twelve years of a department's total, with the selected year marked
    const trendLine = (code) => {
        const pts = history.get(code)?.series.filter(s => s.nominal != null) || [];
        if (pts.length < 3) return '';
        const W = 124, H = 34, pad = 5, [from, to] = historicalTrendsData.metadata.fy_range;
        const values = pts.map(p => p.nominal), low = Math.min(...values), span = Math.max(...values) - low || 1;
        const at = (p) => [pad + (p.fy - from) / (to - from) * (W - 2 * pad), H - pad - (p.nominal - low) / span * (H - 2 * pad)].map(n => n.toFixed(1));
        const now = pts.find(p => p.fy === selectedFy);
        return `<svg class="trend-line" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Funding trend FY${pts[0].fy}–FY${pts[pts.length - 1].fy}">
            <polyline points="${pts.map(p => at(p).join()).join(' ')}"/>${now ? `<circle cx="${at(now)[0]}" cy="${at(now)[1]}" r="3.5"/>` : ''}</svg>`;
    };
    const renderTable = () => {
        const rows = sortRows(deptRows(), sort);
        const [from, to] = historicalTrendsData?.metadata.fy_range || [];
        document.getElementById('dept-table').innerHTML = moneyTable(rows.map(r => {
            // First sentence of the description on hover, where there is one
            const summary = deptSummary((departmentsData.find(d => d.code === r.code) || {}).description);
            const tip = summary ? ` class="has-tooltip" data-tooltip="${_escAttr(summary)}"` : '';
            return {
                ...r, extra: trendLine(r.code),
                name: r.href ? `<a href="${r.href}"${tip}>${officeName(r.name)}</a>`
                    : `<span title="State grants to ${_escAttr(r.name)} — no separate department page">${officeName(r.name)}</span>`,
            };
        }), {
            first: 'Department', last: 'Total Budget', sort,
            cols: [{ label: from ? `FY${from}–FY${to}` : '', cls: 'extra-cell', show: (r) => r.extra }, ...budgetCols(rows)],
        });
    };
    onSortHead(document.getElementById('dept-table'), sort, () => { renderTable(); keepPlace(); });

    // ---- Charts ----------------------------------------------------------
    const billions = (v) => `$${(v / 1e9).toFixed(2)}B`, axis = (v) => `$${(v / 1e9).toFixed(0)}B`;
    let historyChart = null;
    const renderHistoryChart = () => {
        const canvas = document.getElementById('hb300-history-chart');
        if (!canvas || typeof Chart === 'undefined' || !historicalTrendsData) return;
        historyChart?.destroy();
        const totals = historicalTrendsData.totals_by_fy;
        historyChart = stackedYears(canvas, totals.map(t => `FY${t.fy}`), [
            { label: 'Operating', data: totals.map(t => t[`operating_${dollars}`]), color: CHART_COLORS.operating },
            { label: 'Capital',   data: totals.map(t => t[`capital_${dollars}`]),   color: CHART_COLORS.capital },
        ], {
            money: billions, axis, onPick: (i) => pickYear(totals[i].fy), marked: totals.findIndex(t => t.fy === selectedFy),
            axisTitle: dollars === 'real' ? `Constant FY${historicalTrendsData.metadata.base_fy} dollars` : 'Nominal dollars',
        });
    };

    // Obligated (fixed) costs, FY2018–FY2027. Certificate of Participation folds
    // into Debt Service.
    const renderObligatedChart = () => {
        const canvas = document.getElementById('obligated-chart');
        if (!canvas || typeof Chart === 'undefined' || !obligatedData) return;
        const series = obligatedData.series, years = Object.keys(series).sort();
        stackedYears(canvas, years.map(y => `FY${y}`), [
            { label: 'Retirement (ERS)',        keys: ['Retirement System'],                            color: '#52796F' },
            { label: 'Health Benefits (EUTF)',  keys: ['Health Fund'],                                  color: '#2F3E46' },
            { label: 'Medicaid & Entitlements', keys: ['Medicaid & Entitlements'],                      color: '#BF8A30' },
            { label: 'Debt Service',            keys: ['Debt Service', 'Certificate of Participation'], color: '#6A8CC4' },
        ].map(b => ({ ...b, data: years.map(y => b.keys.reduce((t, k) => t + (series[y][k] || 0), 0)) })),
        { money: billions, axis, axisTitle: 'General funds (nominal $)' });
    };

    initYearBars((fy) => {
        selectedFy = fy;
        renderFigures(deptRows());
        drawAll();
        renderHistoryChart();
        renderTable();
        keepPlace();
    });
    initTextSwitch('dollar-switch', (mode) => { dollars = mode; renderHistoryChart(); keepPlace(); });

    document.getElementById('export-depts')?.addEventListener('click', () => {
        const fy = selectedFy;
        const detail = detailFor(fy);
        const src = (fy === 2026 || fy === 2027) ? 'Act 175, SLH 2026' : 'enacted biennial act';
        let rows;
        if (detail) {
            // Full detail: operating/capital/positions per department.
            rows = detail.map(d => ({
                code: d.code, name: d.name, fiscal_year: fy, source: src,
                total: deptTotal(d),
                operating: d.operating_budget,
                capital:   d.capital_budget,
                one_time:  d.one_time_appropriations,
                positions: d.positions ?? '',
            }));
        } else {
            // Totals-only historical year.
            const fyTotals = deptTotalsForFy(fy);
            rows = (historicalTrendsData?.by_department || []).map(d => {
                const t = fyTotals.get(d.dept_code);
                return t ? { code: d.dept_code, name: d.dept_name, fiscal_year: fy, source: src, total: t.nominal } : null;
            }).filter(Boolean);
        }
        downloadCSV(rows, `departments_fy${fy}.csv`);
    });

    renderFigures(deptRows());
    renderHistoryChart();
    renderObligatedChart();
    renderTable();
};

// ===========================================================================
// Tax Calculator Page ("Where Do My Taxes Go?")
// ===========================================================================

// Hawaii income tax brackets (tax year 2025) — [bracket_top, marginal_rate]
// Single / Married filing separately
const HI_TAX_BRACKETS = {
    single: [
        [2400, 0.014], [4800, 0.032], [9600, 0.055], [14400, 0.064],
        [19200, 0.068], [24000, 0.072], [36000, 0.076], [48000, 0.079],
        [150000, 0.0825], [175000, 0.09], [200000, 0.10], [Infinity, 0.11],
    ],
    // Married filing jointly / qualifying widow(er): all thresholds doubled
    mfj: [
        [4800, 0.014], [9600, 0.032], [19200, 0.055], [28800, 0.064],
        [38400, 0.068], [48000, 0.072], [72000, 0.076], [96000, 0.079],
        [300000, 0.0825], [350000, 0.09], [400000, 0.10], [Infinity, 0.11],
    ],
    // Head of household: thresholds 1.5x single
    hoh: [
        [3600, 0.014], [7200, 0.032], [14400, 0.055], [21600, 0.064],
        [28800, 0.068], [36000, 0.072], [54000, 0.076], [72000, 0.079],
        [225000, 0.0825], [262500, 0.09], [300000, 0.10], [Infinity, 0.11],
    ],
};
const HI_STANDARD_DEDUCTION = { single: 4400, mfj: 8800, hoh: 6424 };

function computeHawaiiTax(grossIncome, filingStatus) {
    const fs = HI_TAX_BRACKETS[filingStatus] ? filingStatus : 'single';
    const taxable = Math.max(0, (grossIncome || 0) - HI_STANDARD_DEDUCTION[fs]);
    const brackets = HI_TAX_BRACKETS[fs];
    let tax = 0, prev = 0;
    for (const [top, rate] of brackets) {
        if (taxable <= top) { tax += (taxable - prev) * rate; break; }
        tax += (top - prev) * rate;
        prev = top;
    }
    return Math.round(tax);
}

// Aggregate already-loaded fyComparisonData by department (+ programs within each)
function aggregateByDepartment(fy) {
    const key = `amount_fy${fy}`;
    const byDept = new Map();
    for (const r of (fyComparisonData || [])) {
        if (!r.department_code) continue;
        if (r.fund_category !== 'General Funds') continue; // tax dollars → general fund only
        const amt = r[key] || 0;
        if (amt === 0) continue;
        if (!byDept.has(r.department_code)) {
            byDept.set(r.department_code, {
                code: r.department_code,
                name: r.department_name || r.department_code,
                total: 0,
                programs: new Map(),
            });
        }
        const d = byDept.get(r.department_code);
        d.total += amt;
        const pid = r.program_id || 'UNKNOWN';
        if (!d.programs.has(pid)) {
            d.programs.set(pid, {
                program_id: pid,
                program_name: r.program_name || pid,
                total: 0,
            });
        }
        d.programs.get(pid).total += amt;
    }
    const depts = [...byDept.values()].map(d => ({
        code: d.code,
        name: d.name,
        total: d.total,
        programs: [...d.programs.values()].sort((a, b) => b.total - a.total),
    })).sort((a, b) => b.total - a.total);
    const grandTotal = depts.reduce((s, d) => s + d.total, 0);
    return { depts, grandTotal };
}

window.taxCalculatorPage = async function () {
    return `
        <section class="tax-calc-page">
            <h2>Where Do My Taxes Go?</h2>
            <p class="page-desc">Hawaiʻi income tax funds the state General Fund — about $10.6B of the total budget. Enter what you paid to see how your dollars were proportionally allocated across state agencies.</p>

            <div class="tax-input-card">
                <div class="income-inputs-row">
                    <div class="income-field">
                        <label for="tax-helper-income">Annual income</label>
                        <div class="input-with-prefix">
                            <span class="prefix">$</span>
                            <input type="number" id="tax-helper-income" placeholder="75,000" min="0" step="1000" inputmode="numeric" autocomplete="off">
                        </div>
                    </div>
                    <div class="filing-field">
                        <label for="tax-helper-filing">Filing status</label>
                        <select id="tax-helper-filing">
                            <option value="single">Single</option>
                            <option value="mfj">Married filing jointly</option>
                            <option value="hoh">Head of household</option>
                        </select>
                    </div>
                </div>
                <div class="tax-paid-row">
                    <label for="tax-input" class="tax-input-label">Hawaiʻi state tax paid <span class="auto-label" id="tax-auto-label"></span></label>
                    <div class="input-with-prefix">
                        <span class="prefix">$</span>
                        <input type="number" id="tax-input" placeholder="0" min="0" step="100" inputmode="numeric" autocomplete="off">
                    </div>
                </div>
                <p class="helper-note">Estimate uses 2025 Hawaiʻi income tax brackets and standard deduction. Actual tax may vary.</p>
            </div>

            <div class="fy-toggle" id="calc-fy-toggle">
                <button class="sort-btn active" data-fy="2026">FY2026</button>
                <button class="sort-btn" data-fy="2027">FY2027</button>
            </div>

            <div class="summary-cards-grid tax-summary-grid" id="tax-summary"></div>

            <p class="calc-note">This calculator shows only General Fund appropriations — the portion of the state budget funded by taxes like income tax, general excise tax, and other state revenues. Federal grants, bond proceeds, and special funds are excluded.</p>

            <div class="treemap-breadcrumb" id="treemap-breadcrumb">
                <span class="crumb-root">All departments</span>
            </div>
            <div class="treemap-container"><canvas id="tax-treemap"></canvas></div>
            <p class="treemap-hint">Click a department tile to see its programs.</p>

            <div class="table-search-bar">
                <h3>Breakdown by department</h3>
                <div class="search-input-wrap">
                    <span class="search-icon">🔍</span>
                    <input type="text" id="tax-program-search" placeholder="Search programs…" autocomplete="off">
                    <button class="search-clear" id="tax-search-clear" style="display:none;" type="button" aria-label="Clear search">✕</button>
                </div>
            </div>
            <div id="tax-search-status" class="search-status" style="display:none;"></div>
            <table class="data-table" id="tax-detail-table">
                <thead><tr>
                    <th>Department</th>
                    <th class="amount-cell">% of your taxes</th>
                    <th class="amount-cell">Your share</th>
                    <th class="amount-cell">Total budget</th>
                </tr></thead>
                <tbody id="tax-detail-body"></tbody>
            </table>
        </section>`;
};

window.initTaxCalculatorPage = async function () {
    let activeFY = 2026;
    let drillDept = null;     // null = top-level, otherwise dept code
    let showMore = false;     // true = showing <1% departments tier
    let taxAmount = 0;
    let chart = null;
    let expandedDetailDept = null;  // for table drill-down (mirrors treemap)
    let searchTerm = '';             // program search filter

    // Format "your share" amounts as readable dollars (no abbreviation for personal scale)
    const fmtYour = (amount) => {
        if (amount == null || !isFinite(amount)) return '$0';
        const abs = Math.abs(amount);
        if (abs >= 1 || abs === 0) {
            return '$' + amount.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
        }
        // Sub-dollar amounts: show cents
        return '$' + amount.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    };

    const palette = [
        '#4c78a8', '#f58518', '#54a24b', '#e45756', '#72b7b2',
        '#eeca3b', '#b279a2', '#ff9da7', '#9d755d', '#bab0ac',
        '#69b3a2', '#c77dff', '#80b918', '#f4a261', '#2a9d8f',
        '#e76f51', '#457b9d', '#a8dadc', '#ffb4a2', '#b5838d',
        '#606c38', '#bc6c25', '#6a4c93', '#8ecae6',
    ];

    const colorForIndex = (i) => palette[i % palette.length];

    const recompute = () => {
        const { depts, grandTotal } = aggregateByDepartment(activeFY);
        const ratio = grandTotal > 0 ? (taxAmount / grandTotal) : 0;

        renderSummaryCards(depts, grandTotal, ratio);
        renderTreemap(depts, grandTotal, ratio);
        renderDetailTable(depts, grandTotal, ratio);
    };

    const renderSummaryCards = (depts, grandTotal, ratio) => {
        const el = document.getElementById('tax-summary');
        if (!el) return;
        const top3 = depts.slice(0, 3);
        const top3Html = top3.map(d => {
            const pct = grandTotal > 0 ? (d.total / grandTotal * 100) : 0;
            if (taxAmount > 0) {
                const yourDollars = d.total * ratio;
                return `<div class="summary-card dept-summary-card">
                    <div class="amount">${fmtYour(yourDollars)}</div>
                    <div class="label">${d.code} — ${d.name.replace(/^Department of /, '')}</div>
                    <div class="dept-pct-row">
                        <div class="dept-bar-wrap"><div class="dept-bar" style="width:${pct.toFixed(2)}%"></div></div>
                        <span class="dept-pct-label">${pct.toFixed(1)}% of your taxes</span>
                    </div>
                </div>`;
            } else {
                return `<div class="summary-card dept-summary-card">
                    <div class="amount">${pct.toFixed(1)}%</div>
                    <div class="label">${d.code} — ${d.name.replace(/^Department of /, '')}</div>
                    <div class="dept-pct-row">
                        <div class="dept-bar-wrap"><div class="dept-bar" style="width:${pct.toFixed(2)}%"></div></div>
                        <span class="dept-pct-label">of General Fund</span>
                    </div>
                </div>`;
            }
        }).join('');
        const taxPaidCard = taxAmount > 0
            ? `<div class="summary-card"><div class="amount">${fmtYour(taxAmount)}</div><div class="label">Your tax paid</div></div>`
            : `<div class="summary-card empty-state"><div class="amount">—</div><div class="label">Your tax paid</div><div class="card-sub">Enter above ↑</div></div>`;
        el.innerHTML = `
            ${taxPaidCard}
            <div class="summary-card"><div class="amount">${fmtHtml(grandTotal)}</div><div class="label">FY${activeFY} General Fund</div></div>
            ${top3Html}
        `;
    };

    const renderTreemap = (depts, grandTotal, ratio) => {
        const canvas = document.getElementById('tax-treemap');
        if (!canvas || !window.Chart) return;

        // Split departments into main (>=1%) and small (<1%)
        const mainDepts = depts.filter(d => d.total / grandTotal >= 0.01);
        const moreDepts = depts.filter(d => d.total / grandTotal < 0.01);
        const moreTotal = moreDepts.reduce((s, d) => s + d.total, 0);

        // Determine dataset based on current view state
        let tree, isDrill = false, isMore = false;
        if (drillDept) {
            const dept = depts.find(d => d.code === drillDept);
            if (!dept) { drillDept = null; return renderTreemap(depts, grandTotal, ratio); }
            isDrill = true;
            tree = dept.programs.map((p, i) => ({
                code: p.program_id,
                name: p.program_name,
                value: p.total,
                yourShare: p.total * ratio,
                color: colorForIndex(i),
            }));
        } else if (showMore) {
            isMore = true;
            tree = moreDepts.map((d, i) => ({
                code: d.code,
                name: d.name,
                value: d.total,
                yourShare: d.total * ratio,
                color: colorForIndex(mainDepts.length + i),
            }));
        } else {
            // Top-level: main depts + synthetic "More" tile
            tree = mainDepts.map((d, i) => ({
                code: d.code,
                name: d.name,
                value: d.total,
                yourShare: d.total * ratio,
                color: colorForIndex(i),
                isSynthetic: false,
            }));
            if (moreDepts.length > 0) {
                tree.push({
                    code: 'MORE',
                    name: `More (${moreDepts.length} depts <1%)`,
                    value: moreTotal,
                    yourShare: moreTotal * ratio,
                    color: '#adb5bd',
                    isSynthetic: true,
                });
            }
        }

        // Update breadcrumb
        const crumb = document.getElementById('treemap-breadcrumb');
        if (crumb) {
            if (isDrill) {
                const dept = depts.find(d => d.code === drillDept);
                const fromMore = moreDepts.some(d => d.code === drillDept);
                if (fromMore) {
                    crumb.innerHTML = `<span class="crumb-root" data-crumb="root">All departments</span> <span class="crumb-sep">▶</span> <span class="crumb-root" data-crumb="more">More (&lt;1%)</span> <span class="crumb-sep">▶</span> <span class="crumb-current">${drillDept} — ${dept?.name || ''}</span>`;
                } else {
                    crumb.innerHTML = `<span class="crumb-root" data-crumb="root">All departments</span> <span class="crumb-sep">▶</span> <span class="crumb-current">${drillDept} — ${dept?.name || ''}</span>`;
                }
            } else if (isMore) {
                crumb.innerHTML = `<span class="crumb-root" data-crumb="root">All departments</span> <span class="crumb-sep">▶</span> <span class="crumb-current">More (&lt;1%)</span>`;
            } else {
                crumb.innerHTML = `<span class="crumb-root-active">All departments</span>`;
            }
            crumb.querySelectorAll('[data-crumb]').forEach(el => {
                el.addEventListener('click', () => {
                    if (el.dataset.crumb === 'root') { drillDept = null; showMore = false; }
                    if (el.dataset.crumb === 'more') { drillDept = null; showMore = true; }
                    recompute();
                });
            });
        }

        if (chart) { chart.destroy(); chart = null; }

        chart = new Chart(canvas.getContext('2d'), {
            type: 'treemap',
            data: {
                datasets: [{
                    tree: tree,
                    key: 'value',
                    borderWidth: 1,
                    borderColor: '#fff',
                    spacing: 1,
                    backgroundColor: (ctx) => ctx?.raw?._data?.color || '#ccc',
                    labels: {
                        display: true,
                        formatter: (ctx) => {
                            const d = ctx?.raw?._data;
                            if (!d) return '';
                            const shareStr = taxAmount > 0 ? fmtYour(d.yourShare) : fmt(d.value);
                            // Show full name if available, fall back to code
                            const nameStr = d.name && d.name !== d.code ? d.name.replace(/^Department of /, '') : d.code;
                            return [nameStr, shareStr];
                        },
                        color: '#fff',
                        font: { size: 11, weight: '600' },
                        align: 'center',
                        position: 'middle',
                    },
                }],
            },
            options: {
                maintainAspectRatio: false,
                responsive: true,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            title: (items) => {
                                const d = items[0]?.raw?._data;
                                return d ? `${d.code} — ${d.name}` : '';
                            },
                            label: (ctx) => {
                                const d = ctx?.raw?._data;
                                if (!d) return '';
                                const pct = grandTotal > 0 ? (d.value / grandTotal * 100).toFixed(2) : '0';
                                const lines = [
                                    `Total budget: ${fmt(d.value)} (${pct}%)`,
                                ];
                                if (taxAmount > 0) lines.push(`Your share: ${fmtYour(d.yourShare)}`);
                                return lines;
                            },
                        },
                    },
                },
                onClick: (evt, elements) => {
                    if (!elements.length) return;
                    const idx = elements[0].index;
                    const d = chart.data.datasets[0].tree[idx];
                    if (!isDrill && d?.code) {
                        if (d.code === 'MORE') {
                            showMore = true;
                            drillDept = null;
                        } else {
                            drillDept = d.code;
                        }
                        recompute();
                    } else if (isMore && d?.code) {
                        drillDept = d.code;
                        recompute();
                    }
                },
            },
        });
    };

    const renderDetailTable = (depts, grandTotal, ratio) => {
        const body = document.getElementById('tax-detail-body');
        const statusEl = document.getElementById('tax-search-status');
        if (!body) return;

        const q = searchTerm.trim().toLowerCase();
        const isSearching = q.length > 0;

        // Highlight matching text
        const highlight = (text) => {
            if (!isSearching) return text;
            const idx = text.toLowerCase().indexOf(q);
            if (idx === -1) return text;
            return text.slice(0, idx) + `<mark class="search-highlight">${text.slice(idx, idx + q.length)}</mark>` + text.slice(idx + q.length);
        };

        let totalMatchCount = 0;
        const rowsHtml = depts.map(d => {
            const pct = grandTotal > 0 ? (d.total / grandTotal * 100) : 0;
            const your = d.total * ratio;

            if (isSearching) {
                // Filter programs matching query
                const matchedProgs = d.programs.filter(p =>
                    p.program_id.toLowerCase().includes(q) ||
                    p.program_name.toLowerCase().includes(q)
                );
                // Also match if the dept name/code matches
                const deptMatches = d.code.toLowerCase().includes(q) || d.name.toLowerCase().includes(q);
                const progsToShow = deptMatches ? d.programs : matchedProgs;
                if (progsToShow.length === 0) return '';
                totalMatchCount += progsToShow.length;

                let html = `<tr class="tax-dept-row search-dept-header" data-dept="${d.code}">
                    <td><strong>${d.code}</strong> ${d.name}</td>
                    <td class="amount-cell">${pct.toFixed(2)}%</td>
                    <td class="amount-cell"><span class="figure-chip">${fmtYour(your)}</span></td>
                    <td class="amount-cell">${fmt(d.total)}</td>
                </tr>`;
                html += progsToShow.map(p => {
                    const pPct = grandTotal > 0 ? (p.total / grandTotal * 100) : 0;
                    const pYour = p.total * ratio;
                    return `<tr class="tax-prog-row" data-parent="${d.code}">
                        <td class="detail-indent">${highlight(`${p.program_id} ${p.program_name}`)}</td>
                        <td class="amount-cell">${pPct.toFixed(3)}%</td>
                        <td class="amount-cell">${fmtYour(pYour)}</td>
                        <td class="amount-cell">${fmt(p.total)}</td>
                    </tr>`;
                }).join('');
                return html;
            } else {
                // Normal expand/collapse mode
                const isExpanded = expandedDetailDept === d.code;
                const arrow = isExpanded ? '▼' : '▶';
                let html = `<tr class="tax-dept-row" data-dept="${d.code}">
                    <td><span class="dept-arrow">${arrow}</span> <strong>${d.code}</strong> ${d.name}</td>
                    <td class="amount-cell">${pct.toFixed(2)}%</td>
                    <td class="amount-cell"><span class="figure-chip">${fmtYour(your)}</span></td>
                    <td class="amount-cell">${fmt(d.total)}</td>
                </tr>`;
                if (isExpanded) {
                    html += d.programs.map(p => {
                        const pPct = grandTotal > 0 ? (p.total / grandTotal * 100) : 0;
                        const pYour = p.total * ratio;
                        return `<tr class="tax-prog-row" data-parent="${d.code}">
                            <td class="detail-indent"><strong>${p.program_id}</strong> ${p.program_name}</td>
                            <td class="amount-cell">${pPct.toFixed(3)}%</td>
                            <td class="amount-cell">${fmtYour(pYour)}</td>
                            <td class="amount-cell">${fmt(p.total)}</td>
                        </tr>`;
                    }).join('');
                }
                return html;
            }
        }).join('');

        body.innerHTML = rowsHtml || `<tr><td colspan="4" class="empty-search">No programs found matching "<strong>${q}</strong>"</td></tr>`;

        if (statusEl) {
            if (isSearching) {
                statusEl.style.display = '';
                statusEl.textContent = totalMatchCount === 0
                    ? `No results for "${q}"`
                    : `${totalMatchCount} program${totalMatchCount !== 1 ? 's' : ''} matching "${q}"`;
            } else {
                statusEl.style.display = 'none';
            }
        }
    };

    // --- Wire up controls ---

    const taxInput = document.getElementById('tax-input');

    // Helper: auto-compute tax from income field and push to tax input
    const autoComputeFromIncome = () => {
        const income = parseFloat(document.getElementById('tax-helper-income')?.value) || 0;
        const filing = document.getElementById('tax-helper-filing')?.value || 'single';
        const autoLabel = document.getElementById('tax-auto-label');
        if (income > 0) {
            const tax = computeHawaiiTax(income, filing);
            if (taxInput) {
                taxInput.value = tax;
                taxAmount = tax;
            }
            if (autoLabel) autoLabel.textContent = '(estimated)';
        } else {
            if (autoLabel) autoLabel.textContent = '';
        }
        recompute();
    };

    document.getElementById('tax-helper-income')?.addEventListener('input', autoComputeFromIncome);
    document.getElementById('tax-helper-filing')?.addEventListener('change', autoComputeFromIncome);

    // Manual override of tax paid field clears the "estimated" label
    taxInput?.addEventListener('input', (e) => {
        taxAmount = parseFloat(e.target.value) || 0;
        const autoLabel = document.getElementById('tax-auto-label');
        if (autoLabel) autoLabel.textContent = '';
        recompute();
    });

    // FY toggle
    document.getElementById('calc-fy-toggle')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-fy]');
        if (!btn) return;
        const fy = parseInt(btn.dataset.fy, 10);
        if (fy === activeFY) return;
        activeFY = fy;
        drillDept = null;
        showMore = false;
        expandedDetailDept = null;
        document.querySelectorAll('#calc-fy-toggle button').forEach(b =>
            b.classList.toggle('active', parseInt(b.dataset.fy, 10) === activeFY));
        recompute();
    });

    // Breadcrumb clicks handled inside renderTreemap via data-crumb attributes

    // Program search
    const searchInput = document.getElementById('tax-program-search');
    const searchClear = document.getElementById('tax-search-clear');
    searchInput?.addEventListener('input', (e) => {
        searchTerm = e.target.value;
        searchClear.style.display = searchTerm ? 'inline-flex' : 'none';
        recompute();
    });
    searchClear?.addEventListener('click', () => {
        searchTerm = '';
        searchInput.value = '';
        searchClear.style.display = 'none';
        searchInput.focus();
        recompute();
    });

    // Detail table expand/collapse per row (disabled while searching)
    document.getElementById('tax-detail-body')?.addEventListener('click', (e) => {
        if (searchTerm) return;  // search mode: rows are already expanded
        const row = e.target.closest('.tax-dept-row');
        if (!row) return;
        const dept = row.dataset.dept;
        expandedDetailDept = (expandedDetailDept === dept) ? null : dept;
        recompute();
    });

    // Initial render
    recompute();
};

// ─────────────────────────────────────────────────────────────────────────
// Stacked-bar popover collision handling
//
// The popover defaults to opening ABOVE the bar (`bottom: 100%`). On the
// first row of any data table, that puts it behind the sticky <thead>. On
// pointer/focus enter we measure the bar against the nearest sticky thead
// (or the viewport top) and flip the popover BELOW the bar when needed.
// ─────────────────────────────────────────────────────────────────────────
(function setupStackedBarPopoverFlip() {
    if (window.__stackedBarFlipBound) return;
    window.__stackedBarFlipBound = true;

    const decideFlip = (wrap) => {
        const pop = wrap.querySelector('.stacked-bar-popover');
        if (!pop) return;
        // Measure popover height even while hidden (visibility:hidden keeps layout).
        const popH = pop.offsetHeight || 180;
        const wrapRect = wrap.getBoundingClientRect();
        // Top-of-content cutoff: bottom edge of nearest sticky thead, else 0.
        const table = wrap.closest('table');
        let cutoff = 0;
        if (table) {
            const thead = table.querySelector('thead');
            if (thead) {
                const tr = thead.getBoundingClientRect();
                cutoff = tr.bottom;
            }
        }
        const projectedTop = wrapRect.top - 8 - popH;
        const wouldClip = projectedTop < cutoff + 4;
        pop.classList.toggle('stacked-bar-popover--below', wouldClip);
    };

    const handler = (e) => {
        const wrap = e.target.closest && e.target.closest('.stacked-bar-wrap');
        if (!wrap) return;
        decideFlip(wrap);
    };

    document.addEventListener('pointerenter', handler, true);
    document.addEventListener('focusin', handler, true);
})();

// ---------------------------------------------------------------------------
// County budgets — the counties' own operating + capital budgets (separate
// documents from the state bills; HB300 §13 only carries state grants TO
// counties). Honolulu is live (operating via data.honolulu.gov, CIP parsed
// from the capital budget ordinance); the neighbor-island counties publish
// PDF ordinances and appear as "coming soon" until their parsers land.
// Data: county_budgets.json from scripts/process_county_budgets.py — a
// multi-fiscal-year file, each county/year split into operating + cip.
// ---------------------------------------------------------------------------
let countyBudgetsData = null;
const countyState = { county: null, fy: null };

window.loadCountyBudgets = async function () {
    try {
        const response = await fetch('./js/county_budgets.json?v=' + Date.now());
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        countyBudgetsData = await response.json();
        return countyBudgetsData;
    } catch (e) {
        // Missing county data must never break state mode — the Counties tab
        // just renders its empty state.
        console.error('Error loading county budgets:', e);
        return null;
    }
};

const COUNTY_ORDER = ['honolulu', 'maui', 'hawaii', 'kauai'];
const countyShortName = (name) =>
    name.replace('City & County of ', '').replace('County of ', '');

const countyFyList = () => (countyBudgetsData?.fiscal_years || []).map(String);
const countyEntryFor = (fy, slug) =>
    countyBudgetsData?.years?.[String(fy)]?.[slug] || null;
// A county is reachable if it has data in ANY fiscal year.
const countyEverAvailable = (slug) =>
    countyFyList().some(fy => countyEntryFor(fy, slug)?.available);

// The fund that pays for most of something: its color stands for the whole
const mainFund = (breakdown) => Object.entries(breakdown || {}).sort((a, b) => b[1] - a[1])[0]?.[0];

// The year as the address carries it; the default year is left out
const countyYear = (fy) => String(fy) === String(countyBudgetsData.default_fiscal_year) ? '' : `?fy=${fy % 100}`;

window.countiesPage = async function (params) {
    if (!countyBudgetsData || !countyBudgetsData.years) {
        return `
            <section class="county-page">
                <h2>County Budgets</h2>
                <div class="empty-state">
                    <p>No county budget data available yet.</p>
                    <p>To generate it, run:</p>
                    <pre>python scripts/fetch_county_budgets.py --county honolulu --pdfs
python scripts/process_county_budgets.py --county all</pre>
                </div>
            </section>`;
    }

    const years = countyFyList();
    // The year in the address, else the default
    const asked = `20${Place.query().get('fy')}`;
    const fy = years.includes(asked) ? asked : String(countyBudgetsData.default_fiscal_year);

    // Resolve county: route param, else first county available in this year.
    let selected = params?.county;
    if (!selected || !countyEverAvailable(selected)) {
        selected = COUNTY_ORDER.find(c => countyEntryFor(fy, c)?.available)
            || COUNTY_ORDER.find(countyEverAvailable) || 'honolulu';
    }
    countyState.county = selected;
    countyState.fy = fy;

    const tabs = COUNTY_ORDER.map(slug => {
        // Use any year's entry for the display name.
        const c = years.map(y => countyEntryFor(y, slug)).find(Boolean);
        if (!c) return '';
        const label = escapeHtml(countyShortName(c.name)), name = escapeHtml(c.name);
        if (!countyEverAvailable(slug)) return `<span class="hist-toggle-btn is-soon" title="${name} — coming soon">${label} (soon)</span>`;
        return `<a href="#/counties/${slug}${countyYear(fy)}" data-county="${slug}" class="hist-toggle-btn${slug === selected ? ' active' : ''}"${slug === selected ? ' aria-current="page"' : ''} title="${name}">${label}</a>`;
    }).join('');

    return `
        <section class="county-page">
            <div class="page-top">
                <nav class="hist-toggle" aria-label="County">${tabs}</nav>
                <div class="county-years">
                    <span class="compare-scope-label">Fiscal year</span>
                    ${textSwitch('county-fy', 'Fiscal year', years.map(y => [y, `FY${y}`]), fy)}
                    ${Place.button}
                </div>
            </div>
            <h2 id="county-title"></h2>
            <div id="county-body"></div>
        </section>`;
};

const fundParts = (breakdown) => Object.entries(breakdown || {}).map(([fund, amount]) => ({ name: fund, fund, amount }));

const countyOperatingHTML = (op) => `
    <section class="programs-section">
        <h3>Operating budget <span class="programs-count">${fmtAmount(op.total)}</span></h3>
        <div class="county-overview has-blocks">
            <div>
                <h4>Where it comes from · by fund</h4>
                ${barList(fundParts(op.fund_breakdown), op.total)}
            </div>
            <div>
                <h4>Where it goes · by ${(op.row_label || 'Department').toLowerCase()}</h4>
                <div class="blocks-area"><div class="blocks" id="county-blocks"></div><div class="block-tip" hidden></div></div>
            </div>
        </div>
        <div id="county-table"></div>
    </section>`;

// Departments (or funds), each opening to its programs and their funds
const countyTableHTML = (op, open) => {
    const largest = Math.max(...op.departments.map(d => d.total_budget), 1), byFund = op.row_label === 'Fund';
    const rows = op.departments.flatMap(d => {
        // A single "(department-wide)" program means the county publishes no
        // program detail (Maui's departments, Hawaiʻi's funds)
        const detail = !(d.num_programs <= 1 && d.programs?.[0]?.program_name === '(department-wide)');
        const isOpen = detail && open.has(d.code), name = escapeHtml(d.name);
        return [{
            name: detail ? `<button type="button" class="row-toggle" aria-expanded="${isOpen}"><span class="dept-arrow${isOpen ? ' open' : ''}" aria-hidden="true">▶</span><span>${name}</span></button>` : name,
            code: detail ? `${d.num_programs} program${d.num_programs === 1 ? '' : 's'}` : '',
            extra: shareBar([['fund', d.total_budget]], largest) + `<span class="share-note">${escapeHtml(sharePct(d.total_budget, op.total))}</span>`,
            total: d.total_budget,
            attrs: ` data-fund-cat="${escapeHtml(mainFund(d.fund_breakdown))}"${detail ? ` class="county-dept" data-dept="${escapeHtml(d.code)}"` : ''}`,
        }, ...(isOpen ? d.programs.map(p => ({
            name: escapeHtml(p.program_name), total: p.total_budget, extra: '', attrs: ' class="county-prog"',
            code: (p.funds || []).map(f => `${escapeHtml(f.fund_name)}${p.funds.length > 1 ? ` ${fmtAmount(f.amount)}` : ''}`).join(' · '),
        })) : [])];
    });
    return moneyTable(rows, {
        first: byFund ? 'Fund' : 'Department', last: 'Budget',
        cols: [{ label: 'Share', cls: 'extra-cell', show: (r) => r.extra }],
        foot: { name: `Total <span class="totals-meta">${op.num_departments} ${byFund ? 'funds' : 'departments'}</span>`, extra: '', total: op.total },
    });
};

const countyCapitalHTML = (cip, ui) => `
    <section class="programs-section">
        <h3>Capital improvement program (CIP) <span class="programs-count">${fmtAmount(cip.total)}</span></h3>
        <div class="county-overview">
            <div>
                <h4>How it’s financed · by fund</h4>
                ${barList(fundParts(cip.fund_breakdown), cip.total)}
            </div>
            <div>
                <h4>Where it goes · by function</h4>
                ${barList(cip.functions.map(f => ({ name: f.name, fund: mainFund(f.fund_breakdown), amount: f.total_budget })), cip.total)}
            </div>
        </div>
        <div class="tool-row">
            <input type="search" id="cip-search" class="search-inline" placeholder="Search ${cip.num_projects} projects…" value="${escapeHtml(ui.query)}" aria-label="Search CIP projects">
            ${textSwitch('cip-sort', 'Sort', [['total', 'Largest'], ['name', 'A–Z']], ui.sort)}
        </div>
        <div id="cip-table"></div>
        <p class="page-note" id="cip-note"></p>
    </section>`;

window.initCountiesPage = function () {
    if (!countyBudgetsData?.years) return;
    const { county } = countyState, body = document.getElementById('county-body');
    const asked = Place.query();
    const ui = { open: new Set(Place.view().open), query: asked.get('q') || '', sort: asked.get('sort') === 'name' ? 'name' : 'total' };
    const keepPlace = () => {
        const year = countyYear(countyState.fy);
        Place.set({ fy: year.slice(4), q: ui.query.trim(), sort: ui.sort === 'name' && 'name' }, { open: [...ui.open] });
        document.querySelectorAll('[data-county]').forEach(a => { a.href = `#/counties/${a.dataset.county}${year}`; });
    };

    const drawProjects = (cip) => {
        const q = searchable(ui.query.trim());
        const found = cip.projects.filter(p => !q || [p.project_name, p.function, p.primary_fund].some(text => searchable(text).includes(q)))
            .sort((a, b) => ui.sort === 'name' ? a.project_name.localeCompare(b.project_name) : b.total_budget - a.total_budget);
        document.getElementById('cip-table').innerHTML = !found.length
            ? `<p class="empty-state">No projects match “${escapeHtml(ui.query)}”.</p>`
            : moneyTable(found.map(p => {
                const funds = p.funds || [];
                return {
                    name: highlight(p.project_name, q), code: highlight(p.function, q), total: p.total_budget,
                    fund: `<span class="fund-chip" data-fund-cat="${escapeHtml(p.fund_category)}">${highlight(p.primary_fund || '—', q)}</span>${funds.length > 1 ? ` +${funds.length - 1}` : ''}`,
                    attrs: ` title="${escapeHtml(funds.map(f => `${f.fund_name} ${fmtAmount(f.amount)}`).join(' · '))}"`,
                };
            }), { first: 'Project', cols: [textCol('fund', 'Funding source')], last: 'Amount' });
        document.getElementById('cip-note').textContent = `${cip.num_projects} projects across ${cip.num_functions} budget functions${q ? ` · ${found.length} shown` : ''}. Capital figures are parsed from the budget ordinance PDF and reconcile to the published total within ~0.3%.`;
    };

    const draw = () => {
        const { fy } = countyState, c = countyEntryFor(fy, county);
        document.getElementById('county-title').innerHTML = officeName(c?.name
            || countyFyList().map(y => countyEntryFor(y, county)).find(Boolean)?.name || '');
        if (!c?.available) {
            const ever = countyEverAvailable(county);
            body.innerHTML = `<div class="empty-state">
                <p>${ever ? `No budget published for <strong>FY${fy}</strong> yet.` : `${escapeHtml(c?.name || 'This county')} budget data is coming soon.`}</p>
                <p>${ever ? 'Pick another fiscal year above.' : 'The county publishes its budget as ordinance PDFs; a parser for it is planned.'}</p>
            </div>`;
            return;
        }

        const { operating: op, cip, total_budget: total = 0 } = c;
        const part = (name, amount, missing, key) => figure(name, amount > 0 ? fmtAmount(amount) : '—',
            amount > 0 ? `${(amount / total * 100).toFixed(0)}%` : missing, key);
        body.innerHTML = `
            <div class="summary-cards-grid">
                ${figure('Total budget', fmtAmount(total), `FY${fy}`)}
                ${part('Operating', c.operating_budget, 'not yet parsed', 'operating')}
                ${part('Capital (CIP)', c.capital_budget, escapeHtml(c.capital_note || 'not included'), 'capital')}
            </div>
            ${c.coverage_note ? `<p class="page-note">${escapeHtml(c.coverage_note)}</p>` : ''}
            ${op?.departments?.length ? countyOperatingHTML(op) : ''}
            ${cip ? countyCapitalHTML(cip, ui) : ''}
            <p class="page-note">Source: <a href="${escapeHtml(c.source.url)}" target="_blank" rel="noopener">${escapeHtml(c.source.label)}</a> · FY${fy}</p>`;

        if (op?.departments?.length) {
            const table = document.getElementById('county-table');
            const drawTable = () => { table.innerHTML = countyTableHTML(op, ui.open); };
            drawTable();
            table.addEventListener('click', (e) => {
                const key = e.target.closest('.county-dept')?.dataset.dept;
                if (!key) return;
                ui.open.has(key) ? ui.open.delete(key) : ui.open.add(key);
                drawTable();
                keepPlace();
                table.querySelector(`[data-dept="${key}"] button`).focus({ preventScroll: true });
            });
            initBlocks(document.getElementById('county-blocks'), () => op.departments.map(d => ({
                code: d.code, name: d.name, label: d.name, total: d.total_budget, cap: 0,
                tip: [d.name, `${fmtAmount(d.total_budget)}, ${sharePct(d.total_budget, op.total)}`],
            })));
        }
        if (cip) {
            drawProjects(cip);
            document.getElementById('cip-search').addEventListener('input', (e) => { ui.query = e.target.value; drawProjects(cip); keepPlace(); });
            initTextSwitch('cip-sort', (sort) => { ui.sort = sort; drawProjects(cip); keepPlace(); });
        }
    };
    initTextSwitch('county-fy', (fy) => { countyState.fy = fy; draw(); keepPlace(); });
    draw();
};
