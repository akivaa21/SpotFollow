// app.js

/**
 * State Management
 */
const state = {
    connected: false,
    virtualDate: new Date(), // The "Simulated" current time
    monitoredChanges: [], // List of changes we are tracking
    agentsActive: false
};

// UI Elements
const ui = {
    connectBtn: document.getElementById('connectAdsBtn'),
    simulateBtn: document.getElementById('simulateTimeBtn'),
    changeFeed: document.getElementById('changeFeed'),
    agentActivities: document.getElementById('agentActivities'),
    monitoredCount: document.getElementById('monitoredCount'),
    upliftCount: document.getElementById('upliftCount')
};

/**
 * Mock Google Ads Service
 * Simulates fetching data from the API
 */
class GoogleAdsService {
    constructor() {
        // Mock database of changes
        this.changes = [
            {
                id: 'chg_001',
                type: 'AD_TEXT_ASSET_UPDATE',
                campaign: 'Summer Sale 2026',
                entity: 'Ad Group #1',
                details: 'Headline updated: "Best Deals" -> "50% Off Now"',
                timestamp: new Date(state.virtualDate.getTime() - (1000 * 60 * 60 * 4)), // 4 hours ago
                baseCTR: 2.1, // percentage
                newCTR: 2.8 // percentage (improved)
            },
            {
                id: 'chg_002',
                type: 'KEYWORD_ADDED',
                campaign: 'Brand General',
                entity: 'Broad Match',
                details: 'Added keyword: "buy shoes online"',
                timestamp: new Date(state.virtualDate.getTime() - (1000 * 60 * 60 * 24)), // 1 day ago
                baseCTR: 1.5,
                newCTR: 1.4 // (decreased slightly)
            }
        ];
    }

    async getChangeHistory() {
        return new Promise(resolve => {
            setTimeout(() => {
                // Return changes that happened "before" now relative to simulation
                resolve(this.changes);
            }, 800);
        });
    }

    // Mock fetching stats for a specific period
    async getStats(changeId, isAfter) {
        // Find the mock change to know the "truth"
        const change = this.changes.find(c => c.id === changeId);

        let ctr = isAfter ? change.newCTR : change.baseCTR;

        // Add some random noise
        const noise = (Math.random() * 0.2) - 0.1;
        return {
            ctr: (ctr + noise).toFixed(2)
        };
    }
}

const adsService = new GoogleAdsService();

/**
 * Agents
 */
class AgentSystem {
    logActivity(message) {
        const div = document.createElement('div');
        div.className = 'agent-item';
        div.innerText = `🤖 ${message}`;

        // Add at top
        if (ui.agentActivities.querySelector('.empty-state')) {
            ui.agentActivities.innerHTML = '';
        }
        ui.agentActivities.prepend(div);

        // Limit to 5
        if (ui.agentActivities.children.length > 5) {
            ui.agentActivities.lastChild.remove();
        }
    }

    async scanForChanges() {
        this.logActivity('Generic Observer: Scanning Change History...');
        const changes = await adsService.getChangeHistory();

        changes.forEach(change => {
            // Check if we are already monitoring this
            if (state.monitoredChanges.find(mc => mc.id === change.id)) return;

            this.logActivity(`Found new change: ${change.id}`);
            this.startMonitoring(change);
        });
    }

    startMonitoring(change) {
        const monitorTask = {
            ...change,
            status: 'WAITING', // WAITING, READY, COMPLETED
            checkDate: new Date(change.timestamp.getTime() + (1000 * 60 * 60 * 48)) // + 2 Days
        };
        state.monitoredChanges.push(monitorTask);
        this.updateStats();
        renderChanges();
    }

    async runAnalysis() {
        this.logActivity('Analyst Agent: Checking mature monitors...');

        for (let task of state.monitoredChanges) {
            if (task.status === 'COMPLETED') continue;

            const timeDiff = state.virtualDate - task.timestamp;
            const hoursDiff = timeDiff / (1000 * 60 * 60);

            if (hoursDiff >= 48) { // 2 Days passed
                task.status = 'ANALYZING';
                renderChanges();
                this.logActivity(`Analyzing impact for ${task.id}...`);

                // Simulate analysis delay
                await new Promise(r => setTimeout(r, 1500));

                const statsBefore = await adsService.getStats(task.id, false);
                const statsAfter = await adsService.getStats(task.id, true);

                const uplift = ((statsAfter.ctr - statsBefore.ctr) / statsBefore.ctr) * 100;

                task.result = {
                    before: statsBefore.ctr,
                    after: statsAfter.ctr,
                    uplift: uplift.toFixed(1)
                };
                task.status = 'COMPLETED';
                renderChanges();
                this.logActivity(`Analysis Complete: ${task.id} -> ${uplift > 0 ? '+' : ''}${task.result.uplift}% CTR`);
                this.updateStats();
            }
        }
    }

