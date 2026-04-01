/* ═══════════════════════════════════════════════════
   AI STOCK TRACKER — CORE LOGIC
   Firebase Auth + Firestore Integration
   ═══════════════════════════════════════════════════ */

// ─── FIREBASE CONFIG & INIT ─── //
const firebaseConfig = {
    apiKey: "AIzaSyAMkNjSFdmosWdg1P9xCMYm7HU_gHxsUTw",
    authDomain: "shivangnotebook-5bb5e.firebaseapp.com",
    projectId: "shivangnotebook-5bb5e",
    storageBucket: "shivangnotebook-5bb5e.appspot.com",
    messagingSenderId: "673692528868",
    appId: "1:673692528868:web:955a028301772613f93cf1"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// ─── GLOBAL STATE ─── //
let currentUser = null;
let currentStocks = [];
let unsubscribeData = null;

// ─── DOM REFS ─── //
const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DOM = {
    // Stats
    statTotal:    $('#stat-total-val'),
    statHit:      $('#stat-hit-val'),
    statMiss:     $('#stat-miss-val'),
    statPending:  $('#stat-pending-val'),
    statBestAI:   $('#stat-best-ai-val'),

    // Leaderboard
    leaderboard:  $('#leaderboard-container'),
    lbEmpty:      $('#leaderboard-empty'),

    // Table
    tbody:        $('#stocks-tbody'),
    tableSection: $('#table-section'),

    // Filters
    filterAI:     $('#filter-ai'),
    filterStatus: $('#filter-status'),
    filterDate:   $('#filter-date'),
    filterSearch: $('#filter-search'),

    // Add Modal
    modalOverlay: $('#modal-overlay'),
    addModal:     $('#add-modal'),
    stockForm:    $('#stock-form'),
    btnAdd:       $('#btn-add-stock'),
    btnClose:     $('#btn-close-modal'),
    btnCancel:    $('#btn-cancel'),

    // Form inputs
    inpStock:    $('#inp-stock'),
    inpAI:       $('#inp-ai'),
    inpDate:     $('#inp-date'),
    inpCategory: $('#inp-category'),
    inpEntry:    $('#inp-entry'),
    inpTarget:   $('#inp-target'),
    inpSL:       $('#inp-sl'),
    inpReason:   $('#inp-reason'),

    // Status modal
    statusOverlay: $('#status-modal-overlay'),
    statusName:    $('#status-stock-name'),
    btnMarkHit:    $('#btn-mark-hit'),
    btnMarkMiss:   $('#btn-mark-miss'),
    btnMarkPending:$('#btn-mark-pending'),
    btnCloseStatus:$('#btn-close-status'),

    // Auth Modal
    authModalOverlay: $('#auth-modal-overlay'),
    btnCloseAuth:  $('#btn-close-auth'),
    authForm:      $('#auth-form'),
    authEmail:     $('#auth-email'),
    authPassword:  $('#auth-password'),
    authSwitchLink:$('#auth-switch-link'),
    authSwitchText:$('#auth-switch-text'),
    authTitle:     $('#auth-title'),
    btnAuthSubmit: $('#btn-auth-submit'),
    btnLoginHeader:$('#btn-login-header'),
    btnLogout:     $('#btn-logout'),

    // Others
    btnExport:    $('#btn-export'),
    clock:        $('#live-clock'),
    toastContainer: $('#toast-container'),
};


// ─── CLOCK ─── //
function updateClock() {
    const now = new Date();
    const options = {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    };
    DOM.clock.textContent = now.toLocaleDateString('en-IN', options);
}
setInterval(updateClock, 1000);
updateClock();


// ─── TOAST ─── //
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = {
        success: '✅',
        error: '❌',
        info: 'ℹ️'
    };
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
    DOM.toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'toast-out 0.3s ease-in forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}


// ─── AUTHENTICATION LOGIC ─── //
let isSignUpMode = false;

DOM.authSwitchLink.addEventListener('click', (e) => {
    e.preventDefault();
    isSignUpMode = !isSignUpMode;
    if (isSignUpMode) {
        DOM.authTitle.textContent = '🚀 Sign Up';
        DOM.authSwitchText.textContent = 'Already have an account?';
        DOM.authSwitchLink.textContent = 'Login';
        DOM.btnAuthSubmit.textContent = 'Create Account';
    } else {
        DOM.authTitle.textContent = '🔐 Login';
        DOM.authSwitchText.textContent = "Don't have an account?";
        DOM.authSwitchLink.textContent = 'Sign Up';
        DOM.btnAuthSubmit.textContent = 'Login';
    }
});

DOM.authForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = DOM.authEmail.value.trim();
    const pass = DOM.authPassword.value.trim();
    DOM.btnAuthSubmit.disabled = true;

    if (isSignUpMode) {
        auth.createUserWithEmailAndPassword(email, pass)
            .then(() => {
                showToast('Signed up successfully!', 'success');
                closeAuthModal();
            })
            .catch(err => showToast(err.message, 'error'))
            .finally(() => DOM.btnAuthSubmit.disabled = false);
    } else {
        auth.signInWithEmailAndPassword(email, pass)
            .then(() => {
                showToast('Logged in successfully!', 'success');
                closeAuthModal();
            })
            .catch(err => {
                showToast(err.message, 'error');
                DOM.btnAuthSubmit.disabled = false;
            });
    }
});

