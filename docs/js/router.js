// Simple client-side router
class Router {
    constructor(routes) {
        this.routes = routes || [];
        this.rootElement = document.getElementById('app');
        // Don't auto-initialize, let the caller control when to init
        this.init();
    }

    async init() {
        // The first page may not be HB1800, whose opening line is in the HTML
        const path = (window.location.hash.slice(1) || '/').split('?')[0];
        this.updateHeaderText(path);
        this.updateActiveLink(path);

        // Set initial loading state
        this.rootElement.innerHTML = `
            <div class="loading">
                <div class="spinner"></div>
                <p>Loading budget data...</p>
            </div>`;
        
        try {
            // Load all data sources in parallel
            const loadPromises = [];

            if (window.loadDepartments) {
                loadPromises.push(window.loadDepartments());
            }
            if (window.loadSummaryStats) {
                loadPromises.push(window.loadSummaryStats());
            }
            if (window.loadPrograms) {
                loadPromises.push(window.loadPrograms());
            }
            if (window.loadFYComparison) {
                loadPromises.push(window.loadFYComparison());
            }
            if (window.loadGovernorRequest) {
                loadPromises.push(window.loadGovernorRequest());
            }
            if (window.loadDraftComparison) {
                loadPromises.push(window.loadDraftComparison());
            }
            if (window.loadProgramPurposes) {
                loadPromises.push(window.loadProgramPurposes());
            }
            if (window.loadProjects) {
                loadPromises.push(window.loadProjects());
            }
            if (window.loadHistoricalTrends) {
                loadPromises.push(window.loadHistoricalTrends());
            }
            if (window.loadByDeptDatasets) {
                loadPromises.push(window.loadByDeptDatasets());
            }
            if (window.loadObligatedCosts) {
                loadPromises.push(window.loadObligatedCosts());
            }
            if (window.loadActuals) {
                loadPromises.push(window.loadActuals());
            }
            if (window.loadSchoolFoodService) {
                loadPromises.push(window.loadSchoolFoodService());
            }
            if (window.loadCountyBudgets) {
                loadPromises.push(window.loadCountyBudgets());
            }

            // Wait for both to complete
            await Promise.all(loadPromises);
            
            // Set up event listeners
            window.addEventListener('popstate', () => this.handleRoute());
            
            document.addEventListener('click', (e) => {
                const link = e.target.closest('a');
                if (link && link.getAttribute('href')?.startsWith('#')) {
                    // A new tab or window is the browser's to open
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    const path = link.getAttribute('href');
                    Place.save();
                    window.history.pushState({}, '', path);
                    this.handleRoute();
                }
            });
            
            // Initial route handling
            this.handleRoute();
        } catch (error) {
            console.error('Error initializing router:', error);
            this.rootElement.innerHTML = `
                <div class="error-message">
                    <h2>Error Loading Application</h2>
                    <p>There was an error loading the budget data. Please refresh the page to try again.</p>
                    <p>${error.message}</p>
                </div>`;
        }
    }