    updateStats() {
        const active = state.monitoredChanges.filter(c => c.status !== 'COMPLETED').length;
        const completed = state.monitoredChanges.filter(c => c.status === 'COMPLETED');

        ui.monitoredCount.innerText = active;

        if (completed.length > 0) {
            const avgUplift = completed.reduce((acc, curr) => acc + parseFloat(curr.result.uplift), 0) / completed.length;
            ui.upliftCount.innerText = `${avgUplift > 0 ? '+' : ''}${avgUplift.toFixed(1)}%`;
            ui.upliftCount.parentElement.querySelector('.stat-icon').style.background = avgUplift > 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)';
            ui.upliftCount.parentElement.querySelector('.stat-icon').style.color = avgUplift > 0 ? '#34d399' : '#f87171';
        }
    }
}

const agents = new AgentSystem();

/**
 * Rendering
 */
function renderChanges() {
    if (state.monitoredChanges.length === 0) return;

    ui.changeFeed.innerHTML = '';

    // Sort by newest
    state.monitoredChanges.slice().reverse().forEach(task => {
        const div = document.createElement('div');
        div.className = 'change-item';

        let statusHtml = '';
        if (task.status === 'WAITING') {
            statusHtml = `<span class="status-indicator"><div class="dot waiting"></div> Monitoring (Wait 2 days)</span>`;
        } else if (task.status === 'ANALYZING') {
            statusHtml = `<span class="status-indicator analyzing"><div class="dot processing"></div> Analyzing Impact...</span>`;
        } else if (task.status === 'COMPLETED') {
            const isGood = parseFloat(task.result.uplift) > 0;
            const color = isGood ? '#34d399' : '#f87171';
            statusHtml = `
                <div style="margin-top: 0.5rem; padding-top: 0.5rem; border-top: 1px solid rgba(255,255,255,0.1)">
                    <span style="color: ${color}; font-weight: bold">
                        ${isGood ? '🚀' : '📉'} CTR Impact: ${task.result.uplift}%
                    </span>
                    <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 0.25rem;">
                        ${task.result.before}% -> ${task.result.after}%
                    </div>
                </div>
            `;
        }

        div.innerHTML = `
            <div class="change-header">
                <span class="change-type">${task.type}</span>
                <span class="change-date">${task.timestamp.toLocaleDateString()}</span>
            </div>
            <div class="change-details">
                <strong>${task.campaign}</strong><br>
                ${task.details}
            </div>
            ${statusHtml}
        `;
        ui.changeFeed.appendChild(div);
    });
}

/**
 * Event Listeners
 */
ui.connectBtn.addEventListener('click', async () => {
    // DISCONNECT FLOW
    if (state.connected) {
        state.connected = false;
        ui.connectBtn.innerHTML = '<span class="icon-google">G</span> Connect Google Ads';
        ui.connectBtn.className = 'btn-primary'; // Reset classes
        agents.logActivity('System: Disconnected from Google Ads.');

        // Remove hover listeners
        ui.connectBtn.onmouseenter = null;
        ui.connectBtn.onmouseleave = null;
        return;
    }

    // CONNECT FLOW
    ui.connectBtn.innerHTML = '<span class="analyzing">Connecting...</span>';
    await new Promise(r => setTimeout(r, 1000));

    state.connected = true;
    updateConnectedButtonState();

    agents.logActivity('System: Connection to Google Ads API established.');
    agents.scanForChanges();
});

function updateConnectedButtonState() {
    // Default State
    const setConnectedStyle = () => {
        ui.connectBtn.innerHTML = '<span class="icon-google">G</span> Connected';
        ui.connectBtn.className = 'btn-secondary';
    };

    // Hover State (Disconnect)
    const setHoverStyle = () => {
        ui.connectBtn.innerHTML = 'Disconnect';
        ui.connectBtn.className = 'btn-secondary btn-danger';
    };

    setConnectedStyle();

    // Add Hover Logic
    ui.connectBtn.onmouseenter = setHoverStyle;
    ui.connectBtn.onmouseleave = setConnectedStyle;
}