DOM.btnLoginHeader.addEventListener('click', () => {
    DOM.authModalOverlay.classList.add('active');
});

function closeAuthModal() {
    DOM.authModalOverlay.classList.remove('active');
    DOM.authForm.reset();
}
DOM.btnCloseAuth.addEventListener('click', closeAuthModal);

DOM.btnLogout.addEventListener('click', () => {
    auth.signOut().then(() => showToast('Logged out successfully', 'info'));
});

// Listener for auth state changes
auth.onAuthStateChanged(user => {
    if (user) {
        currentUser = user;
        DOM.btnLoginHeader.style.display = 'none';
        DOM.btnLogout.style.display = 'inline-flex';
        DOM.btnAdd.style.display = 'inline-flex';
        DOM.lbEmpty.innerHTML = '<p>Loading your stocks...</p>';
        DOM.lbEmpty.style.display = 'block';
        
        // Listen to Firestore data
        if (unsubscribeData) unsubscribeData();
        unsubscribeData = db.collection('users').doc(user.uid).collection('stocks')
            .orderBy('createdAt', 'desc')
            .onSnapshot(snapshot => {
                const stocks = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    // Optional: format timestamp if needed, but it's typically fine for JS processing
                    stocks.push({ id: doc.id, ...data });
                });
                currentStocks = stocks;
                refreshAll();
            }, err => {
                showToast('Error fetching data: ' + err.message, 'error');
            });
    } else {
        currentUser = null;
        currentStocks = [];
        if (unsubscribeData) { unsubscribeData(); unsubscribeData = null; }
        DOM.btnLoginHeader.style.display = 'inline-flex';
        DOM.btnLogout.style.display = 'none';
        DOM.btnAdd.style.display = 'none';
        DOM.lbEmpty.innerHTML = '<p>Please login to track your AI suggestions.</p>';
        DOM.lbEmpty.style.display = 'block';
        refreshAll();
    }
});

// ─── MODAL MANAGEMENT ─── //
function openAddModal() {
    if (!currentUser) {
        showToast('Please login to add a stock', 'error');
        return;
    }
    DOM.modalOverlay.classList.add('active');
    DOM.inpDate.value = new Date().toISOString().split('T')[0];
    setTimeout(() => DOM.inpStock.focus(), 100);
}

function closeAddModal() {
    DOM.modalOverlay.classList.remove('active');
    DOM.stockForm.reset();
}

let activeStatusStockId = null;

function openStatusModal(stockId) {
    if (!currentUser) return;
    const stock = currentStocks.find(s => s.id === stockId);
    if (!stock) return;
    activeStatusStockId = stockId;
    DOM.statusName.textContent = `${stock.stockName} (${stock.aiSource})`;
    DOM.statusOverlay.classList.add('active');
}

function closeStatusModal() {
    DOM.statusOverlay.classList.remove('active');
    activeStatusStockId = null;
}