    async handleRoute() {
        const fullHash = window.location.hash.slice(1) || '/';
        const qIdx = fullHash.indexOf('?');
        const path = qIdx >= 0 ? fullHash.slice(0, qIdx) : fullHash;
        window._routeQueryString = qIdx >= 0 ? fullHash.slice(qIdx + 1) : '';
        // Where the reader was on this page, if they are coming back to it
        const y = history.state?.y;
        Place.pause();
        
        // Find matching route (including parameterized routes)
        let route = this.routes.find(r => r.path === path);
        
        // If no exact match, check for parameterized routes
        let params = {};
        if (!route) {
            route = this.routes.find(r => {
                if (r.path.includes(':')) {
                    const routeParts = r.path.split('/');
                    const pathParts = path.split('/');
                    
                    if (routeParts.length !== pathParts.length) return false;
                    
                    const matches = routeParts.every((part, index) => {
                        if (part.startsWith(':')) {
                            // Extract parameter
                            const paramName = part.slice(1);
                            params[paramName] = pathParts[index];
                            return true;
                        }
                        return part === pathParts[index];
                    });
                    
                    return matches;
                }
                return false;
            });
        }
        
        // Fallback to wildcard route
        if (!route) {
            route = this.routes.find(r => r.path === '*');
        }
        
        if (route) {
            try {
                // The slot beside the lead sentence belongs to the page being
                // left; the next page's init fills it again if it needs to.
                document.getElementById('app-lead-slot')?.replaceChildren();

                // Show loading state
                this.rootElement.innerHTML = `
                    <div class="loading">
                        <div class="spinner"></div>
                        <p>Loading...</p>
                    </div>`;
                
                // Load and render the component
                const html = await route.component(params);
                this.rootElement.innerHTML = html;
                // With the page: the open tab takes the page's color
                this.updateActiveLink(path);
                this.updateHeaderText(path);
                
                // Initialize any component-specific logic
                if (route.init) {
                    await route.init();
                }

                // Notify parent if in iframe
                this.notifyParentHeight();
                // The page's height settles once its fonts are in
                if (y != null) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 800))]);
                Place.arrived(y);
                
            } catch (error) {
                console.error('Error loading route:', error);
                this.rootElement.innerHTML = `
                    <div class="error-message">
                        <h2>Error Loading Page</h2>
                        <p>There was an error loading the requested page. Please try again later.</p>
                        <a href="#/" class="button">Return Home</a>
                    </div>`;
            }
        }
    }
    
    updateHeaderText(path) {
        // `lead` opens the page in large type, `subtitle` goes under it in small
        const configs = {
            '/fy2028-29': {
                subtitle: 'FY2028–29 · What the Governor is asking for, next to what was enacted for FY2027.',
                docTitle: 'Governor’s FY2028–29 Request · Hawaiʻi Budget Tracker'
            },
            '/enacted': {
                docTitle: 'Hawaiʻi Budget Tracker · By Department'
            },
            '/history': {
                docTitle: 'Hawaiʻi Budget Tracker · By Department'
            },
            '/actuals': {
                lead: 'What was actually spent in FY2025 vs the budget, by department.',
                subtitle: 'Budgetary basis, appropriated funds. A completed year — separate from the FY2026–27 bills.',
                docTitle: 'Actual Spending · Hawaiʻi Budget Tracker'
            },
            '/school-food-service': {
                subtitle: '',
                docTitle: 'School Food Service · Hawaiʻi Budget Tracker'
            },
            '/find': {
                subtitle: '',
                docTitle: 'Search · Hawaiʻi Budget Tracker'
            },
            '/about': {
                subtitle: '',
                docTitle: 'About · Hawaiʻi Budget Tracker'
            }
        };

        const defaults = {
            lead: 'FY2026–27 · Compare the Governor, House, and Senate drafts.',
            docTitle: 'Hawaiʻi Budget Tracker · HB1800'
        };
        // Pages that open with their own heading show no lead sentence. The
        // default one describes HB1800 and would be wrong anywhere else.
        const isHb1800 = path === '/' || path === '/drafts';

        // County routes are parameterized (/counties/honolulu …) so they're
        // matched by prefix rather than the exact-path config table.
        const isCounties = path.startsWith('/counties');
        const cfg = isCounties
            ? {
                subtitle: 'County operating budgets · what each county government plans to spend.',
                docTitle: 'County Budgets · Hawaiʻi Budget Tracker'
            }
            : (configs[path] || defaults);

        const subtitleEl = document.querySelector('.app-header-subtitle');
        if (subtitleEl) {
            const { lead = '', subtitle = '' } = cfg;
            subtitleEl.innerHTML = `${lead && `<strong>${lead}</strong> `}${subtitle}`;
            subtitleEl.hidden = !(lead || subtitle) || (cfg === defaults && !isHb1800);
        }
        const dept = path.startsWith('/department/') && departmentsData.find(d => d.id === path.split('/')[2]);
        document.title = dept ? `${placeName(dept.name)} · Hawaiʻi Budget Tracker`
            : cfg === defaults && !isHb1800 ? 'Hawaiʻi Budget Tracker' : cfg.docTitle;

        // Page-specific footer source line. The School Food Service page draws
        // from HIDOE rather than the HB1800 bill, so override the footnote there.
        const footerSourceEl = document.querySelector('.app-footer-source');
        if (footerSourceEl) {
            if (isCounties) {
                footerSourceEl.innerHTML = 'Data Source: county budget documents — Honolulu via <a href="https://data.honolulu.gov" target="_blank" rel="noopener">data.honolulu.gov</a> + capital budget ordinance; Kauaʻi operating &amp; capital budget ordinances; Maui FY2026 Mayor’s Proposed budget; Hawaiʻi FY2026-27 operating budget (Bill 135, by fund)';
            } else if (path === '/fy2028-29') {
                footerSourceEl.innerHTML = 'Data Source: <a href="https://budget.hawaii.gov/budget/executive-biennium-budget-fiscal-budget-2027-2029/" target="_blank" rel="noopener">FB 2027–29 Executive Biennium Budget</a> (December 2026) and Act 175 (2026) for FY2027';
            } else if (path === '/school-food-service') {
                footerSourceEl.innerHTML = 'Data Source: <a href="https://hawaiipublicschools.org/data-reports/fiscal/" target="_blank" rel="noopener">HIDOE School Food Services</a> · cash basis, FY2021–FY2025 (as of June 30, 2025)';
            } else {
                footerSourceEl.innerHTML = 'Data Source: <a href="https://www.capitol.hawaii.gov/sessions/session2026/bills/HB1800_CD1_.HTM" target="_blank" rel="noopener">HB1800</a> Supplemental Appropriations, enacted as Act 175 (June 26, 2026)';
            }
        }
    }

    updateActiveLink(path) {
        // A page without a tab of its own sits under the tab that leads to it
        const tab = /^\/(department\/|search|compare|school-food-service)/.test(path) ? '/enacted'
            : path === '/drafts' ? '/' : path;
        document.querySelectorAll('.nav-link').forEach(link => {
            const linkPath = link.getAttribute('href').slice(1);
            link.classList.toggle('active', linkPath === tab);
            if (linkPath === tab) link.setAttribute('aria-current', linkPath === path ? 'page' : 'true');
            else link.removeAttribute('aria-current');
        });
    }
    
    notifyParentHeight() {
        // Only run if we're inside an iframe
        if (window.self !== window.top) {
            const height = document.documentElement.scrollHeight;
            window.parent.postMessage({ 
                type: 'setHeight', 
                height: height 
            }, '*');
        }
    }
}

// Export the router for use in app.js
window.Router = Router;