ui.simulateBtn.addEventListener('click', () => {
    if (!state.connected) {
        alert("Please connect Google Ads first!");
        return;
    }

    // Advance time by 2 days
    state.virtualDate = new Date(state.virtualDate.getTime() + (1000 * 60 * 60 * 48));
    agents.logActivity(`System: Time warped! Current Date: ${state.virtualDate.toLocaleDateString()}`);

    // Trigger agents
    agents.runAnalysis();

    // Also simulate maybe finding MORE changes in the future? 
    // For now let's just analyze existing ones to keep demo focused.
});

/**
 * Generator Logic
 */

const generatorUI = {
    navItem: document.getElementById('nav-generator'),
    navMySite: document.getElementById('nav-mysite'),
    navComp: document.getElementById('nav-competitors'),
    viewDashboard: document.getElementById('view-dashboard'),
    viewGenerator: document.getElementById('view-generator'),
    viewMySite: document.getElementById('view-mysite'),
    viewComp: document.getElementById('view-competitors'),
    input: document.getElementById('keywordInput'),
    targetUrl: document.getElementById('targetUrl'),
    genKeywordsBtn: document.getElementById('genKeywordsBtn'),
    genUrlBtn: document.getElementById('genUrlBtn'),
    genCompetitorBtn: document.getElementById('genCompetitorBtn'),
    downloadBtn: document.getElementById('downloadCsvBtn'),
    results: document.getElementById('resultsFeed'),
    badge: document.getElementById('resultsBadge')
};

const settingsUI = {
    myPageUrlInput: document.getElementById('myPageUrlInput'),
    saveMySiteBtn: document.getElementById('saveMySiteBtn'),
    mySiteList: document.getElementById('mySiteList'),
    compUrlInput: document.getElementById('compUrlInput'),
    saveCompBtn: document.getElementById('saveCompBtn'),
    competitorList: document.getElementById('competitorList')
};

let lastGeneratedAssets = [];
const appState = {
    mySites: [],
    competitors: []
};

// Simple Router
document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', (e) => {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        e.currentTarget.classList.add('active');

        const views = [generatorUI.viewDashboard, generatorUI.viewGenerator, generatorUI.viewMySite, generatorUI.viewComp];
        views.forEach(v => v.style.display = 'none');

        if (e.currentTarget.id === 'nav-generator') generatorUI.viewGenerator.style.display = 'block';
        else if (e.currentTarget.id === 'nav-mysite') generatorUI.viewMySite.style.display = 'block';
        else if (e.currentTarget.id === 'nav-competitors') generatorUI.viewComp.style.display = 'block';
        else generatorUI.viewDashboard.style.display = 'block';
    });
});

/**
 * URL Management (My Site & Competitors)
 */
function renderUrlList(listId, items) {
    const list = document.getElementById(listId);
    list.innerHTML = items.length === 0 ? '<div class="empty-state">No URLs saved yet.</div>' : '';
    items.forEach((url, index) => {
        const div = document.createElement('div');
        div.className = 'url-item';
        div.innerHTML = `
            <span class="url-text">${url}</span>
            <button class="btn-remove" onclick="removeUrl('${listId}', ${index})">Remove</button>
        `;
        list.appendChild(div);
    });
}

window.removeUrl = (listId, index) => {
    if (listId === 'mySiteList') appState.mySites.splice(index, 1);
    else appState.competitors.splice(index, 1);
    renderUrlList(listId, listId === 'mySiteList' ? appState.mySites : appState.competitors);
};

settingsUI.saveMySiteBtn.addEventListener('click', () => {
    const url = settingsUI.myPageUrlInput.value.trim();
    if (url) {
        appState.mySites.push(url);
        settingsUI.myPageUrlInput.value = '';
        renderUrlList('mySiteList', appState.mySites);
        agents.logActivity(`System: Saved landing page ${url}`);
    }
});

settingsUI.saveCompBtn.addEventListener('click', () => {
    const url = settingsUI.compUrlInput.value.trim();
    if (url) {
        appState.competitors.push(url);
        settingsUI.compUrlInput.value = '';
        renderUrlList('competitorList', appState.competitors);
        agents.logActivity(`System: Now tracking competitor ${url}`);
    }
});

/**
 * Generation Methods
 */