// ─── RENDER STATS ─── //
function renderStats() {
    const stocks = currentStocks;
    const total = stocks.length;
    const hits = stocks.filter(s => s.status === 'target-hit').length;
    const misses = stocks.filter(s => s.status === 'sl-hit').length;
    const pending = stocks.filter(s => s.status === 'pending').length;

    animateNumber(DOM.statTotal, total);
    animateNumber(DOM.statHit, hits);
    animateNumber(DOM.statMiss, misses);
    animateNumber(DOM.statPending, pending);

    // Best AI calc
    const aiStats = getAIStats(stocks);
    let bestAI = '—';
    let bestAccuracy = -1;
    for (const [ai, stats] of Object.entries(aiStats)) {
        const decided = stats.hits + stats.misses;
        if (decided >= 1) {
            const acc = (stats.hits / decided) * 100;
            if (acc > bestAccuracy) {
                bestAccuracy = acc;
                bestAI = ai;
            }
        }
    }
    DOM.statBestAI.textContent = bestAI;
}

function animateNumber(el, target) {
    const current = parseInt(el.textContent) || 0;
    if (current === target) return;

    const duration = 400;
    const start = performance.now();

    function step(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(current + (target - current) * eased);
        if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}


// ─── AI STATS HELPER ─── //
function getAIStats(stocks) {
    const map = {};
    stocks.forEach(s => {
        if (!map[s.aiSource]) {
            map[s.aiSource] = { total: 0, hits: 0, misses: 0, pending: 0 };
        }
        map[s.aiSource].total++;
        if (s.status === 'target-hit') map[s.aiSource].hits++;
        else if (s.status === 'sl-hit') map[s.aiSource].misses++;
        else map[s.aiSource].pending++;
    });
    return map;
}


// ─── RENDER LEADERBOARD ─── //
function renderLeaderboard() {
    const stocks = currentStocks;
    const aiStats = getAIStats(stocks);
    const entries = Object.entries(aiStats);

    if (entries.length === 0) {
        DOM.leaderboard.innerHTML = '';
        DOM.lbEmpty.style.display = 'block';
        return;
    }

    DOM.lbEmpty.style.display = 'none';

    // Sort: accuracy desc, then total desc
    const sorted = entries.map(([ai, stats]) => {
        const decided = stats.hits + stats.misses;
        const accuracy = decided > 0 ? (stats.hits / decided) * 100 : 0;
        return { ai, ...stats, accuracy, decided };
    }).sort((a, b) => {
        if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
        return b.total - a.total;
    });

    DOM.leaderboard.innerHTML = sorted.map((entry, i) => {
        const rank = i + 1;
        const rankClass = rank <= 3 ? `rank-${rank}` : '';
        const rankElClass = rank > 3 ? 'lb-rank-default' : '';
        return `
            <div class="lb-card ${rankClass}">
                <div class="lb-card-top">
                    <div class="lb-rank ${rankElClass}">${rank}</div>
                    <div class="lb-ai-name">${escapeHTML(entry.ai)}</div>
                </div>
                <div class="lb-stats">
                    <div class="lb-stat">
                        <div class="lb-stat-val">${entry.total}</div>
                        <div class="lb-stat-lbl">Total</div>
                    </div>
                    <div class="lb-stat">
                        <div class="lb-stat-val" style="color:var(--green)">${entry.hits}</div>
                        <div class="lb-stat-lbl">Hits ✅</div>
                    </div>
                    <div class="lb-stat">
                        <div class="lb-stat-val" style="color:var(--red)">${entry.misses}</div>
                        <div class="lb-stat-lbl">Miss ❌</div>
                    </div>
                </div>
                <div class="lb-accuracy-text">
                    <span>Accuracy</span>
                    <span>${entry.decided > 0 ? entry.accuracy.toFixed(1) + '%' : 'N/A'}</span>
                </div>
                <div class="lb-accuracy-bar">
                    <div class="lb-accuracy-fill" style="width:${entry.decided > 0 ? entry.accuracy : 0}%"></div>
                </div>
            </div>
        `;
    }).join('');
}


// ─── RENDER TABLE ─── //
function renderTable() {
    const stocks = currentStocks;
    const filtered = applyFilters(stocks);

    // Update AI filter dropdown
    updateAIFilterDropdown(stocks);

    // Show/hide empty state
    if (filtered.length === 0) {
        DOM.tableSection.classList.add('show-empty');
    } else {
        DOM.tableSection.classList.remove('show-empty');
    }

    DOM.tbody.innerHTML = filtered.map(stock => {
        const statusMap = {
            'pending': { label: '⏳ Pending', cls: 'status-pending' },
            'target-hit': { label: '✅ Target Hit', cls: 'status-target-hit' },
            'sl-hit': { label: '❌ SL Hit', cls: 'status-sl-hit' }
        };
        const st = statusMap[stock.status] || statusMap['pending'];
        const dateStr = formatDate(stock.suggestionDate);
        const entryPrice = stock.entryPrice ? `₹${parseFloat(stock.entryPrice).toFixed(2)}` : '—';
        const targetPrice = stock.targetPrice ? `₹${parseFloat(stock.targetPrice).toFixed(2)}` : '—';
        const slPrice = stock.slPrice ? `₹${parseFloat(stock.slPrice).toFixed(2)}` : '—';

        return `
            <tr data-id="${stock.id}">
                <td data-label="Stock">
                    <div class="stock-name">${escapeHTML(stock.stockName)}</div>
                    ${stock.reason ? `<div class="stock-reason" title="${escapeHTML(stock.reason)}">${escapeHTML(stock.reason)}</div>` : ''}
                </td>
                <td data-label="AI Source"><span class="ai-badge">${getAIEmoji(stock.aiSource)} ${escapeHTML(stock.aiSource)}</span></td>
                <td data-label="Date"><span class="date-cell">${dateStr}</span></td>
                <td data-label="Category"><span class="category-badge">${escapeHTML(stock.category || 'N/A')}</span></td>
                <td data-label="Entry" class="price-cell">${entryPrice}</td>
                <td data-label="Target" class="price-cell price-target">${targetPrice}</td>
                <td data-label="SL" class="price-cell price-sl">${slPrice}</td>
                <td data-label="Status">
                    <span class="status-badge ${st.cls}" onclick="openStatusModal('${stock.id}')">${st.label}</span>
                </td>
                <td data-label="Actions">
                    <div class="actions-cell">
                        <button class="btn btn-sm btn-danger" onclick="deleteStock('${stock.id}')" title="Delete">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}


// ─── FILTERS ─── //
function applyFilters(stocks) {
    const aiFilter = DOM.filterAI.value;
    const statusFilter = DOM.filterStatus.value;
    const dateFilter = DOM.filterDate.value;
    const searchFilter = DOM.filterSearch.value.toLowerCase().trim();

    return stocks.filter(s => {
        if (aiFilter !== 'all' && s.aiSource !== aiFilter) return false;
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (dateFilter && s.suggestionDate !== dateFilter) return false;
        if (searchFilter && !s.stockName.toLowerCase().includes(searchFilter)) return false;
        return true;
    });
}

function updateAIFilterDropdown(stocks) {
    const ais = [...new Set(stocks.map(s => s.aiSource))].sort();
    const currentVal = DOM.filterAI.value;

    // Only rebuild if the count changed
    const existingCount = DOM.filterAI.options.length - 1;
    if (existingCount === ais.length) return;

    DOM.filterAI.innerHTML = '<option value="all">All AIs</option>';
    ais.forEach(ai => {
        const opt = document.createElement('option');
        opt.value = ai;
        opt.textContent = ai;
        DOM.filterAI.appendChild(opt);
    });
    DOM.filterAI.value = currentVal;
}


// ─── HELPERS ─── //
function escapeHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getAIEmoji(ai) {
    const map = {
        'chatgpt': '🤖',
        'gemini': '♊',
        'claude': '🟠',
        'copilot': '🔵',
        'perplexity': '🔍',
        'grok': '⚡',
        'deepseek': '🌊',
        'meta ai': '🔷'
    };
    return map[ai.toLowerCase()] || '🤖';
}


// ─── REFRESH ALL ─── //
function refreshAll() {
    renderStats();
    renderLeaderboard();
    renderTable();
}


// ─── ADD STOCK ─── //
function addStock(e) {
    e.preventDefault();

    if (!currentUser) {
        showToast('Please login to add a stock', 'error');
        return;
    }

    const stockName = DOM.inpStock.value.trim().toUpperCase();
    const aiSource = DOM.inpAI.value.trim();
    const suggestionDate = DOM.inpDate.value;
    const category = DOM.inpCategory.value;
    const entryPrice = DOM.inpEntry.value;
    const targetPrice = DOM.inpTarget.value;
    const slPrice = DOM.inpSL.value;
    const reason = DOM.inpReason.value.trim();

    if (!stockName || !aiSource || !suggestionDate) {
        showToast('Stock name, AI source aur date zaruri hai!', 'error');
        return;
    }

    DOM.btnAdd.disabled = true;

    const stock = {
        stockName,
        aiSource,
        suggestionDate,
        category,
        entryPrice: entryPrice || null,
        targetPrice: targetPrice || null,
        slPrice: slPrice || null,
        reason: reason || null,
        status: 'pending',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    db.collection('users').doc(currentUser.uid).collection('stocks')
        .add(stock)
        .then(() => {
            closeAddModal();
            showToast(`${stockName} added from ${aiSource}!`, 'success');
        })
        .catch(err => showToast(err.message, 'error'))
        .finally(() => DOM.btnAdd.disabled = false);
}


// ─── UPDATE STATUS ─── //
function updateStatus(status) {
    if (!activeStatusStockId || !currentUser) return;
    
    db.collection('users').doc(currentUser.uid).collection('stocks').doc(activeStatusStockId)
        .update({ status })
        .then(() => {
            closeStatusModal();
            const labels = {
                'target-hit': 'Target Hit ✅',
                'sl-hit': 'SL Hit ❌',
                'pending': 'Reset to Pending ⏳'
            };
            showToast(`Status updated: ${labels[status]}`, status === 'target-hit' ? 'success' : status === 'sl-hit' ? 'error' : 'info');
        })
        .catch(err => showToast(err.message, 'error'));
}


// ─── DELETE STOCK ─── //
function deleteStock(id) {
    if (!currentUser) return;
    if (!confirm('Are you sure? Yeh stock delete ho jayega!')) return;
    
    db.collection('users').doc(currentUser.uid).collection('stocks').doc(id)
        .delete()
        .then(() => showToast('Stock deleted!', 'info'))
        .catch(err => showToast(err.message, 'error'));
}


// ─── EXPORT DATA ─── //
function exportData() {
    if (currentStocks.length === 0) {
        showToast('No data to export', 'error');
        return;
    }
    const dataJSON = JSON.stringify(currentStocks, null, 2);
    const blob = new Blob([dataJSON], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-stock-tracker-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data exported successfully!', 'success');
}


// ─── EVENT LISTENERS ─── //
DOM.btnAdd.addEventListener('click', openAddModal);
DOM.btnClose.addEventListener('click', closeAddModal);
DOM.btnCancel.addEventListener('click', closeAddModal);
DOM.stockForm.addEventListener('submit', addStock);

DOM.btnCloseStatus.addEventListener('click', closeStatusModal);
DOM.btnMarkHit.addEventListener('click', () => updateStatus('target-hit'));
DOM.btnMarkMiss.addEventListener('click', () => updateStatus('sl-hit'));
DOM.btnMarkPending.addEventListener('click', () => updateStatus('pending'));

DOM.btnExport.addEventListener('click', exportData);

// Filter listeners
DOM.filterAI.addEventListener('change', renderTable);
DOM.filterStatus.addEventListener('change', renderTable);
DOM.filterDate.addEventListener('change', renderTable);
DOM.filterSearch.addEventListener('input', renderTable);

// Close modals on overlay click
DOM.modalOverlay.addEventListener('click', (e) => {
    if (e.target === DOM.modalOverlay) closeAddModal();
});
DOM.statusOverlay.addEventListener('click', (e) => {
    if (e.target === DOM.statusOverlay) closeStatusModal();
});
DOM.authModalOverlay.addEventListener('click', (e) => {
    if (e.target === DOM.authModalOverlay) closeAuthModal();
});

// Keyboard: Escape to close
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeAddModal();
        closeStatusModal();
        closeAuthModal();
    }
});


// ─── INIT ─── //
refreshAll();