async function startGeneration(mode, inputKeywords, url) {
    generatorUI.results.innerHTML = '<div class="empty-state analyzing">🤖 Agent is analyzing...</div>';
    generatorUI.badge.innerText = 'Analyzing...';

    // Mode specific log
    if (mode === 'url') agents.logActivity(`Analyst Agent: Extracting themes from ${url}...`);
    else if (mode === 'comp') agents.logActivity(`Scraper Agent: Analyzing competitor ads for "${inputKeywords.join(', ')}"...`);
    else agents.logActivity(`Copywriter Agent: Generating copies for ${inputKeywords.length} keywords...`);

    // Simulate agent "work"
    await new Promise(r => setTimeout(r, 2000));

    let keywordsToUse = inputKeywords;

    if (mode === 'url' && url) {
        // Mock extraction: take domain parts or meta
        keywordsToUse = [url.split('/')[2] || 'Landing Page', 'Top Services', 'Expert Reviews'];
    }

    if (mode === 'comp') {
        agents.logActivity('Vision Agent: OCR Scanning competitor ad images...');
        await new Promise(r => setTimeout(r, 1000));
        agents.logActivity('System: Competitor headlines extracted successfully.');
    }

    lastGeneratedAssets = generateAdCopies(keywordsToUse);
    renderResults(lastGeneratedAssets);
    agents.logActivity('System: Generation complete.');
}

generatorUI.genKeywordsBtn.addEventListener('click', () => {
    const kws = generatorUI.input.value.split('\n').filter(k => k.trim());
    if (kws.length === 0) return alert("Please enter keywords.");
    startGeneration('keywords', kws);
});

generatorUI.genUrlBtn.addEventListener('click', () => {
    const url = generatorUI.targetUrl.value.trim();
    const kws = generatorUI.input.value.split('\n').filter(k => k.trim());
    if (!url) return alert("Please enter your URL.");
    startGeneration('url', kws, url);
});

generatorUI.genCompetitorBtn.addEventListener('click', () => {
    const kws = generatorUI.input.value.split('\n').filter(k => k.trim());
    if (kws.length === 0) return alert("Please enter keywords for competitor research.");
    startGeneration('comp', kws);
});

// CSV Export Logic
generatorUI.downloadBtn.addEventListener('click', () => {
    if (lastGeneratedAssets.length === 0) return;

    let csvContent = "Keyword,Type,Text,Length\n";

    lastGeneratedAssets.forEach(group => {
        group.headlines.forEach(hl => {
            csvContent += `"${group.keyword}","Headline","${hl}",${hl.length}\n`;
        });
        group.descriptions.forEach(desc => {
            csvContent += `"${group.keyword}","Description","${desc}",${desc.length}\n`;
        });
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `spotfollow_ads_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});

// Python-like len() function wrapper for strictness
const pythonLen = (str) => str.length;

// Function words that should stay lowercase per user rule
const functionWords = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'for', 'nor', 'so', 'in', 'on', 'at', 'to', 'from', 'by', 'with', 'of', 'as', 'if', 'is', 'vs']);

function applyCasingRules(text) {
    if (!text) return text;
    return text.split(' ').map((word, index) => {
        const lowerWord = word.toLowerCase();
        // Keep function words small unless they start the headline
        if (index === 0 || !functionWords.has(lowerWord)) {
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        }
        return lowerWord;
    }).join(' ');
}

/**
 * CREATIVE MARKETING ENGINE
 * Generates headlines that "Make Sense" and follow High-CTR psychological patterns.
 */
// STRICT GOOGLE ADS LIMITS (UNBREAKABLE RULES)
const MAX_HEADLINE_LEN = 30; // pythonLen() must be <= 30
const MAX_DESC_LEN = 90;     // pythonLen() must be <= 90

/**
 * UNBREAKABLE VALIDATOR
 * If a sentence exceeds the limit, this function REWRITES it by removing
 * fluff words while keeping the core meaning, using pythonLen() at Every Step.
 */
function strictlyValidate(text, limit) {
    let current = text.trim();

    // Check if we are already safe using pythonLen()
    if (pythonLen(current) <= limit) return current;

    // RULE: If over limit, start aggressive simplification
    // 1. Remove punctuations
    current = current.replace(/[:!?]/g, '');
    if (pythonLen(current) <= limit) return current;

    // 2. Shorten common marketing words
    const shortcuts = {
        "Compared": "Vs",
        "Comparison": "Vs",
        "The Best": "Best",
        "For 2026": "2026",
        "Tested": "Top",
        "Read Now": "Now",
        "Expert Reviews": "Reviews"
    };

    for (let [long, short] of Object.entries(shortcuts)) {
        current = current.replace(new RegExp(long, 'gi'), short);
        if (pythonLen(current) <= limit) return current;
    }

    // 3. Last Resort: Word Pruning from the end (Aggressive Rewrite)
    let words = current.split(' ');
    while (pythonLen(words.join(' ')) > limit && words.length > 1) {
        words.pop(); // Remove the last word until it fits
    }

    return applyCasingRules(words.join(' '));
}

function generateAdCopies(keywords) {
    const assets = [];

    keywords.forEach(kw => {
        kw = kw.trim();
        const res = { keyword: kw, headlines: [], descriptions: [] };
        const capKw = kw.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

        // 1. HEADLINES (Target: 30)
        const triggerGroups = [
            { base: `Best ${capKw} 2026`, fillers: ["Ranked", "Tested", "Now"] },
            { base: `Why Choose ${capKw}`, fillers: ["See Why", "Read Now"] },
            { base: `Top Rated ${capKw}`, fillers: ["Compare", "Reviews"] },
            { base: `${capKw} vs The Rest`, fillers: ["Winner", "2026"] },
            { base: `Stop! Read ${capKw}`, fillers: ["Save", "Alert"] }
        ];

        triggerGroups.forEach(group => {
            let base = applyCasingRules(group.base);
            let bestHl = strictlyValidate(base, MAX_HEADLINE_LEN);

            // Try to expand but stay unbreakable
            for (const filler of group.fillers) {
                let candidate = applyCasingRules(`${base}: ${filler}`);
                if (pythonLen(candidate) <= MAX_HEADLINE_LEN) { // Mandatory pythonLen() check
                    if (pythonLen(candidate) > pythonLen(bestHl)) {
                        bestHl = candidate;
                    }
                }
            }

            // Final Unbreakable Check
            res.headlines.push(strictlyValidate(bestHl, MAX_HEADLINE_LEN));
        });

        // 2. DESCRIPTIONS (Target: 90)
        const descBases = [
            `Stop searching for the best ${kw}. We did the hard work for you. Compare the top brands now.`,
            `Is ${kw} worth it? See the 2026 side-by-side comparison everyone is talking about today.`,
            `Don't settle for less. Find out which ${kw} brands deliver on their promises. Read reviews.`
        ];

        const descTails = ["Expert Verified.", "Read Our Picks.", "Updated Daily.", "See Ranking."];

        descBases.forEach(base => {
            let bestDesc = strictlyValidate(base, MAX_DESC_LEN);

            for (const tail of descTails) {
                let candidate = applyCasingRules(`${bestDesc} ${tail}`);
                if (pythonLen(candidate) <= MAX_DESC_LEN) { // Mandatory pythonLen() check
                    bestDesc = candidate;
                }
            }

            // Final Unbreakable Check
            res.descriptions.push(strictlyValidate(bestDesc, MAX_DESC_LEN));
        });

        assets.push(res);
    });

    return assets;
}

function renderResults(assets) {
    generatorUI.results.innerHTML = '';
    let total = 0;

    assets.forEach(group => {
        // Only render if we have valid assets
        if (group.headlines.length === 0 && group.descriptions.length === 0) return;

        total += (group.headlines.length + group.descriptions.length);

        const groupDiv = document.createElement('div');
        groupDiv.className = 'ad-asset-group';

        let html = `<h3>Key: "${group.keyword}"</h3>`;

        // Headlines
        if (group.headlines.length > 0) {
            html += `<div style="margin-bottom:0.5rem; color:var(--text-secondary); font-size:0.8rem">HEADLINES (30 chars)</div>`;
            group.headlines.forEach(hl => {
                html += `
                <div class="asset-row">
                    <span class="asset-text">${hl}</span>
                    <span class="asset-meta check-pass">Len: ${pythonLen(hl)}</span>
                </div>`;
            });
        }

        // Descriptions
        if (group.descriptions.length > 0) {
            html += `<div style="margin-top:1rem; margin-bottom:0.5rem; color:var(--text-secondary); font-size:0.8rem">DESCRIPTIONS (90 chars)</div>`;
            group.descriptions.forEach(desc => {
                html += `
                <div class="asset-row">
                    <span class="asset-text" style="max-width: 80%">${desc}</span>
                    <span class="asset-meta check-pass">Len: ${pythonLen(desc)}</span>
                </div>`;
            });
        }

        groupDiv.innerHTML = html;
        generatorUI.results.appendChild(groupDiv);
    });

    generatorUI.badge.innerText = `${total} Assets`;
    generatorUI.downloadBtn.style.display = total > 0 ? 'inline-block' : 'none';
}
