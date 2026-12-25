import { PlacementAPI } from './api.js';

const TOMCAT_URL = window.TOMCAT_URL || 'http://localhost:8085/placementx-backend/api';

const TRANSLATIONS = {
    en: {
        brand: 'Mangayarkarasi College of Engineering, Madurai | Placement Portal',
        helpSupport: 'Help & Support',
        drivesActive: 'Drives Active',
        placedThisYear: 'Placed This Year',
        eyebrow: 'MANGAYARKARASI COLLEGE OF ENGINEERING, MADURAI',
        heroTitle: 'College Placement System',
        heroSubtitle: 'Welcome to the unified campus placement hub. Select your workspace portal below to get started.',
        naac: 'Accredited by NAAC',
        iso: 'ISO 9001:2015',
        studentPortal: 'Student Portal',
        activeDrives: 'Active Drives',
        accessPortal: 'Access Portal',
        tpoPortal: 'Placement Officer (TPO)',
        adminHub: 'Admin Hub',
        recruiterPortal: 'Recruiter Module',
        partnerPortal: 'Partner Portal',
        managementPortal: 'Management Admin',
        systemAdmin: 'System Admin',
        partnersTitle: 'Our Key Hiring Partners & Recruiters',
        partnersCount: '120+ Recruiting Partners',
        footer: '© Mangayarkarasi College of Engineering, Madurai. Powered by Placement Cell.',
        back: 'Back',
        notifications: 'Notifications',
        clearAll: 'Clear All',
        login: 'Login',
        verifyAccess: 'Verify & Access',
        usernamePlaceholder: 'User ID / Username',
        passwordPlaceholder: 'Password'
    },
    ta: {
        brand: 'மங்கையர்க்கரசி பொறியியல் கல்லூரி, மதுரை | வேலைவாய்ப்பு தளம்',
        helpSupport: 'உதவி மற்றும் ஆதரவு',
        drivesActive: 'செயலில் உள்ள முகாம்கள்',
        placedThisYear: 'இந்த ஆண்டு தேர்வானோர்',
        eyebrow: 'மங்கையர்க்கரசி பொறியியல் கல்லூரி, மதுரை',
        heroTitle: 'கல்லூரி வேலைவாய்ப்பு அமைப்பு',
        heroSubtitle: 'ஒருங்கிணைந்த வளாக வேலைவாய்ப்பு மையத்திற்கு வரவேற்கிறோம். தொடங்க கீழே உள்ள போர்ட்டலைத் தேர்ந்தெடுக்கவும்.',
        naac: 'NAAC அங்கீகாரம் பெற்றது',
        iso: 'ISO 9001:2015',
        studentPortal: 'மாணவர் போர்ட்டல்',
        activeDrives: 'செயலில் உள்ள முகாம்கள்',
        accessPortal: 'போர்ட்டலைத் திற',
        tpoPortal: 'வேலைவாய்ப்பு அதிகாரி (TPO)',
        adminHub: 'நிர்வாக மையம்',
        recruiterPortal: 'நிறுவனப் பிரதிநிதி தொகுதி',
        partnerPortal: 'கூட்டாளர் போர்ட்டல்',
        managementPortal: 'மேலாண்மை நிர்வாகி',
        systemAdmin: 'அமைப்பு நிர்வாகி',
        partnersTitle: 'முக்கிய வேலைவாய்ப்பு நிறுவனங்கள்',
        partnersCount: '120+ நிறுவனங்கள்',
        footer: '© மங்கையர்க்கரசி பொறியியல் கல்லூரி, மதுரை. வேலைவாய்ப்பு பிரிவு.',
        back: 'பின்செல்',
        notifications: 'அறிவிப்புகள்',
        clearAll: 'அனைத்தையும் அழி',
        login: 'உள்நுழை',
        verifyAccess: 'சரிபார்த்து நுழை',
        usernamePlaceholder: 'பயனர் அடையாளம் / பெயர்',
        passwordPlaceholder: 'கடவுச்சொல்'
    }
};

let currentUser = null;
let profileEditing = false;
let editingJobId = null;
let loginRequestSequence = 0;
let workspaceRequestId = 0;
let activeNotificationTab = 'ALL';
let motionInitialized = false;
let motionFallbackInitialized = false;
let lenisInstance = null;
let workspaceMotionTriggers = [];
const readNotificationIds = new Set();
const clearedNotificationIds = new Set();
const APP_STATE = window.APP_STATE || {
    jobs: [],
    applications: [],
    companies: [],
    students: [],
    users: [],
    loadedEndpoints: new Set(),
    updatedAt: {},
    inFlightRequests: new Set()
};
window.APP_STATE = APP_STATE;
const inFlightRequests = APP_STATE.inFlightRequests;
const pendingRequests = new Map();
const resourceErrors = new Set();
const responseVersions = new Map();
const resourceResponseRevisions = new Map();
const reportedResourceRevisions = new Map();
let sessionGeneration = 0;
const RESOURCE_KEYS = {
    '/jobs': 'jobs',
    '/applications': 'applications',
    '/companies': 'companies',
    '/students': 'students',
    '/users': 'users'
};
const CACHE_TTL = 30000;

// Request Handler with Silent Warning Handling
async function postToServlet(endpoint, formData) {
    try {
        const params = new URLSearchParams(formData);
        const response = await fetch(`${TOMCAT_URL}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            },
            body: params
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            return { status: "ERROR", httpStatus: response.status, kind: response.status === 403 ? "ROLE_MISMATCH" : response.status === 401 ? "INVALID_CREDENTIALS" : "HTTP", message: errData.message || `Server Status ${response.status}` };
        }
        return await response.json();
    } catch (err) {
        console.warn("Servlet Communication Warning:", err);
        const message = String(err && (err.message || err));
        if (message.includes("Failed to fetch") || message.includes("ERR_FAILED") || err instanceof TypeError) {
            return {
                status: "ERROR",
                kind: "NETWORK",
                message: "Cannot reach Tomcat on port 8085. Start Eclipse Tomcat or verify backend URL."
            };
        }
        return { status: "ERROR", kind: "HTTP", message: "Connection temporarily unavailable" };
    }
}

async function deleteFromServlet(endpoint) {
    try {
        const response = await fetch(`${TOMCAT_URL}${endpoint}`, { method: 'DELETE' });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            return { status: 'ERROR', message: result.message || `Server Status ${response.status}` };
        }
        return { ...result, status: result.status || 'SUCCESS' };
    } catch (err) {
        console.warn("Servlet Communication Warning:", err);
        return { status: 'ERROR', message: 'Connection temporarily unavailable' };
    }
}

function normalizeAccountsPayload(data) {
    const records = Array.isArray(data)
        ? data
        : (data && Array.isArray(data.value) ? data.value : []);
    return records.map(account => ({
        ...account,
        user_email: account.user_email ?? account.username ?? account.userId ?? '',
        user_name: account.user_name ?? account.name ?? account.fullName ?? '',
        role_name: String(account.role_name ?? account.role ?? (
            account.role_id === 1 ? 'STUDENT'
            : account.role_id === 2 ? 'TPO_ADMIN'
            : account.role_id === 3 ? 'RECRUITER'
            : account.role_id === 4 ? 'MANAGEMENT'
            : 'UNKNOWN'
        )).toUpperCase(),
        password: account.password ?? account.assignedPassword ?? account.user_password ?? '',
        roll_number: account.roll_number ?? account.rollNo ?? account.registration_number ?? account.registerNo ?? '—',
        department: account.department ?? account.dept ?? '—',
        batch: account.batch ?? account.year ?? account.batch_year ?? '—'
    }));
}

async function getFromServlet(endpoint, refresh = false) {
    const key = RESOURCE_KEYS[endpoint];
    if (!key) throw new Error(`Unknown frontend resource: ${endpoint}`);
    if (!refresh && APP_STATE.loadedEndpoints.has(endpoint)) {
        if (Date.now() - APP_STATE.updatedAt[endpoint] > CACHE_TTL) {
            void revalidateFromServlet(endpoint);
        }
        return APP_STATE[key];
    }
    if (pendingRequests.has(endpoint)) return pendingRequests.get(endpoint);

    const version = responseVersions.get(endpoint) || 0;
    const generation = sessionGeneration;
    const request = (async () => {
        try {
            const response = await fetch(`${TOMCAT_URL}${endpoint}`);
            if (!response.ok) throw new Error(`Server Status ${response.status}`);
            const data = await response.json();
            const result = endpoint === '/users'
                ? normalizeAccountsPayload(data)
                : (Array.isArray(data) ? data : []);
            if (!Array.isArray(result)) throw new Error(`Invalid database response from ${endpoint}.`);
            if (generation === sessionGeneration && version === (responseVersions.get(endpoint) || 0)) {
                APP_STATE[key] = result;
                APP_STATE.loadedEndpoints.add(endpoint);
                APP_STATE.updatedAt[endpoint] = Date.now();
                resourceErrors.delete(endpoint);
                resourceResponseRevisions.set(endpoint, (resourceResponseRevisions.get(endpoint) || 0) + 1);
            }
            return result;
        } catch (err) {
            console.warn(`Fetch Notice (${endpoint}):`, err);
            resourceErrors.add(endpoint);
            if (refresh) {
                showToast(`Unable to verify ${endpoint} against PostgreSQL. ${err.message || ''}`.trim());
                throw err;
            }
            showToast(`Unable to load ${endpoint} from PostgreSQL. ${err.message || ''}`.trim());
            return APP_STATE[key];
        }
    })();

    pendingRequests.set(endpoint, request);
    try {
        return await request;
    } finally {
        if (pendingRequests.get(endpoint) === request) pendingRequests.delete(endpoint);
    }
}

function revalidateFromServlet(endpoint) {
    if (pendingRequests.has(endpoint)) return pendingRequests.get(endpoint);
    return getFromServlet(endpoint, true);
}

function snapshotResources(endpoints) {
    return new Map(endpoints.map(endpoint => {
        const key = RESOURCE_KEYS[endpoint];
        return [endpoint, JSON.stringify(APP_STATE[key])];
    }));
}

function getChangedResources(endpoints, snapshot) {
    return endpoints.filter(endpoint => {
        const key = RESOURCE_KEYS[endpoint];
        return JSON.stringify(APP_STATE[key]) !== snapshot.get(endpoint);
    });
}

async function revalidateResources(endpoints) {
    const snapshot = snapshotResources(endpoints);
    const revisionsBefore = new Map(endpoints.map(endpoint =>
        [endpoint, resourceResponseRevisions.get(endpoint) || 0]
    ));
    await Promise.all(endpoints.map(revalidateFromServlet));
    return getChangedResources(endpoints, snapshot).filter(endpoint => {
        const revision = resourceResponseRevisions.get(endpoint) || 0;
        if (revision <= revisionsBefore.get(endpoint)) return false;
        const reportedRevision = reportedResourceRevisions.get(endpoint) || 0;
        if (revision <= reportedRevision) return false;
        reportedResourceRevisions.set(endpoint, revision);
        return true;
    });
}

async function readVerifiedResource(endpoint, predicate, failureMessage) {
    const records = await getFromServlet(endpoint, true);
    if (!predicate(records)) throw new Error(failureMessage);
    return records;
}

function invalidateResource(endpoint) {
    pendingRequests.delete(endpoint);
    APP_STATE.loadedEndpoints.delete(endpoint);
    resourceErrors.delete(endpoint);
    responseVersions.set(endpoint, (responseVersions.get(endpoint) || 0) + 1);
}

function beginAction(button, label, actionId) {
    const requestId = actionId || (button && button.dataset.actionId) || 'default-action';
    if (inFlightRequests.has(requestId)) return false;
    inFlightRequests.add(requestId);
    if (button) {
        button.dataset.originalText = button.innerText;
        button.dataset.actionId = requestId;
        button.disabled = true;
        button.innerText = label;
    }
    return true;
}

function endAction(button, actionId) {
    const requestId = actionId || (button && button.dataset.actionId) || 'default-action';
    inFlightRequests.delete(requestId);
    if (button) {
        button.disabled = false;
        if (button.dataset.originalText !== undefined) {
            button.innerText = button.dataset.originalText;
            delete button.dataset.originalText;
        }
        delete button.dataset.actionId;
    }
}

function showToast(message, type = 'error') {
    let notice = document.getElementById('appNotice');
    if (!notice) {
        notice = document.createElement('div');
        notice.id = 'appNotice';
        notice.setAttribute('role', 'status');
        notice.setAttribute('aria-live', 'polite');
        const nav = document.querySelector('#portalWorkspace .top-nav');
        if (nav) {
            nav.insertAdjacentElement('afterend', notice);
        } else {
            document.body.appendChild(notice);
        }
    }
    notice.className = `app-notice app-notice-${type}`;
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(notice.hideTimer);
    notice.hideTimer = setTimeout(() => { notice.hidden = true; }, 8000);
}
window.showToast = showToast;

function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function statusBadge(status, label) {
    const badgeClass = status === 'SELECTED' || status === 'PLACED' || status === 'SHORTLISTED' || status === 'APPLIED'
        ? 'status-highlight'
        : status === 'REJECTED' ? 'status-neutral' : 'status-pending';
    return `<span class="status-badge ${badgeClass}">${label || status}</span>`;
}

const SVG_ICONS = {
    bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`,
    close: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m18 6-12 12M6 6l12 12"></path></svg>`,
    back: `<svg class="back-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"></path></svg>`,
    credentials: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M19 8v6m-3-3h6"></path></svg>`,
    student: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 10-5 10 5-10 5L2 9z"></path><path d="M6 11v5c3.5 3 8.5 3 12 0v-5"></path><path d="M22 9v6"></path></svg>`,
    recruiter: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="14" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"></path></svg>`,
    officers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-3h4v3"></path></svg>`,
    profile: `<svg class="header-profile-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M5 21a7 7 0 0 1 14 0"></path></svg>`,
    edit: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>`
};

const marqueeContent = document.querySelector('.marquee-content');
if (marqueeContent && marqueeContent.parentElement) {
    const marqueeTrack = marqueeContent.parentElement;
    marqueeTrack.querySelectorAll('.marquee-content').forEach((group, index) => {
        if (index > 0) group.remove();
    });
    const duplicate = marqueeContent.cloneNode(true);
    duplicate.setAttribute('aria-hidden', 'true');
    marqueeTrack.appendChild(duplicate);
}

document.body.classList.add('landing-view');

document.addEventListener('click', event => {
    if (!event.target.closest('.notif-wrapper')) closeNotificationPopover();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        closeNotificationPopover();
        closeMobileNav();
    }
});
document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !(event.target instanceof Element)) return;
    const card = event.target.closest('.role-card, .management-kpi-item');
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    card.style.setProperty('--pointer-x', `${x}px`);
    card.style.setProperty('--pointer-y', `${y}px`);
    if (card.matches('.role-card')) {
        const tiltX = ((y / bounds.height) - 0.5) * -3;
        const tiltY = ((x / bounds.width) - 0.5) * 3;
        card.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
        card.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
    }
});
document.addEventListener('pointerout', event => {
    if (!(event.target instanceof Element)) return;
    const card = event.target.closest('.role-card, .management-kpi-item');
    if (!card || (event.relatedTarget instanceof Node && card.contains(event.relatedTarget))) return;
    card.style.setProperty('--tilt-x', '0deg');
    card.style.setProperty('--tilt-y', '0deg');
});
document.addEventListener('pointerover', event => {
    if (!(event.target instanceof Element) || !window.gsap || prefersReducedMotion()) return;
    const button = event.target.closest('.btn-portal, .module-open');
    if (!button || (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) return;
    window.gsap.to(button, { scale: 1.035, duration: 0.22, ease: 'power2.out', overwrite: true });
});
document.addEventListener('pointerout', event => {
    if (!(event.target instanceof Element) || !window.gsap || prefersReducedMotion()) return;
    const button = event.target.closest('.btn-portal, .module-open');
    if (!button || (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) return;
    window.gsap.to(button, { scale: 1, duration: 0.2, ease: 'power2.out', overwrite: true });
});

function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function prepareKineticText(container, selector) {
    container.querySelectorAll(selector).forEach(element => {
        const text = element.textContent.trim();
        if (!text || element.dataset.kineticText === text) return;
        element.setAttribute('aria-label', text);
        element.dataset.kineticText = text;
        const accentWords = new Set((element.dataset.kineticAccent || '').split(',').map(word => word.trim()).filter(Boolean));
        element.innerHTML = text.split(/\s+/).map(word =>
            `<span class="kinetic-word${accentWords.has(word) ? ' kinetic-accent' : ''}" aria-hidden="true">${Array.from(word).map(character =>
                `<span class="kinetic-char">${escapeHtml(character)}</span>`
            ).join('')}</span>`
        ).join(' ');
    });
}

function animateWorkspaceContent(container) {
    if (!container) return;
    if (container.dataset.animated === 'true') {
        workspaceMotionTriggers.forEach(trigger => trigger.kill());
        workspaceMotionTriggers = [];
        return;
    }
    container.dataset.animated = 'true';
    const gsap = window.gsap;
    const reduceMotion = prefersReducedMotion();
    const targets = container.querySelectorAll('.dashboard-title, .management-kpi-strip, .role-card, .form-card, .table-card, .management-activity-strip, .data-table tbody tr');

    workspaceMotionTriggers.forEach(trigger => trigger.kill());
    workspaceMotionTriggers = [];

    if (!gsap || reduceMotion) {
        targets.forEach(element => element.classList.add('motion-enter'));
        return;
    }

    const headingSelector = '.dashboard-title, .table-card h3, .form-card h3, .management-dashboard h3';
    prepareKineticText(container, headingSelector);
    const headingCharacters = container.querySelectorAll('.dashboard-title .kinetic-char, .table-card h3 .kinetic-char, .form-card h3 .kinetic-char, .management-dashboard h3 .kinetic-char');
    if (headingCharacters.length) {
        gsap.fromTo(headingCharacters, { yPercent: 110, autoAlpha: 0 }, {
            yPercent: 0,
            autoAlpha: 1,
            duration: 0.42,
            stagger: 0.012,
            ease: 'expo.out',
            clearProps: 'transform,opacity,visibility',
            overwrite: true
        });
    }

    const panels = container.querySelectorAll('.management-kpi-strip, .role-card, .form-card, .table-card, .management-activity-strip');
    if (panels.length) {
        gsap.fromTo(panels, { autoAlpha: 0, y: 14 }, {
            autoAlpha: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.03,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            overwrite: true
        });
    }

    const rows = Array.from(container.querySelectorAll('.data-table tbody tr'));
    if (!rows.length) return;

    const ScrollTrigger = window.ScrollTrigger;
    if (ScrollTrigger && typeof ScrollTrigger.batch === 'function') {
        gsap.set(rows, { autoAlpha: 0, y: 14 });
        workspaceMotionTriggers = ScrollTrigger.batch(rows, {
            start: 'top 96%',
            once: true,
            onEnter: batch => gsap.to(batch, {
                autoAlpha: 1,
                y: 0,
                duration: 0.28,
                stagger: 0.03,
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
                overwrite: true
            })
        });
        requestAnimationFrame(() => ScrollTrigger.refresh());
    } else {
        gsap.fromTo(rows, { autoAlpha: 0, y: 14 }, {
            autoAlpha: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.03,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            overwrite: true
        });
    }
}

function animateStatCounters(container) {
    if (!container) return;
    const gsap = window.gsap;
    const reduceMotion = prefersReducedMotion();
    container.querySelectorAll('[data-count-value]').forEach(element => {
        if (element.dataset.counterAnimated === 'true') return;
        const target = Number(element.dataset.countValue);
        if (!Number.isFinite(target)) return;
        element.dataset.counterAnimated = 'true';
        if (reduceMotion || !gsap || target === 0) {
            element.textContent = String(target);
            return;
        }

        gsap.killTweensOf(element);
        gsap.fromTo(element, { innerText: 0 }, {
            innerText: target,
            duration: 0.68,
            snap: { innerText: 1 },
            ease: 'power3.out',
            onUpdate: () => { element.textContent = element.innerText; }
        });
    });
}

function animateSpringIn(element) {
    const gsap = window.gsap;
    if (!element || !gsap || prefersReducedMotion()) return;
    gsap.fromTo(element, { autoAlpha: 0, scale: 0.95, y: -8 }, {
        autoAlpha: 1,
        scale: 1,
        y: 0,
        duration: 0.22,
        ease: 'back.out(1.4)',
        clearProps: 'transform,opacity,visibility',
        overwrite: true
    });
}

function animateProfileEditMode(form) {
    const gsap = window.gsap;
    if (!form || !gsap || prefersReducedMotion()) return;
    gsap.fromTo(form.querySelectorAll('.input-field-custom'), { autoAlpha: 0.78, y: 7 }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.28,
        stagger: 0.035,
        ease: 'power3.out',
        clearProps: 'transform,opacity,visibility',
        overwrite: true
    });
}

function animateHeroEntrance() {
    const header = document.querySelector('#mainDashboard .main-header');
    const gsap = window.gsap;
    if (!header) return;
    if (!gsap) {
        [header, ...document.querySelectorAll('#mainDashboard .role-card, #mainDashboard .marquee-strip')]
            .forEach(element => element.classList.add('motion-enter'));
        return;
    }
    if (prefersReducedMotion()) return;

    prepareKineticText(header, '.hero-title, h2');
    const titleCharacters = header.querySelectorAll('.hero-title .kinetic-char');
    const subtitleCharacters = header.querySelectorAll('h2 .kinetic-char');
    const cards = document.querySelectorAll('#mainDashboard .role-card');
    const buttons = document.querySelectorAll('#mainDashboard .role-card .btn-portal');
    const timeline = gsap.timeline({ defaults: { ease: 'expo.out' } });

    timeline.fromTo(header, { autoAlpha: 0, y: 24, clipPath: 'inset(0 0 100% 0)' }, {
        autoAlpha: 1,
        y: 0,
        clipPath: 'inset(0 0 0 0)',
        duration: 0.7,
        clearProps: 'transform,opacity,visibility,clipPath'
    });
    if (titleCharacters.length) {
        timeline.fromTo(titleCharacters, { yPercent: 110, autoAlpha: 0 }, {
            yPercent: 0,
            autoAlpha: 1,
            duration: 0.62,
            stagger: 0.035,
            clearProps: 'transform,opacity,visibility'
        }, '-=0.28');
    }
    if (subtitleCharacters.length) {
        timeline.fromTo(subtitleCharacters, { yPercent: 110, autoAlpha: 0 }, {
            yPercent: 0,
            autoAlpha: 1,
            duration: 0.4,
            stagger: 0.012,
            clearProps: 'transform,opacity,visibility'
        }, '-=0.34');
    }
    timeline.fromTo(header.querySelector('p'), { autoAlpha: 0, y: 10 }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.35,
        clearProps: 'transform,opacity,visibility'
    }, '-=0.2');
    if (cards.length) {
        timeline.fromTo(cards, { autoAlpha: 0, y: 28, scale: 0.97 }, {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.55,
            stagger: 0.08,
            clearProps: 'transform,opacity,visibility'
        }, '-=0.12');
    }
    if (buttons.length) {
        timeline.fromTo(buttons, { autoAlpha: 0, scale: 0.95 }, {
            autoAlpha: 1,
            scale: 1,
            duration: 0.32,
            stagger: 0.06,
            clearProps: 'transform,opacity,visibility'
        }, '-=0.18');
    }

    const glow = header.querySelector('.hero-glow');
    const geometry = header.querySelector('.hero-geometry');
    if (glow) gsap.to(glow, { x: 16, y: 8, opacity: 0.9, duration: 8, repeat: -1, yoyo: true, ease: 'sine.inOut' });
    if (geometry) gsap.to(geometry, { x: 10, y: -5, rotation: 2, duration: 15, repeat: -1, yoyo: true, ease: 'sine.inOut', transformOrigin: '50% 50%' });
}

function applyMotionFallback() {
    if (motionFallbackInitialized) return;
    motionFallbackInitialized = true;
    document.querySelectorAll('#mainDashboard .main-header, #mainDashboard .role-card, #mainDashboard .marquee-strip')
        .forEach((element, index) => {
            element.style.setProperty('--motion-index', String(Math.min(index, 8)));
            element.classList.add('motion-enter');
        });
}

function initializeMotionSystem() {
    if (motionInitialized) return;
    if (window.matchMedia('(max-width: 768px)').matches) {
        motionInitialized = true;
        return;
    }
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    const reduceMotion = prefersReducedMotion();

    if (reduceMotion) {
        motionInitialized = true;
        return;
    }
    if (!gsap || !ScrollTrigger || !window.Lenis) {
        applyMotionFallback();
        return;
    }

    motionInitialized = true;
    gsap.registerPlugin(ScrollTrigger);

    document.documentElement.classList.add('gsap-ready');

    const marqueeTrack = document.querySelector('.marquee-track');
    const marquee = document.querySelector('.marquee-strip');
    void marqueeTrack;
    void marquee;

    lenisInstance = new window.Lenis({
        autoRaf: false,
        smoothWheel: true,
        duration: 1.05,
        easing: value => Math.min(1, 1.001 - Math.pow(2, -10 * value))
    });
    lenisInstance.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenisInstance.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    animateHeroEntrance();
    const workspace = document.getElementById('portalWorkspace');
    const workspaceContent = document.getElementById('workspaceContent');
    if (workspace && workspace.style.display !== 'none' && workspaceContent && workspaceContent.children.length) {
        animateWorkspaceContent(workspaceContent);
        animateStatCounters(workspaceContent);
    }
    if (ScrollTrigger) requestAnimationFrame(() => ScrollTrigger.refresh());
}

window.openLoginModal = function(role) {
    document.getElementById('selectedRole').value = role;
    translateModalTitle();
    document.getElementById('loginError').style.display = 'none';
    document.getElementById('loginRetryButton').style.display = 'none';
    document.getElementById('loginErrorMessage').innerText = '';
    document.getElementById('loginModal').style.display = 'flex';
    syncMobileRoleNav(role);
    animateSpringIn(document.querySelector('#loginModal .modal-box'));
};

function setWorkspaceBackVisibility(isDeepView) {
    const button = document.getElementById('workspaceBackButton');
    if (!button) return;
    button.hidden = window.matchMedia('(max-width: 768px)').matches ? !isDeepView : false;
}

function pushPlacementView(view, role, module) {
    history.pushState({ placementxView: view, role, module }, '', location.href);
}

function showLandingFromHistory() {
    const workspace = document.getElementById('portalWorkspace');
    const dashboard = document.getElementById('mainDashboard');
    if (!workspace || !dashboard) return;
    workspace.style.display = 'none';
    dashboard.style.display = '';
    document.body.classList.add('landing-view');
    setWorkspaceBackVisibility(false);
}

function restoreWorkspaceFromHistory(role) {
    const workspace = document.getElementById('portalWorkspace');
    const dashboard = document.getElementById('mainDashboard');
    if (!workspace || !dashboard || !currentUser) return;
    dashboard.style.display = 'none';
    workspace.style.display = 'block';
    document.body.classList.remove('landing-view');
    setWorkspaceBackVisibility(false);
    renderRoleWorkspace(role || currentUser.role);
}

if (!history.state?.placementxView) {
    history.replaceState({ placementxView: 'landing' }, '', location.href);
}

window.addEventListener('popstate', event => {
    const state = event.state || {};
    if (state.placementxView === 'management-module' && currentUser?.role === 'MANAGEMENT') {
        setWorkspaceBackVisibility(true);
        window.loadMgmtSubModule(state.module, null, true);
        return;
    }
    if (state.placementxView === 'workspace' && currentUser) {
        restoreWorkspaceFromHistory(state.role);
        return;
    }
    showLandingFromHistory();
});

function syncMobileRoleNav(role) {
    const nav = document.getElementById('mobileRoleNav');
    if (!nav) return;
    nav.querySelectorAll('[data-role]').forEach(button => {
        const isActive = button.dataset.role === role;
        button.classList.toggle('is-active', isActive);
        if (isActive) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    });
}

let previousMobileNavFocus = null;

window.openMobileNav = function() {
    const drawer = document.getElementById('mobileNavDrawer');
    const backdrop = document.getElementById('mobileNavBackdrop');
    const toggle = document.getElementById('mobileNavToggle');
    if (!drawer || !backdrop || !toggle) return;
    previousMobileNavFocus = document.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    drawer.inert = false;
    backdrop.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('mobile-nav-open');
    requestAnimationFrame(() => {
        const target = drawer.querySelector('.is-active') || document.getElementById('mobileNavClose');
        target?.focus();
    });
};

window.closeMobileNav = function() {
    const drawer = document.getElementById('mobileNavDrawer');
    const backdrop = document.getElementById('mobileNavBackdrop');
    const toggle = document.getElementById('mobileNavToggle');
    if (!drawer || !backdrop || !toggle) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.inert = true;
    backdrop.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('mobile-nav-open');
    if (previousMobileNavFocus instanceof HTMLElement && previousMobileNavFocus.isConnected) {
        previousMobileNavFocus.focus();
    }
    previousMobileNavFocus = null;
};

window.toggleMobileNav = function() {
    const drawer = document.getElementById('mobileNavDrawer');
    if (drawer?.classList.contains('is-open')) closeMobileNav();
    else openMobileNav();
};

window.switchMobileRole = function(role) {
    closeMobileNav();
    if (currentUser && currentUser.role === role) {
        const workspace = document.getElementById('portalWorkspace');
        if (workspace && workspace.style.display !== 'none') {
            renderRoleWorkspace(role);
            syncMobileRoleNav(role);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }
    }
    openLoginModal(role);
};

window.closeLoginModal = function() {
    loginRequestSequence++;
    document.getElementById('loginModal').style.display = 'none';
    document.getElementById('authForm').reset();
    const submitBtn = document.querySelector('#authForm button[type="submit"]');
    endAction(submitBtn, 'login');
    document.getElementById('loginError').style.display = 'none';
    document.getElementById('loginRetryButton').style.display = 'none';
};

window.toggleProfileEdit = async function() {
    const form = document.getElementById('studentProfileForm');
    const button = form && form.closest('.profile-form-container').querySelector('button');
    if (!form || !button) return;

    if (!profileEditing) {
        profileEditing = true;
        ['prof_name', 'prof_dept', 'prof_cgpa'].forEach(id => {
            document.getElementById(id).disabled = false;
        });
        button.innerHTML = `${SVG_ICONS.check} Update`;
        animateProfileEditMode(form);
        return;
    }

    if (!form.reportValidity()) return;
    const updatedProfile = {
        name: document.getElementById('prof_name').value.trim(),
        dept: document.getElementById('prof_dept').value.trim(),
        cgpa: document.getElementById('prof_cgpa').value.trim()
    };
    const previousUser = currentUser;
    const actionId = `student-profile:${currentUser.username || currentUser.id}`;
    if (!beginAction(button, 'Saving...', actionId)) return;
    currentUser = { ...currentUser, ...updatedProfile };
    APP_STATE.currentUser = { ...currentUser };
    invalidateResource('/users');
    try {
        const result = await postToServlet('/profile', {
            username: currentUser.username || currentUser.id,
            ...updatedProfile
        });
        if (!result || result.status !== 'SUCCESS') {
            currentUser = previousUser;
            APP_STATE.currentUser = { ...previousUser };
            showToast(result && result.message ? result.message : 'Unable to save the profile in PostgreSQL.');
            return;
        }
        try {
            const users = await readVerifiedResource('/users', records => records.some(user =>
                String(user.user_email || user.username).toLowerCase() === String(currentUser.username || currentUser.id).toLowerCase()
                    && String(user.user_name || user.name || '') === updatedProfile.name
                    && String(user.dept || user.department || '') === updatedProfile.dept
                    && Number(user.cgpa) === Number(updatedProfile.cgpa)
            ), 'The saved profile fields were not returned by the PostgreSQL users table.');
            APP_STATE.users = users;
            const savedProfile = users.find(user =>
                String(user.user_email || user.username).toLowerCase() === String(currentUser.username || currentUser.id).toLowerCase()
            );
            if (!savedProfile) throw new Error('The saved student profile was not returned by PostgreSQL.');
            currentUser = {
                ...currentUser,
                name: savedProfile.user_name || savedProfile.name,
                dept: savedProfile.dept || savedProfile.department,
                cgpa: String(savedProfile.cgpa)
            };
            APP_STATE.currentUser = { ...currentUser };
        } catch (error) {
            currentUser = previousUser;
            APP_STATE.currentUser = { ...previousUser };
            document.getElementById('prof_name').value = previousUser.name || '';
            document.getElementById('prof_dept').value = previousUser.dept || '';
            document.getElementById('prof_cgpa').value = previousUser.cgpa || '';
            showToast(`Profile write succeeded, but PostgreSQL verification failed: ${error.message}`);
            return;
        }
    } finally {
        endAction(button, actionId);
    }
    profileEditing = false;
    ['prof_name', 'prof_dept', 'prof_cgpa'].forEach(id => {
        document.getElementById(id).disabled = true;
    });
    document.querySelector('#workspaceContent .dashboard-title').innerText = `Student Personal Workspace - ${currentUser.name}`;
    button.innerHTML = `${SVG_ICONS.edit} Edit`;
    animateProfileEditMode(form);
    updateHeaderUserBadge();
};

window.handleOverlayClick = function(e) {
    if (e.target.id === 'loginModal') closeLoginModal();
};

window.openSupportModal = function() {
    document.getElementById('supportModal').style.display = 'flex';
};

window.closeSupportModal = function() {
    document.getElementById('supportModal').style.display = 'none';
};

window.handleSupportOverlayClick = function(e) {
    if (e.target.id === 'supportModal') closeSupportModal();
};

window.handleAuthSubmit = async function(e) {
    e.preventDefault();
    const submitBtn = e.target.querySelector('button[type="submit"]');
    if (!beginAction(submitBtn, 'Signing in...', 'login')) return;

    const requestSequence = ++loginRequestSequence;
    const role = document.getElementById('selectedRole').value;
    const uid = document.getElementById('authUsername').value.trim();
    const pass = document.getElementById('authPassword').value;
    const result = await PlacementAPI.login({ username: uid, password: pass, role: role });
    endAction(submitBtn, 'login');

    if (requestSequence !== loginRequestSequence) return;

    if (result && result.status === "SUCCESS") {
        currentUser = {
            id: result.username || uid,
            username: result.username || uid,
            name: result.user_name || uid,
            dept: result.dept || '',
            cgpa: result.cgpa || '',
            role: result.role || role
        };
        APP_STATE.currentUser = { ...currentUser };
        closeLoginModal();

        document.getElementById('mainDashboard').style.display = 'none';
        document.getElementById('portalWorkspace').style.display = 'block';
        document.body.classList.remove('landing-view');
        syncMobileRoleNav(currentUser.role);
        setWorkspaceBackVisibility(false);
        updateHeaderUserBadge();
        renderRoleWorkspace(role);
        pushPlacementView('workspace', role);
    } else {
        const errorDiv = document.getElementById('loginError');
        const errorMessage = document.getElementById('loginErrorMessage');
        const retryButton = document.getElementById('loginRetryButton');
        errorMessage.innerText = result && result.message ? result.message : "Invalid Credentials!";
        retryButton.style.display = result && result.kind === 'NETWORK' ? 'inline-block' : 'none';
        errorDiv.style.display = 'block';
    }
};

window.retryLogin = function() {
    const form = document.getElementById('authForm');
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
};

// DYNAMIC HEADER NOTIFICATION BADGE
function updateHeaderUserBadge() {
    const badgeContainer = document.getElementById('userBadge');
    const identityContainer = document.getElementById('userIdentity');
    if (!badgeContainer || !identityContainer || !currentUser) return;

    const popoverIsOpen = Boolean(badgeContainer.querySelector('.notif-popover:not([hidden])'));
    const notifications = buildNotifications().filter(notification => !clearedNotificationIds.has(notification.id));
    const unreadCount = notifications.filter(notification => !readNotificationIds.has(notification.id)).length;
    const role = String(currentUser.role || '').toUpperCase();
    const roleLabel = role === 'TPO_ADMIN' ? 'TPO' : role.replace(/_/g, ' ');
    badgeContainer.innerHTML = `
        <div class="notif-wrapper">
            <button type="button" class="notif-trigger" aria-label="${TRANSLATIONS[document.documentElement.lang === 'ta' ? 'ta' : 'en'].notifications}, ${unreadCount} unread" aria-expanded="${popoverIsOpen}" aria-controls="notificationPopover" onclick="toggleNotificationPopover(event)">
                ${SVG_ICONS.bell}
                <span class="notif-badge">${unreadCount > 99 ? '99+' : unreadCount}</span>
            </button>
            <section class="notif-popover" id="notificationPopover" role="dialog" aria-label="${TRANSLATIONS[document.documentElement.lang === 'ta' ? 'ta' : 'en'].notifications}"${popoverIsOpen ? '' : ' hidden'}>
                ${notificationPanelMarkup(notifications)}
            </section>
        </div>`;
    identityContainer.innerHTML = `${SVG_ICONS.profile}<span class="header-role">${escapeHtml(roleLabel)} :</span><span class="header-name">${escapeHtml(currentUser.name)}</span>`;
    if (popoverIsOpen) animateSpringIn(badgeContainer.querySelector('.notif-popover'));
}

function relativeNotificationTime(value) {
    if (!value) return 'Recently';
    const timestamp = new Date(value).getTime();
    if (Number.isNaN(timestamp)) return escapeHtml(value);

    const elapsed = Math.max(0, Date.now() - timestamp);
    if (elapsed < 60000) return 'Just now';
    if (elapsed < 3600000) return `${Math.floor(elapsed / 60000)}m ago`;
    if (elapsed < 86400000) return `${Math.floor(elapsed / 3600000)}h ago`;
    const days = Math.floor(elapsed / 86400000);
    return days === 1 ? 'Yesterday' : `${days}d ago`;
}

function notificationDateTime(value) {
    if (!value) return 'Time unavailable';
    const timestamp = new Date(value);
    if (Number.isNaN(timestamp.getTime())) return 'Time unavailable';
    return timestamp.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    });
}

function notificationIconMarkup(notification) {
    const id = String(notification.id || '');
    if (id.startsWith('drive:') || id.startsWith('system-drive:')) return SVG_ICONS.recruiter;
    if (id.startsWith('recruiter-application:')) return SVG_ICONS.student;
    if (id.startsWith('alert:')) return SVG_ICONS.credentials;
    return SVG_ICONS.check;
}

function buildNotifications() {
    const role = String(currentUser.role || '').toUpperCase();
    const jobs = APP_STATE.jobs || [];
    const applications = APP_STATE.applications || [];
    const currentUid = String(currentUser.username || currentUser.id || '').toLowerCase();
    const alertSource = Array.isArray(APP_STATE.alerts)
        ? APP_STATE.alerts
        : (Array.isArray(APP_STATE.notifications) ? APP_STATE.notifications : []);
    const alerts = alertSource.filter(alert => {
        if (!alert) return false;
        const senderRole = String(alert.sender_role || alert.senderRole || alert.role || 'MANAGEMENT').toUpperCase();
        return ['MANAGEMENT', 'TPO_ADMIN', 'TPO', 'TPO ADMIN'].includes(senderRole);
    });

    const mapAlert = (alert, index) => {
        const senderRole = alert.sender_role || alert.senderRole || alert.role || 'Management';
        const sender = alert.sender_name || alert.senderName || alert.sender || senderRole;
        return {
            id: `alert:${alert.id || alert.created_at || alert.timestamp || index}`,
            avatar: String(sender).slice(0, 1).toUpperCase(),
            headline: alert.title || alert.headline || 'Placement alert',
            subtitle: alert.message || alert.body || `${sender} · ${senderRole}`,
            timestamp: alert.created_at || alert.timestamp
        };
    };

    if (role === 'STUDENT') {
        const myApplications = applications.filter(application =>
            String(application.student_id || application.studentId || '').toLowerCase() === currentUid
        );
        const driveNotifications = jobs.map((job, index) => {
            const poster = job.recruiter_name || job.recruiterName || job.company || job.recruiter_id || job.recruiterId || 'Recruiter';
            const title = job.title || 'Job drive';
            const packageText = job.salary ? ` (${job.salary})` : '';
            return {
                id: `drive:${job.id || job.job_id || index}`,
                avatar: String(poster).slice(0, 1).toUpperCase(),
                headline: `New Opening: ${title}${packageText}`,
                subtitle: `Posted by ${poster}`,
                timestamp: job.posted_date || job.created_at
            };
        });
        const statusNotifications = myApplications.map((application, index) => {
            const status = String(application.status || 'PENDING').toUpperCase();
            const company = application.company || application.recruiter_id || application.recruiterId || 'Company';
            return {
                id: `student-status:${application.id || application.app_id || index}:${status}`,
                avatar: 'T',
                headline: `Application Status: ${status}`,
                subtitle: `${company} · ${application.role || 'Applied role'}`,
                timestamp: application.status_updated_at || application.updated_at || application.updatedAt
                    || (String(application.status || 'PENDING').toUpperCase() === 'PENDING' ? application.applied_date || application.applied_at : '')
            };
        });
        return [...driveNotifications, ...statusNotifications];
    }

    if (role === 'RECRUITER') {
        const myApplications = applications.filter(application =>
            String(application.recruiter_id || application.recruiterId || '').toLowerCase() === currentUid
        );
        const applicantNotifications = myApplications.map((application, index) => {
            const studentName = String(application.student_name || application.studentName || 'Student');
            const rollId = application.roll_number || application.rollNumber || application.student_id || application.studentId || '—';
            const department = application.dept || '—';
            const cgpa = application.cgpa || '—';
            return {
                id: `recruiter-application:${application.id || application.app_id || index}`,
                avatar: studentName.slice(0, 1).toUpperCase(),
                headline: `New Applicant: ${studentName}`,
                subtitle: `${rollId} · ${department} · CGPA ${cgpa} · ${application.role || 'Job drive'}`,
                timestamp: application.applied_date || application.created_at || application.applied_at
            };
        });
        return [...applicantNotifications, ...alerts.map(mapAlert)];
    }

    const driveNotifications = jobs.map((job, index) => {
        const poster = job.recruiter_name || job.recruiterName || job.company || job.recruiter_id || job.recruiterId || 'Recruiter';
        return {
            id: `system-drive:${job.id || job.job_id || index}`,
            avatar: String(poster).slice(0, 1).toUpperCase(),
            headline: `New Drive: ${job.title || 'Job opening'}`,
            subtitle: `${poster} · ${job.salary || 'Package not listed'}`,
            timestamp: job.posted_date || job.created_at
        };
    });
    const activityNotifications = applications.map((application, index) => ({
        id: `system-activity:${application.id || application.app_id || index}:${application.status || 'PENDING'}`,
        avatar: 'P',
        headline: `Application ${String(application.status || 'PENDING').toLowerCase()}`,
        subtitle: `${application.student_name || application.studentName || 'Student'} · ${application.company || application.recruiter_id || application.recruiterId || 'Company'} · ${application.role || 'Job drive'}`,
        timestamp: application.status_updated_at || application.updated_at || application.updatedAt
            || (String(application.status || 'PENDING').toUpperCase() === 'PENDING' ? application.applied_date || application.created_at : '')
    }));
    return [...driveNotifications, ...activityNotifications, ...alerts.map(mapAlert)];
}

function notificationPanelMarkup(notifications) {
    const unreadNotifications = notifications.filter(notification => !readNotificationIds.has(notification.id));
    const visibleNotifications = activeNotificationTab === 'UNREAD' ? unreadNotifications : notifications;
    const items = visibleNotifications.map(notification => {
        const unread = !readNotificationIds.has(notification.id);
        const timestamp = notification.timestamp ? escapeHtml(notification.timestamp) : '';
        return `
            <button type="button" class="notif-item${unread ? ' is-unread' : ''}" onclick="markNotificationRead('${escapeHtml(notification.id)}')">
                <span class="notif-avatar" aria-hidden="true">${escapeHtml(notification.avatar || 'P')}</span>
                <span class="notif-mobile-type-icon" aria-hidden="true">${notificationIconMarkup(notification)}</span>
                <span class="notif-item-content">
                    <strong class="notif-item-heading">${escapeHtml(notification.headline)}</strong>
                    <span class="notif-item-subtitle">${escapeHtml(notification.subtitle || '')}</span>
                    <time class="notif-mobile-datetime"${timestamp ? ` datetime="${timestamp}"` : ''}>${escapeHtml(notificationDateTime(notification.timestamp))}</time>
                </span>
                <span class="notif-item-meta">
                    <time class="notif-item-time">${relativeNotificationTime(notification.timestamp)}</time>
                    ${unread ? '<span class="notif-unread-dot" aria-label="Unread"></span>' : '<span class="notif-read-space" aria-hidden="true"></span>'}
                </span>
            </button>`;
    }).join('');

    return `
        <div class="notif-panel-card">
        <header class="notif-popover-header">
            <div class="notif-header-top">
                <h2>${escapeHtml(TRANSLATIONS[document.documentElement.lang === 'ta' ? 'ta' : 'en'].notifications)}</h2>
                <button type="button" class="notif-close" aria-label="Close notifications" onclick="closeNotificationPopover()">${SVG_ICONS.close}</button>
            </div>
            <div class="notif-tabs" role="tablist" aria-label="Notification filter">
                <button type="button" role="tab" aria-selected="${activeNotificationTab === 'ALL'}" class="notif-tab${activeNotificationTab === 'ALL' ? ' is-active' : ''}" onclick="selectNotificationTab('ALL')">All <span>${notifications.length}</span></button>
                <button type="button" role="tab" aria-selected="${activeNotificationTab === 'UNREAD'}" class="notif-tab${activeNotificationTab === 'UNREAD' ? ' is-active' : ''}" onclick="selectNotificationTab('UNREAD')">Unread <span>${unreadNotifications.length}</span></button>
            </div>
        </header>
        <div class="notif-list" data-lenis-prevent>${items || `
            <div class="notif-empty">
                <span class="notif-mobile-empty-icon" aria-hidden="true">${SVG_ICONS.bell}</span>
                <span class="notif-empty-desktop">${activeNotificationTab === 'UNREAD' ? 'You are all caught up.' : 'No notifications yet.'}</span>
                <strong>${activeNotificationTab === 'UNREAD' ? 'You are all caught up.' : 'No notifications yet.'}</strong>
                <span>${activeNotificationTab === 'UNREAD' ? 'There are no unread notifications.' : 'New placement updates will appear here.'}</span>
            </div>`}</div>
        <footer class="notif-popover-footer">
            <button type="button" class="notif-clear" onclick="clearAllNotifications()"${notifications.length ? '' : ' disabled'}>${escapeHtml(TRANSLATIONS[document.documentElement.lang === 'ta' ? 'ta' : 'en'].clearAll)}</button>
        </footer>
        </div>`;
}

window.closeNotificationPopover = function() {
    const popover = document.getElementById('notificationPopover');
    const trigger = document.querySelector('.notif-trigger');
    if (popover) popover.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
};

window.selectNotificationTab = function(tab) {
    activeNotificationTab = tab === 'UNREAD' ? 'UNREAD' : 'ALL';
    updateHeaderUserBadge();
};

window.markNotificationRead = function(notificationId) {
    readNotificationIds.add(notificationId);
    updateHeaderUserBadge();
};

window.clearAllNotifications = function() {
    buildNotifications().forEach(notification => clearedNotificationIds.add(notification.id));
    updateHeaderUserBadge();
};

window.toggleNotificationPopover = function(event) {
    event.stopPropagation();
    const wrapper = event.currentTarget.closest('.notif-wrapper');
    const popover = wrapper && wrapper.querySelector('.notif-popover');
    const trigger = event.currentTarget;
    if (!popover) return;

    popover.hidden = !popover.hidden;
    trigger.setAttribute('aria-expanded', String(!popover.hidden));
    if (!popover.hidden) {
        animateSpringIn(popover);
        const requestId = workspaceRequestId;
        const endpoints = ['/jobs', '/applications'];
        void revalidateResources(endpoints).then(changedEndpoints => {
            if (!changedEndpoints.length || requestId !== workspaceRequestId || !currentUser) return;
            const container = document.getElementById('workspaceContent');
            if (currentUser.role === 'MANAGEMENT' && container.dataset.managementModule) {
                const moduleResources = {
                    CREDENTIALS: ['/users'],
                    STUDENTS: ['/users', '/applications'],
                    RECRUITERS: ['/users', '/applications', '/jobs'],
                    OFFICERS: ['/users']
                };
                const relevantResources = moduleResources[container.dataset.managementModule] || [];
                if (changedEndpoints.some(endpoint => relevantResources.includes(endpoint))) {
                    window.loadMgmtSubModule(container.dataset.managementModule, null, true);
                }
            } else {
                renderRoleView(currentUser.role, container, requestId);
            }
            updateHeaderUserBadge();
        });
    }
};

window.openNotificationModal = window.toggleNotificationPopover;

function renderRoleWorkspace(role) {
    const container = document.getElementById('workspaceContent');
    const requestId = ++workspaceRequestId;
    container.dataset.managementModule = '';
    container.dataset.animated = 'false';
    setWorkspaceBackVisibility(false);
    container.innerHTML = '';
    renderRoleView(role, container, requestId);
    animateWorkspaceContent(container);
    animateStatCounters(container);

    const endpoints = ['/jobs', '/applications', '/users'];
    void revalidateResources(endpoints).then(changedEndpoints => {
        if (requestId !== workspaceRequestId) return;
        const visibleEndpoints = role === 'MANAGEMENT' ? endpoints : ['/jobs', '/applications'];
        const hasLoadedVisibleResource = visibleEndpoints.some(endpoint => APP_STATE.loadedEndpoints.has(endpoint));
        if (!changedEndpoints.some(endpoint => visibleEndpoints.includes(endpoint)) && !hasLoadedVisibleResource) return;
        renderRoleView(role, container, requestId);
        updateHeaderUserBadge();
    }).catch(error => {
        console.error('Unable to refresh the workspace from PostgreSQL:', error);
        if (requestId === workspaceRequestId) {
            renderRoleView(role, container, requestId);
            updateHeaderUserBadge();
        }
    });
}

function renderRoleView(role, container, requestId) {
    if (role === 'STUDENT') {
        renderStudentPortalView(container, requestId);
    } else if (role === 'TPO_ADMIN') {
        renderTpoPortalView(container, requestId);
    } else if (role === 'RECRUITER') {
        renderRecruiterPortalView(container, requestId);
    } else if (role === 'MANAGEMENT') {
        renderManagementMainHub(container);
    }
}

// 1. STUDENT PORTAL VIEW
function renderStudentPortalView(container, requestId = workspaceRequestId) {
    if (requestId !== workspaceRequestId) return;
    APP_STATE.currentUser = { ...currentUser };
    const jobs = APP_STATE.jobs;
    const applications = APP_STATE.applications;
    
    const studentUid = String(currentUser.username || currentUser.id).toLowerCase();
    const myApps = applications.filter(a =>
        String(a.student_id || a.studentId).toLowerCase() === studentUid
    );

    container.innerHTML = `
        <h2 class="dashboard-title">Student Personal Workspace - ${escapeHtml(currentUser.name)}</h2>
        
        <div class="form-card profile-form-container">
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <h3 style="margin:0;">Update Profile Information</h3>
                <button type="button" class="btn-portal" style="width:auto; padding:8px 18px; display:inline-flex; align-items:center; gap:6px;" onclick="toggleProfileEdit()">
                    ${profileEditing ? `${SVG_ICONS.check} Update` : `${SVG_ICONS.edit} Edit`}
                </button>
            </div>
            
            <form id="studentProfileForm" class="profile-input-grid" onsubmit="event.preventDefault();">
                <div>
                    <label style="font-size:12px; color:#0A3C55; font-weight:600;">FULL NAME</label>
                    <input type="text" id="prof_name" value="${escapeHtml(currentUser.name)}" class="input-field-custom" ${profileEditing ? '' : 'disabled'} required>
                </div>
                <div>
                    <label style="font-size:12px; color:#0A3C55; font-weight:600;">ROLL / USER ID</label>
                    <input type="text" id="prof_id" value="${escapeHtml(studentUid)}" class="input-field-custom" disabled required>
                </div>
                <div>
                    <label style="font-size:12px; color:#0A3C55; font-weight:600;">DEPARTMENT</label>
                    <input type="text" id="prof_dept" value="${escapeHtml(currentUser.dept || '')}" class="input-field-custom" ${profileEditing ? '' : 'disabled'} required>
                </div>
                <div>
                    <label style="font-size:12px; color:#0A3C55; font-weight:600;">CGPA</label>
                    <input type="number" id="prof_cgpa" min="0" max="10" step="0.01" value="${escapeHtml(currentUser.cgpa || '')}" class="input-field-custom" ${profileEditing ? '' : 'disabled'} required>
                </div>
            </form>
        </div>

        <div class="table-card" style="margin-top:24px;">
            <div class="student-drive-toolbar" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
                <h3 style="margin:0;">Eligible Campus Drives</h3>
                <div class="student-drive-toolbar-actions" style="display:flex; align-items:center; gap:12px;">
                    <label class="module-search-wrap" for="studentDriveSearch">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"></circle><path d="m16 16 4 4"></path></svg>
                        <input id="studentDriveSearch" class="module-search-input" type="text" placeholder="Search company, job, package, date, or status..." autocomplete="off">
                    </label>
                    <span class="applied-jobs-summary" data-applied-count>Applied Jobs: <span class="applied-count-value" data-count-value="${myApps.length}">${myApps.length}</span></span>
                </div>
            </div>
            <div class="student-drive-table-wrap">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>COMPANY</th>
                        <th>JOB TITLE</th>
                        <th>PACKAGE</th>
                        <th>POSTED DATE</th>
                        <th>ACTION / STATUS</th>
                    </tr>
                </thead>
                <tbody>
                    ${jobs.length > 0 ? jobs.map(j => {
                        const existing = applications.find(a =>
                            (a.job_id || a.jobId) == j.id
                            && String(a.student_id || a.studentId).toLowerCase() === studentUid
                        );
                        const compDisplay = (j.company && j.company !== 'null' && j.company.trim() !== '') ? j.company : (j.recruiter_id || 'Company not specified');
                        
                        let statusBtn = `<button class="btn-portal apply-button" onclick="applyForDrive(this, ${j.id}, '${j.title}', '${compDisplay}', '${j.recruiter_id || j.recruiterId}')">Apply</button>`;
                        
                        if (existing) {
                            statusBtn = studentStatusText(existing.status);
                        }

                        const applicationStatus = existing ? String(existing.status || 'PENDING').toUpperCase() : '';
                        const driveSearchData = [
                            compDisplay,
                            j.title || '',
                            j.salary || '',
                            j.posted_date || '',
                            existing ? `Applied · ${applicationStatus}` : 'Apply'
                        ].join(' ').trim().toLowerCase();
                        return `
                        <tr data-drive-search="${escapeHtml(driveSearchData)}">
                                <td><strong>${compDisplay}</strong></td>
                                <td>${j.title}</td>
                                <td><strong class="table-value package-value">${escapeHtml(j.salary)}</strong></td>
                                <td>${escapeHtml(j.posted_date || '')}</td>
                                <td>${statusBtn}</td>
                            </tr>
                        `;
                    }).join('') : '<tr><td colspan="5" style="text-align:center;">No active job drives.</td></tr>'}
                </tbody>
            </table>
            </div>
        </div>`;

    let driveSearchTimer;
    container.querySelector('#studentDriveSearch')?.addEventListener('input', event => {
        window.clearTimeout(driveSearchTimer);
        driveSearchTimer = window.setTimeout(() => {
            credentialPage = 1;
            const searchText = String(event.target.value || '').trim().toLowerCase();
            const rows = [...container.querySelectorAll('.student-drive-table-wrap tbody tr[data-drive-search]')];
            let visibleCount = 0;
            rows.forEach(row => {
                const searchable = String(row.dataset.driveSearch || '').trim().toLowerCase();
                const matches = !searchText || searchable.includes(searchText);
                row.hidden = !matches;
                if (matches) visibleCount++;
            });
            showSearchEmptyState(container.querySelector('.student-drive-table-wrap table'), visibleCount, 5);
        }, 120);
    });
}

function studentStatusText(status) {
    const normalizedStatus = String(status || 'PENDING').toUpperCase();
    const statusClass = normalizedStatus === 'SELECTED'
        ? 'selected'
        : normalizedStatus === 'REJECTED' ? 'rejected' : 'pending';
    const label = `Applied · ${normalizedStatus}`;
    return `<span class="student-status student-status-${statusClass}"><svg viewBox="0 0 8 8" aria-hidden="true"><circle cx="4" cy="4" r="4"/></svg>${escapeHtml(label)}</span>`;
}

function showSearchEmptyState(table, visibleCount, colspan) {
    if (!table) return;
    const existing = table.querySelector('.search-empty-state');
    if (visibleCount > 0) {
        existing?.remove();
        return;
    }
    if (existing) return;
    const row = table.insertRow(-1);
    row.className = 'search-empty-state';
    const cell = row.insertCell();
    cell.colSpan = colspan;
    cell.textContent = 'No records match your search.';
    cell.style.textAlign = 'center';
}

window.applyForDrive = async function(button, jobId, title, company, recruiterId) {
    const actionId = `apply:${jobId}`;
    if (!beginAction(button, 'Applying...', actionId)) return;
    const studentUid = String(currentUser.username || currentUser.id).toLowerCase();
    const row = button && button.closest('tr');
    const statusCell = row && row.cells[row.cells.length - 1];
    const previousCell = statusCell && statusCell.innerHTML;
    const optimisticApp = {
        id: `optimistic-${actionId}`,
        job_id: jobId,
        student_id: studentUid,
        student_name: currentUser.name,
        recruiter_id: recruiterId,
        company,
        role: title,
        status: 'PENDING'
    };
    APP_STATE.applications = [...APP_STATE.applications, optimisticApp];
    invalidateResource('/applications');
    if (statusCell) statusCell.innerHTML = studentStatusText('PENDING');
    updateAppliedCount(studentUid);
    updateHeaderUserBadge();

    try {
        const result = await postToServlet('/applications', {
            jobId: jobId,
            studentId: studentUid,
            studentName: currentUser.name,
            rollNumber: studentUid,
            dept: currentUser.dept || '',
            cgpa: currentUser.cgpa || '',
            company: company,
            role: title,
            recruiterId: recruiterId
        });
        if (!result || result.status !== 'SUCCESS') {
            APP_STATE.applications = APP_STATE.applications.filter(app => app !== optimisticApp);
            if (statusCell) statusCell.innerHTML = previousCell;
            updateAppliedCount(studentUid);
            updateHeaderUserBadge();
            showToast(result && result.message ? result.message : 'Unable to apply for this drive.');
            return;
        }
        const verifiedApplications = await readVerifiedResource('/applications', records =>
            records.some(app => String(app.job_id || app.jobId) === String(jobId)
                && String(app.student_id || app.studentId) === studentUid
                && String(app.status || '').toUpperCase() === 'PENDING'),
        'The application write was not confirmed by the PostgreSQL applications table.');
        APP_STATE.applications = verifiedApplications;
        updateAppliedCount(studentUid);
        updateHeaderUserBadge();
    } catch (error) {
        APP_STATE.applications = APP_STATE.applications.filter(app => app !== optimisticApp);
        if (statusCell) statusCell.innerHTML = previousCell;
        updateAppliedCount(studentUid);
        updateHeaderUserBadge();
        showToast(error.message || 'Application could not be verified against PostgreSQL.');
    } finally {
        endAction(button, actionId);
    }
};

function updateAppliedCount(studentUid) {
    const count = document.querySelector('[data-applied-count]');
    if (count) {
        const applied = APP_STATE.applications.filter(app =>
            String(app.student_id || app.studentId).toLowerCase() === studentUid
        ).length;
        const value = count.querySelector('.applied-count-value');
        if (value) {
            window.gsap && window.gsap.killTweensOf(value);
            value.dataset.countValue = String(applied);
            value.textContent = String(applied);
        } else {
            count.innerText = `Applied Jobs: ${applied}`;
        }
    }
}

// 2. RECRUITER MODULE VIEW
function recruiterJobRows(myJobs, recUid) {
    return myJobs.length > 0 ? myJobs.map(j => `
        <tr>
            <td><strong>${j.title}</strong></td>
            <td>${j.company || recUid}</td>
            <td><strong class="table-value">${escapeHtml(j.vacancy)} Openings</strong></td>
            <td>${j.salary}</td>
            <td>
                <button class="btn-inline-action" onclick="populateInlineEdit(${j.id}, '${j.title}', '${j.salary}', ${j.vacancy})">Edit</button>
                <button class="btn-inline-action" onclick="deleteJobOpening(this, ${j.id})">Delete</button>
            </td>
        </tr>
    `).join('') : `<tr><td colspan="5" style="text-align:center; color:#0A3C55;">No active jobs posted yet.</td></tr>`;
}

function renderRecruiterJobList() {
    const body = document.getElementById('recruiterJobsBody');
    if (!body || !currentUser) return;
    const recruiterId = String(currentUser.username || currentUser.id).toLowerCase();
    const myJobs = APP_STATE.jobs.filter(job => String(job.recruiter_id || job.recruiterId).toLowerCase() === recruiterId);
    body.innerHTML = recruiterJobRows(myJobs, currentUser.username || currentUser.id);
}

window.populateInlineEdit = function(jobId, title, salary, vacancy) {
    editingJobId = jobId;
    document.getElementById('rec_j_title').value = title;
    document.getElementById('rec_j_vac').value = vacancy;
    document.getElementById('rec_j_sal').value = salary;
    document.getElementById('formHeading').innerText = `Update Job Opening for ${currentUser.name}`;
    document.getElementById('submitJobBtn').innerText = 'Save Job Updates';
    document.getElementById('rec_j_title').focus();
};

window.deleteJobOpening = async function(button, jobId) {
    const actionId = `delete-job:${jobId}`;
    if (!beginAction(button, 'Deleting...', actionId)) return;
    let previousJob = null;
    let previousIndex = -1;
    try {
        if (!confirm('Are you sure you want to delete this job opening?')) return;
        previousIndex = APP_STATE.jobs.findIndex(job => String(job.id || job.job_id) === String(jobId));
        previousJob = APP_STATE.jobs[previousIndex];
        if (!previousJob) return;
        APP_STATE.jobs = APP_STATE.jobs.filter(job => String(job.id) !== String(jobId));
        invalidateResource('/jobs');
        renderRecruiterJobList();
        updateHeaderUserBadge();
        const result = await deleteFromServlet(`/jobs?id=${encodeURIComponent(jobId)}`);
        if (!result || result.status !== 'SUCCESS') {
            APP_STATE.jobs = [...APP_STATE.jobs];
            APP_STATE.jobs.splice(Math.min(previousIndex, APP_STATE.jobs.length), 0, previousJob);
            renderRecruiterJobList();
            updateHeaderUserBadge();
            showToast(result && result.message ? result.message : 'Unable to delete job opening.');
            return;
        }
        const verifiedJobs = await readVerifiedResource('/jobs', records =>
            !records.some(job => String(job.id || job.job_id) === String(jobId)),
        'The job deletion was not confirmed by the PostgreSQL jobs table.');
        APP_STATE.jobs = verifiedJobs;
        renderRecruiterJobList();
        updateHeaderUserBadge();
    } catch (error) {
        if (previousJob && !APP_STATE.jobs.some(job => String(job.id || job.job_id) === String(jobId))) {
            APP_STATE.jobs.splice(Math.min(previousIndex, APP_STATE.jobs.length), 0, previousJob);
        }
        renderRecruiterJobList();
        updateHeaderUserBadge();
        showToast(error.message || 'Job deletion could not be verified against PostgreSQL.');
    } finally {
        endAction(button, actionId);
    }
};

function renderRecruiterPortalView(container, requestId = workspaceRequestId) {
    if (requestId !== workspaceRequestId) return;
    const jobs = APP_STATE.jobs;
    const applications = APP_STATE.applications;
    const recUid = String(currentUser.username || currentUser.id);

    const myJobs = jobs.filter(j => String(j.recruiter_id || j.recruiterId).toLowerCase() === recUid.toLowerCase());
    const myApps = applications.filter(a => String(a.recruiter_id || a.recruiterId).toLowerCase() === recUid.toLowerCase());

    container.innerHTML = `
        <h2 class="dashboard-title">Recruiter Module - ${currentUser.name} (${recUid})</h2>
        
        <div class="form-card">
            <h3 id="formHeading">Post New Job Opening for ${currentUser.name}</h3>
            <form id="recJobForm" class="form-grid">
                <input type="text" id="rec_j_title" placeholder="Job title" class="input-field-custom" required>
                <input type="number" id="rec_j_vac" placeholder="Vacancies" class="input-field-custom" required>
                <input type="text" id="rec_j_sal" placeholder="Package" class="input-field-custom" required>
                <button type="submit" id="submitJobBtn" class="btn-portal">Publish & Broadcast to All Students</button>
            </form>
        </div>

        <div class="table-card" style="margin-top:24px;">
            <h3>Active Job Openings Posted by You (${recUid})</h3>
            <table class="data-table">
                <thead>
                    <tr>
                        <th>JOB TITLE</th>
                        <th>COMPANY</th>
                        <th>VACANCIES</th>
                        <th>PACKAGE</th>
                        <th>ACTIONS</th>
                    </tr>
                </thead>
                <tbody id="recruiterJobsBody">${recruiterJobRows(myJobs, recUid)}</tbody>
            </table>
        </div>

        <div class="table-card" style="margin-top:24px;">
            <h3>Candidate Evaluation Pipeline</h3>
            <table class="data-table">
                <thead><tr><th>STUDENT NAME</th><th>ROLL NO</th><th>DEPT</th><th>CGPA</th><th>ROLE</th><th>STATUS / ACTION</th></tr></thead>
                <tbody id="recruiterApplicationsBody">
                    ${myApps.length > 0 ? myApps.map(a => `
                        <tr data-app-id="${a.id || a.app_id}">
                            <td><strong>${a.student_name || a.studentName}</strong></td>
                            <td>${a.roll_number || a.rollNumber}</td>
                            <td>${escapeHtml(a.dept || '')}</td>
                            <td>${escapeHtml(a.cgpa || '')}</td>
                            <td>${a.role}</td>
                            <td>
                                ${candidateActionButtons(a)}
                            </td>
                        </tr>
                    `).join('') : `<tr><td colspan="6" style="text-align:center; color:#0A3C55;">No student applications received yet.</td></tr>`}
                </tbody>
            </table>
        </div>`;

    document.getElementById('recJobForm').onsubmit = async function(e) {
        e.preventDefault();
        const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
        const actionId = 'save-job';
        if (!beginAction(submitBtn, 'Saving...', actionId)) return;
        
        let payload = {
            recruiterId: recUid,
            company: currentUser.name || recUid,
            title: document.getElementById('rec_j_title').value,
            vacancy: document.getElementById('rec_j_vac').value,
            salary: document.getElementById('rec_j_sal').value
        };

        if (editingJobId) {
            payload.action = 'UPDATE';
            payload.jobId = editingJobId;
        }

        const previousEditingJobId = editingJobId;
        const existingJob = editingJobId
            ? APP_STATE.jobs.find(job => String(job.id) === String(editingJobId))
            : null;
        const optimisticId = existingJob ? existingJob.id : `optimistic-${Date.now()}`;
        const optimisticJob = {
            ...(existingJob || {}),
            id: optimisticId,
            recruiter_id: recUid,
            recruiterId: recUid,
            company: payload.company,
            title: payload.title,
            vacancy: payload.vacancy,
            salary: payload.salary
        };
        if (existingJob) {
            APP_STATE.jobs = APP_STATE.jobs.map(job => String(job.id) === String(existingJob.id) ? optimisticJob : job);
        } else {
            APP_STATE.jobs = [...APP_STATE.jobs, optimisticJob];
        }
        invalidateResource('/jobs');
        renderRecruiterJobList();
        updateHeaderUserBadge();
        e.currentTarget.reset();
        editingJobId = null;

        try {
            const result = await postToServlet('/jobs', payload);
            if (!result || result.status !== 'SUCCESS') {
                APP_STATE.jobs = existingJob
                    ? APP_STATE.jobs.map(job => String(job.id) === String(existingJob.id) ? existingJob : job)
                    : APP_STATE.jobs.filter(job => String(job.id) !== String(optimisticId));
                document.getElementById('rec_j_title').value = payload.title;
                document.getElementById('rec_j_vac').value = payload.vacancy;
                document.getElementById('rec_j_sal').value = payload.salary;
                editingJobId = previousEditingJobId;
                renderRecruiterJobList();
                updateHeaderUserBadge();
                showToast(result && result.message ? result.message : 'Unable to save job opening.');
                return;
            }
            const verifiedJobs = await readVerifiedResource('/jobs', records => records.some(job =>
                existingJob
                    ? String(job.id || job.job_id) === String(existingJob.id)
                    : String(job.recruiter_id || job.recruiterId).toLowerCase() === recUid.toLowerCase()
                        && String(job.title || '') === String(payload.title)
                        && String(job.company || '') === String(payload.company)
            ), 'The job write was not confirmed by the PostgreSQL jobs table.');
            APP_STATE.jobs = verifiedJobs;
            document.getElementById('formHeading').innerText = `Post New Job Opening for ${currentUser.name}`;
            submitBtn.dataset.originalText = 'Publish & Broadcast to All Students';
            renderRecruiterJobList();
            updateHeaderUserBadge();
        } catch (error) {
            if (existingJob) {
                APP_STATE.jobs = APP_STATE.jobs.map(job =>
                    String(job.id || job.job_id) === String(existingJob.id) ? existingJob : job
                );
            } else {
                APP_STATE.jobs = APP_STATE.jobs.filter(job => String(job.id) !== String(optimisticId));
            }
            document.getElementById('rec_j_title').value = payload.title;
            document.getElementById('rec_j_vac').value = payload.vacancy;
            document.getElementById('rec_j_sal').value = payload.salary;
            editingJobId = previousEditingJobId;
            renderRecruiterJobList();
            updateHeaderUserBadge();
            showToast(error.message || 'Job write could not be verified against PostgreSQL.');
        } finally {
            endAction(submitBtn, actionId);
        }
    };
}

window.updateCandidateStatus = async function(button, appId, status) {
    const actionId = `application-status:${appId}`;
    if (!beginAction(button, 'Saving...', actionId)) return;
    const previousApp = APP_STATE.applications.find(app => String(app.id || app.app_id) === String(appId));
    if (!previousApp) {
        endAction(button, actionId);
        return;
    }
    APP_STATE.applications = APP_STATE.applications.map(app =>
        String(app.id || app.app_id) === String(appId) ? { ...app, status } : app
    );
    invalidateResource('/applications');
    updateHeaderUserBadge();
    const row = button && button.closest('tr');
    if (row) row.cells[row.cells.length - 1].innerHTML = statusBadge(status);
    try {
        const result = await postToServlet('/applications', {
            action: 'UPDATE_STATUS',
            appId: appId,
            status: status
        });
        if (!result || result.status !== 'SUCCESS') {
            APP_STATE.applications = APP_STATE.applications.map(app =>
                String(app.id || app.app_id) === String(appId) ? previousApp : app
            );
            if (row) row.cells[row.cells.length - 1].innerHTML = candidateActionButtons(previousApp);
            updateHeaderUserBadge();
            showToast(result && result.message ? result.message : 'Unable to update candidate status.');
            return;
        }
        const verifiedApplications = await readVerifiedResource('/applications', records =>
            records.some(app => String(app.id || app.app_id) === String(appId)
                && String(app.status || '').toUpperCase() === String(status).toUpperCase()),
        'The application status update was not confirmed by the PostgreSQL applications table.');
        APP_STATE.applications = verifiedApplications;
        if (row) row.cells[row.cells.length - 1].innerHTML = candidateActionButtons(
            verifiedApplications.find(app => String(app.id || app.app_id) === String(appId))
        );
        updateHeaderUserBadge();
    } catch (error) {
        APP_STATE.applications = APP_STATE.applications.map(app =>
            String(app.id || app.app_id) === String(appId) ? previousApp : app
        );
        if (row) row.cells[row.cells.length - 1].innerHTML = candidateActionButtons(previousApp);
        updateHeaderUserBadge();
        showToast(error.message || 'Application status could not be verified against PostgreSQL.');
    } finally {
        endAction(button, actionId);
    }
};

function candidateActionButtons(app) {
    if (app.status !== 'PENDING') return statusBadge(app.status);
    const appId = app.id || app.app_id;
    return `<button class="btn-inline-action btn-approve" onclick="updateCandidateStatus(this, ${appId}, 'SELECTED')">Select</button>
        <button class="btn-inline-action" onclick="updateCandidateStatus(this, ${appId}, 'REJECTED')">Reject</button>`;
}

function renderTpoPortalView(container, requestId) {
    if (requestId !== workspaceRequestId) return;
    const jobs = APP_STATE.jobs;
    const applications = APP_STATE.applications;
    const selectedCount = applications.filter(app => app.status === 'SELECTED').length;
    const pendingCount = applications.filter(app => app.status === 'PENDING').length;

    container.innerHTML = `
        <h2 class="dashboard-title">Placement Officer Dashboard - ${currentUser.name}</h2>
        <div class="role-grid">
            <div class="form-card"><h3>Active Campus Drives</h3><strong class="dashboard-counter" data-count-value="${jobs.length}">${jobs.length}</strong></div>
            <div class="form-card"><h3>Total Applications</h3><strong class="dashboard-counter" data-count-value="${applications.length}">${applications.length}</strong></div>
            <div class="form-card"><h3>Selected Candidates</h3><strong class="dashboard-counter" data-count-value="${selectedCount}">${selectedCount}</strong></div>
            <div class="form-card"><h3>Pending Reviews</h3><strong class="dashboard-counter" data-count-value="${pendingCount}">${pendingCount}</strong></div>
        </div>
        <div class="table-card">
            <h3>Campus Application Activity</h3>
            <table class="data-table">
                <thead><tr><th>STUDENT NAME</th><th>ROLL NO</th><th>COMPANY</th><th>ROLE</th><th>STATUS</th></tr></thead>
                <tbody>
                    ${applications.length ? applications.map(app => `
                        <tr>
                            <td>${app.student_name || app.studentName || 'Student'}</td>
                            <td>${app.roll_number || app.rollNumber || app.student_id || app.studentId || ''}</td>
                            <td>${app.company || app.recruiter_id || app.recruiterId || ''}</td>
                            <td>${app.role || ''}</td>
                            <td>${statusBadge(app.status)}</td>
                        </tr>
                    `).join('') : '<tr><td colspan="5" style="text-align:center;">No applications received yet.</td></tr>'}
                </tbody>
            </table>
        </div>`;
}

// 3. MANAGEMENT SUPER-ADMIN CONTROL CENTER (Professional Spaced Layout)
function renderManagementMainHub(container) {
    const jobs = APP_STATE.jobs || [];
    const applications = APP_STATE.applications || [];
    const users = APP_STATE.users || [];
    const jobsLoaded = APP_STATE.loadedEndpoints.has('/jobs');
    const applicationsLoaded = APP_STATE.loadedEndpoints.has('/applications');
    const usersLoaded = APP_STATE.loadedEndpoints.has('/users');
    const liveCount = (endpoint, count) => APP_STATE.loadedEndpoints.has(endpoint)
        ? count
        : resourceErrors.has(endpoint) ? 'Unavailable' : 'Loading';
    const selectedStudents = applications.filter(application =>
        String(application.status || '').toUpperCase() === 'SELECTED'
    ).length;
    const recentActivity = [
        ...jobs.map((job, index) => ({
            kind: 'drive',
            detail: `New campus drive posted: ${job.company || job.recruiter_id || job.recruiterId || 'Company not specified'} - ${job.title || 'Job title not specified'}`,
            timestamp: job.created_at || job.posted_date,
            order: index,
            icon: SVG_ICONS.recruiter
        })),
        ...applications.map((application, index) => ({
            kind: String(application.status || 'PENDING').toLowerCase(),
            detail: String(application.status || 'PENDING').toUpperCase() === 'SELECTED'
                ? `Student selected: ${application.student_name || application.studentName || application.student_id || application.studentId || 'Student'} · ${application.company || application.recruiter_id || application.recruiterId || 'Company'}`
                : `Student application: ${application.student_name || application.studentName || application.student_id || application.studentId || 'Student'} · ${application.company || application.recruiter_id || application.recruiterId || 'Company'} · ${application.role || 'Job'}`,
            timestamp: application.status_updated_at || application.updated_at || application.updatedAt
                || (String(application.status || 'PENDING').toUpperCase() === 'PENDING'
                    ? application.applied_date || application.applied_at || application.created_at : ''),
            order: jobs.length + index,
            icon: String(application.status || '').toUpperCase() === 'SELECTED' ? SVG_ICONS.check : SVG_ICONS.student
        }))
    ].sort((left, right) => {
        const leftTime = left.timestamp ? new Date(left.timestamp).getTime() : 0;
        const rightTime = right.timestamp ? new Date(right.timestamp).getTime() : 0;
        return (rightTime - leftTime) || (right.order - left.order);
    });

    const companies = new Map();
    jobs.forEach(job => {
        const name = String(job.company || job.recruiter_id || job.recruiterId || '').trim();
        if (!name) return;
        const summary = companies.get(name) || { name, jobs: 0, applications: 0 };
        summary.jobs++;
        companies.set(name, summary);
    });
    applications.forEach(application => {
        const name = String(application.company || application.recruiter_id || application.recruiterId || '').trim();
        if (!name) return;
        const summary = companies.get(name) || { name, jobs: 0, applications: 0 };
        summary.applications++;
        companies.set(name, summary);
    });
    const topCompanies = Array.from(companies.values())
        .sort((left, right) => right.applications - left.applications || right.jobs - left.jobs || left.name.localeCompare(right.name))
        .slice(0, 5);
    const maxVolume = topCompanies.reduce((highest, company) =>
        Math.max(highest, company.applications + company.jobs), 0);

    container.innerHTML = `
        <div class="management-dashboard">
            <header class="management-heading">
                <h2 class="dashboard-title">Management Super-Admin Control Center</h2>
                <p>Live placement operations overview</p>
            </header>
            <section class="management-kpi-strip" aria-label="Executive placement summary">
                <article class="management-kpi-item"><span class="kpi-icon">${SVG_ICONS.credentials}</span><span>Total Registered Users</span><strong class="kpi-value"${usersLoaded ? ` data-count-value="${users.length}"` : ''}>${liveCount('/users', users.length)}</strong></article>
                <article class="management-kpi-item"><span class="kpi-icon">${SVG_ICONS.recruiter}</span><span>Active Campus Drives</span><strong class="kpi-value"${jobsLoaded ? ` data-count-value="${jobs.length}"` : ''}>${liveCount('/jobs', jobs.length)}</strong></article>
                <article class="management-kpi-item"><span class="kpi-icon">${SVG_ICONS.student}</span><span>Total Applications</span><strong class="kpi-value"${applicationsLoaded ? ` data-count-value="${applications.length}"` : ''}>${liveCount('/applications', applications.length)}</strong></article>
                <article class="management-kpi-item"><span class="kpi-icon">${SVG_ICONS.check}</span><span>Selected Students</span><strong class="kpi-value"${applicationsLoaded ? ` data-count-value="${selectedStudents}"` : ''}>${liveCount('/applications', selectedStudents)}</strong></article>
            </section>
            <section class="management-module-grid" aria-label="Management modules">
                <article class="role-card module-card" onclick="loadMgmtSubModule('CREDENTIALS', this)">
                    <span class="module-icon">${SVG_ICONS.credentials}</span>
                    <div class="module-card-copy"><h3>Issue / Create Credentials</h3><p>Register and manage portal accounts.</p></div>
                    <button class="module-open" onclick="event.stopPropagation(); loadMgmtSubModule('CREDENTIALS', this)">Open Module <span aria-hidden="true">→</span></button>
                    <svg class="module-card-art" viewBox="0 0 150 118" fill="none" aria-hidden="true"><rect x="62" y="36" width="67" height="49" rx="5" fill="#F8FCFF" stroke="#0F5E83" stroke-width="3"/><rect x="70" y="44" width="51" height="33" rx="3" fill="#A9DEF4"/><circle cx="43" cy="35" r="17" fill="#7BC7E8"/><path d="M26 33c2-22 31-28 36-4-8-5-15-5-36 4Z" fill="#04202E"/><path d="M26 53c7-10 27-11 35 0l7 35H18l8-35Z" fill="#1786B4"/><path d="M45 72v24H28l3-22m25 22h20l-6-24" fill="#0A3C55"/></svg>
                </article>
                <article class="role-card module-card" onclick="loadMgmtSubModule('STUDENTS', this)">
                    <span class="module-icon">${SVG_ICONS.student}</span>
                    <div class="module-card-copy"><h3>Student Portal Audits</h3><p>Review applications, selections, and live status.</p></div>
                    <button class="module-open" onclick="event.stopPropagation(); loadMgmtSubModule('STUDENTS', this)">Open Module <span aria-hidden="true">→</span></button>
                    <svg class="module-card-art" viewBox="0 0 150 118" fill="none" aria-hidden="true"><circle cx="48" cy="31" r="17" fill="#C58A68"/><path d="M31 28c3-21 34-20 35 3-10-7-24-8-35-3Z" fill="#04202E"/><path d="M30 49c10-10 29-9 38 2l10 38H18l12-40Z" fill="#F8FCFF" stroke="#0F5E83" stroke-width="2"/><path d="m37 51 11 15 13-16 6 53H29l8-52Z" fill="#1786B4"/><rect x="75" y="41" width="48" height="62" rx="5" fill="#DCF0FA" stroke="#0F5E83" stroke-width="3"/></svg>
                </article>
                <article class="role-card module-card" onclick="loadMgmtSubModule('RECRUITERS', this)">
                    <span class="module-icon">${SVG_ICONS.recruiter}</span>
                    <div class="module-card-copy"><h3>Recruiter Modules</h3><p>Track active drives and candidate outcomes.</p></div>
                    <button class="module-open" onclick="event.stopPropagation(); loadMgmtSubModule('RECRUITERS', this)">Open Module <span aria-hidden="true">→</span></button>
                    <svg class="module-card-art" viewBox="0 0 150 118" fill="none" aria-hidden="true"><circle cx="48" cy="33" r="17" fill="#D3A57F"/><path d="M31 29c2-18 31-24 36 2-10-7-24-8-36-2Z" fill="#0A3C55"/><path d="M27 50c9-9 32-9 42 1l10 52H15l12-53Z" fill="#04202E"/><path d="m38 53 10 16 12-16 10 50H27l11-50Z" fill="#F8FCFF"/><rect x="69" y="52" width="57" height="42" rx="5" fill="#F8FCFF" stroke="#0F5E83" stroke-width="3"/></svg>
                </article>
                <article class="role-card module-card" onclick="loadMgmtSubModule('OFFICERS', this)">
                    <span class="module-icon">${SVG_ICONS.officers}</span>
                    <div class="module-card-copy"><h3>Placement Officers</h3><p>Review TPO accounts and campus activity.</p></div>
                    <button class="module-open" onclick="event.stopPropagation(); loadMgmtSubModule('OFFICERS', this)">Open Module <span aria-hidden="true">→</span></button>
                    <svg class="module-card-art" viewBox="0 0 150 118" fill="none" aria-hidden="true"><circle cx="48" cy="31" r="17" fill="#C98D66"/><path d="M31 29c1-18 30-24 35 1-11-5-24-6-35-1Z" fill="#04202E"/><rect x="33" y="27" width="12" height="9" rx="4" fill="#F8FCFF" stroke="#0A3C55" stroke-width="2"/><rect x="51" y="27" width="12" height="9" rx="4" fill="#F8FCFF" stroke="#0A3C55" stroke-width="2"/><path d="M28 49c10-9 33-9 41 2l9 52H17l11-54Z" fill="#1786B4"/><rect x="69" y="44" width="57" height="51" rx="5" fill="#F8FCFF" stroke="#0F5E83" stroke-width="3"/></svg>
                </article>
            </section>
        </div>`;
}

window.toggleManagementActivity = function(button) {
    const container = button.closest('.activity-panel');
    const expanded = button.dataset.expanded === 'true';
    container.querySelectorAll('.is-extra-activity').forEach(item => { item.hidden = expanded; });
    button.dataset.expanded = String(!expanded);
    button.innerHTML = expanded ? 'View All <span aria-hidden="true">→</span>' : 'Show Less <span aria-hidden="true">↑</span>';
};

window.goBackToMgmtHub = function() {
    workspaceRequestId++;
    const container = document.getElementById('workspaceContent');
    container.dataset.managementModule = '';
    container.dataset.animated = 'false';
    setWorkspaceBackVisibility(false);
    renderManagementMainHub(container);
    animateWorkspaceContent(container);
    animateStatCounters(container);
};

window.handleWorkspaceBack = function() {
    const container = document.getElementById('workspaceContent');
    if (currentUser && currentUser.role === 'MANAGEMENT' && container.dataset.managementModule) {
        if (window.matchMedia('(max-width: 768px)').matches) history.back();
        else window.goBackToMgmtHub();
        return;
    }
    if (!window.matchMedia('(max-width: 768px)').matches) window.logoutToMainDashboard();
};

const CREDENTIALS_PAGE_SIZE = 10;
let credentialActiveTab = 'STUDENT';
let credentialPage = 1;

function accountRole(user) {
    return String(user.role_name || user.role || (
        user.role_id === 1 ? 'TPO_ADMIN'
        : user.role_id === 2 ? 'STUDENT'
        : user.role_id === 3 ? 'RECRUITER'
        : user.role_id === 4 ? 'MANAGEMENT'
        : 'UNKNOWN'
    )).toUpperCase();
}

function filteredCredentialAccounts() {
    const searchText = String(document.getElementById('credentialSearch')?.value || '').trim().toLowerCase();
    const accounts = Array.isArray(APP_STATE.users) ? APP_STATE.users : [];
    return accounts.filter(user => {
        const role = accountRole(user);
        const matchesRole = credentialActiveTab === 'ALL'
            || (credentialActiveTab === 'TPO' && (role === 'TPO_ADMIN' || role === 'TPO'))
            || role === credentialActiveTab;
        const searchable = [
            user.user_email || user.username || '',
            user.user_name || user.name || '',
            user.department || user.dept || ''
        ].join(' ').toLowerCase();
        return matchesRole && (!searchText || searchable.includes(searchText));
    });
}

function credentialSearchPlaceholder() {
    if (credentialActiveTab === 'STUDENT') return 'Search student by name, ID, or dept...';
    if (credentialActiveTab === 'RECRUITER') return 'Search recruiter by name or ID...';
    if (credentialActiveTab === 'TPO') return 'Search TPO by name or ID...';
    if (credentialActiveTab === 'MANAGEMENT') return 'Search management by name or ID...';
    return 'Search accounts by name or ID...';
}

function credentialRows(userAccounts) {
    const role = credentialActiveTab;
    const total = userAccounts.length;
    const totalPages = Math.max(1, Math.ceil(total / CREDENTIALS_PAGE_SIZE));
    credentialPage = Math.min(credentialPage, totalPages);
    const start = total === 0 ? 0 : (credentialPage - 1) * CREDENTIALS_PAGE_SIZE;
    const pageRows = userAccounts.slice(start, start + CREDENTIALS_PAGE_SIZE);

    if (!pageRows.length) {
        const colspan = role === 'STUDENT' ? 7 : 5;
        return `<tr><td colspan="${colspan}" class="credential-empty-state">No records found</td></tr>`;
    }

    if (role === 'STUDENT') {
        return pageRows.map(user => {
            const userId = user.user_email || user.username || '';
            const name = user.user_name || user.name || '';
            const rollNo = user.roll_number || user.rollNo || user.registration_number || user.registerNo || '—';
            const department = user.department || user.dept || '—';
            const batch = user.batch || user.year || user.batch_year || '—';
            const password = user.password ?? user.assignedPassword ?? '—';
            const isProtected = accountRole(user) === 'MANAGEMENT' || String(userId).toLowerCase() === 'admin';
            return `<tr>
                <td><strong>${escapeHtml(userId)}</strong></td>
                <td>${escapeHtml(name)}</td>
                <td>${escapeHtml(String(rollNo))}</td>
                <td>${escapeHtml(String(department))}</td>
                <td>${escapeHtml(String(batch))}</td>
                <td><code>${escapeHtml(password)}</code></td>
                <td><div class="credential-actions">
                        ${isProtected
                            ? '<span class="admin-protected-label">Admin (Protected)</span>'
                            : `<button type="button" class="credential-delete-link" data-action="delete-credential" data-user-id="${escapeHtml(userId)}">Delete</button>`}
                </div></td>
            </tr>`;
        }).join('');
    }

    if (role === 'RECRUITER') {
        return pageRows.map(user => {
            const userId = user.user_email || user.username || '';
            const name = user.user_name || user.name || '';
            const company = user.company_name || user.company || '—';
            const password = user.password ?? user.assignedPassword ?? '—';
            const isProtected = accountRole(user) === 'MANAGEMENT' || String(userId).toLowerCase() === 'admin';
            return `<tr>
                <td><strong>${escapeHtml(userId)}</strong></td>
                <td>${escapeHtml(name)}</td>
                <td>${escapeHtml(String(company))}</td>
                <td><code>${escapeHtml(password)}</code></td>
                <td><div class="credential-actions">
                    ${isProtected
                        ? '<span class="admin-protected-label">Admin (Protected)</span>'
                        : `<button type="button" class="credential-delete-link" data-action="delete-credential" data-user-id="${escapeHtml(userId)}">Delete</button>`}
                </div></td>
            </tr>`;
        }).join('');
    }

    function paginationItems(current, total) {
        if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
        const items = [1];
        if (current > 4) items.push('...');
        for (let page = Math.max(2, current - 1); page <= Math.min(total - 1, current + 1); page++) items.push(page);
        if (current < total - 3) items.push('...');
        items.push(total);
        return items;
    }

    function renderCredentialTable() {
        if (!document.getElementById('credentialsTable')) return;
        const allAccounts = APP_STATE.users || [];
            console.log('[System Accounts] live payload:', {
                total: allAccounts.length,
                activeTab: credentialActiveTab,
                students: allAccounts.filter(user => accountRole(user) === 'STUDENT').length,
                recruiters: allAccounts.filter(user => accountRole(user) === 'RECRUITER').length,
                tpo: allAccounts.filter(user => accountRole(user) === 'TPO_ADMIN' || accountRole(user) === 'TPO').length,
                management: allAccounts.filter(user => accountRole(user) === 'MANAGEMENT').length
            });
        const filtered = filteredCredentialAccounts();
        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / CREDENTIALS_PAGE_SIZE));
        credentialPage = Math.min(credentialPage, totalPages);
        const start = total === 0 ? 0 : (credentialPage - 1) * CREDENTIALS_PAGE_SIZE + 1;
        const end = total === 0 ? 0 : Math.min(credentialPage * CREDENTIALS_PAGE_SIZE, total);
        const roleLabel = credentialActiveTab === 'ALL' ? 'accounts'
            : credentialActiveTab === 'STUDENT' ? 'students'
            : credentialActiveTab === 'RECRUITER' ? 'recruiters'
            : credentialActiveTab === 'TPO' ? 'TPO accounts'
            : 'management accounts';

        const search = document.getElementById('credentialSearch');
        if (search) search.placeholder = credentialSearchPlaceholder();

        const studentCount = allAccounts.filter(user => accountRole(user) === 'STUDENT').length;
        const recruiterCount = allAccounts.filter(user => accountRole(user) === 'RECRUITER').length;
        const tpoCount = allAccounts.filter(user => accountRole(user) === 'TPO_ADMIN' || accountRole(user) === 'TPO').length;
        const managementCount = allAccounts.filter(user => accountRole(user) === 'MANAGEMENT').length;
        const allCount = allAccounts.length;
        const allLabel = document.getElementById('allCredentialCount');
        if (allLabel) allLabel.textContent = `All Accounts (${allCount})`;
        const countLabel = document.getElementById('studentCredentialCount');
        if (countLabel) countLabel.textContent = `Student (${studentCount})`;
        const recruiterLabel = document.getElementById('recruiterCredentialCount');
        if (recruiterLabel) recruiterLabel.textContent = `Recruiter (${recruiterCount})`;
        const tpoLabel = document.getElementById('tpoCredentialCount');
        if (tpoLabel) tpoLabel.textContent = `TPO (${tpoCount})`;
        const managementLabel = document.getElementById('managementCredentialCount');
        if (managementLabel) managementLabel.textContent = `Management (${managementCount})`;

        const head = document.getElementById('credentialsTableHead');
        if (head) {
            if (credentialActiveTab === 'STUDENT') {
                head.innerHTML = '<tr><th>USER ID</th><th>STUDENT NAME</th><th>ROLL NO / REGISTER NO</th><th>DEPARTMENT</th><th>BATCH / YEAR</th><th>ASSIGN PASSWORD</th><th>ACTION</th></tr>';
            } else if (credentialActiveTab === 'RECRUITER') {
                head.innerHTML = '<tr><th>USER ID</th><th>FULL NAME</th><th>COMPANY NAME</th><th>ASSIGN PASSWORD</th><th>ACTION</th></tr>';
            } else {
                head.innerHTML = '<tr><th>USER ID</th><th>FULL NAME</th><th>ASSIGNED ROLE TYPE</th><th>ASSIGNED PASSWORD</th><th>ACTION</th></tr>';
            }
        }
        const body = document.getElementById('credentialsTableBody');
        if (body) body.innerHTML = credentialRows(filtered);

        const summary = document.getElementById('credentialPageSummary');
        if (summary) summary.innerHTML = `<span>Showing ${start}-${end} of ${total} ${roleLabel}</span><span>Page ${credentialPage} of ${totalPages}</span>`;
        const toolbarCount = document.getElementById('credentialToolbarCount');
        if (toolbarCount) toolbarCount.textContent = `Showing ${start}-${end} of ${total} ${roleLabel}`;

        const pagination = document.getElementById('credentialPagination');
        if (pagination) {
            pagination.innerHTML = `
                <button type="button" class="credential-page-arrow" data-page="${Math.max(1, credentialPage - 1)}" aria-label="Previous page">&lt;</button>
                ${paginationItems(credentialPage, totalPages).map(item => item === '...'
                    ? '<span class="credential-page-ellipsis">...</span>'
                    : `<button type="button" class="credential-page-btn ${item === credentialPage ? 'active' : ''}" data-page="${item}" aria-label="Page ${item}">${item}</button>`
                ).join('')}
                <button type="button" class="credential-page-arrow" data-page="${Math.min(totalPages, credentialPage + 1)}" aria-label="Next page">&gt;</button>`;
            pagination.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => {
                credentialPage = Number(button.dataset.page);
                renderCredentialTable();
            }));
        }
    }

    window.viewCredentialAccount = function(userId) {
        const user = (APP_STATE.users || []).find(item => String(item.user_email || item.username) === String(userId));
        if (!user) return;
        const role = accountRole(user);
        const details = [
            ['User ID', user.user_email || user.username || '—'],
            ['Full Name', user.user_name || user.name || '—'],
            ['Role', role],
            ['Password', user.password ?? user.assignedPassword ?? '—'],
            ['Department', user.department || user.dept || '—'],
            ['CGPA', user.cgpa || '—'],
            ['Roll / Register No', user.roll_number || user.rollNo || user.registration_number || user.registerNo || '—'],
            ['Batch / Year', user.batch || user.year || user.batch_year || '—']
        ];
        document.getElementById('credentialAccountModal')?.remove();
        document.body.insertAdjacentHTML('beforeend', `
            <div class="credential-modal-backdrop" id="credentialAccountModal">
                <div class="credential-modal" role="dialog" aria-modal="true" aria-labelledby="credentialModalTitle">
                    <div class="credential-modal-header"><h3 id="credentialModalTitle">Account Profile</h3><button type="button" class="credential-modal-close" onclick="closeCredentialModal()" aria-label="Close">&times;</button></div>
                    <div class="credential-modal-details">${details.map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong></div>`).join('')}</div>
                </div>
            </div>`);
    };

    return pageRows.map(user => {
        const userId = user.user_email || user.username || '';
        const name = user.user_name || user.name || '';
        const roleName = accountRole(user);
        const password = user.password ?? user.assignedPassword ?? '—';
        const isProtected = roleName === 'MANAGEMENT' || String(userId).toLowerCase() === 'admin';
        return `<tr>
            <td><strong>${escapeHtml(userId)}</strong></td>
            <td>${escapeHtml(name)}</td>
            <td><strong class="role-value">${escapeHtml(roleName)}</strong></td>
            <td><code>${escapeHtml(password)}</code></td>
            <td><div class="credential-actions">
                ${isProtected
                    ? '<span class="admin-protected-label">Admin (Protected)</span>'
                    : `<button type="button" class="credential-delete-link" data-action="delete-credential" data-user-id="${escapeHtml(userId)}">Delete</button>`}
            </div></td>
        </tr>`;
    }).join('');
}

function paginationItemsForCredentials(current, total) {
    if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
    const items = [1];
    if (current > 4) items.push('...');
    for (let page = Math.max(2, current - 1); page <= Math.min(total - 1, current + 1); page++) items.push(page);
    if (current < total - 3) items.push('...');
    if (total > 1) items.push(total);
    return items;
}

function renderCredentialTable() {
    if (!document.getElementById('credentialsTable')) return;
    const allAccounts = Array.isArray(APP_STATE.users) ? APP_STATE.users : [];
    const filtered = filteredCredentialAccounts();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / CREDENTIALS_PAGE_SIZE));
    credentialPage = Math.min(credentialPage, totalPages);
    const start = total === 0 ? 0 : (credentialPage - 1) * CREDENTIALS_PAGE_SIZE + 1;
    const end = total === 0 ? 0 : Math.min(credentialPage * CREDENTIALS_PAGE_SIZE, total);
    const roleLabel = credentialActiveTab === 'ALL' ? 'accounts'
        : credentialActiveTab === 'STUDENT' ? 'students'
        : credentialActiveTab === 'RECRUITER' ? 'recruiters'
        : credentialActiveTab === 'TPO' ? 'TPO accounts'
        : 'management accounts';

    const search = document.getElementById('credentialSearch');
    if (search) search.placeholder = credentialSearchPlaceholder();

    const counts = {
        ALL: allAccounts.length,
        STUDENT: allAccounts.filter(user => accountRole(user) === 'STUDENT').length,
        RECRUITER: allAccounts.filter(user => accountRole(user) === 'RECRUITER').length,
        TPO: allAccounts.filter(user => ['TPO', 'TPO_ADMIN'].includes(accountRole(user))).length,
        MANAGEMENT: allAccounts.filter(user => accountRole(user) === 'MANAGEMENT').length
    };
    const countElements = {
        allCredentialCount: `All Accounts (${counts.ALL})`,
        studentCredentialCount: `Student (${counts.STUDENT})`,
        recruiterCredentialCount: `Recruiter (${counts.RECRUITER})`,
        tpoCredentialCount: `TPO (${counts.TPO})`,
        managementCredentialCount: `Management (${counts.MANAGEMENT})`
    };
    Object.entries(countElements).forEach(([id, text]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = text;
    });

    const head = document.getElementById('credentialsTableHead');
    if (head) {
        if (credentialActiveTab === 'STUDENT') {
            head.innerHTML = '<tr><th>USER ID</th><th>STUDENT NAME</th><th>ROLL NO / REGISTER NO</th><th>DEPARTMENT</th><th>BATCH / YEAR</th><th>ASSIGN PASSWORD</th><th>ACTION</th></tr>';
        } else if (credentialActiveTab === 'RECRUITER') {
            head.innerHTML = '<tr><th>USER ID</th><th>FULL NAME</th><th>COMPANY NAME</th><th>ASSIGN PASSWORD</th><th>ACTION</th></tr>';
        } else {
            head.innerHTML = '<tr><th>USER ID</th><th>FULL NAME</th><th>ASSIGNED ROLE TYPE</th><th>ASSIGNED PASSWORD</th><th>ACTION</th></tr>';
        }
    }

    const body = document.getElementById('credentialsTableBody');
    if (body) body.innerHTML = credentialRows(filtered);

    const summary = document.getElementById('credentialPageSummary');
    if (summary) summary.innerHTML = `<span>Showing ${start}-${end} of ${total} ${roleLabel}</span><span>Page ${credentialPage} of ${totalPages}</span>`;
    const toolbarCount = document.getElementById('credentialToolbarCount');
    if (toolbarCount) toolbarCount.textContent = `Showing ${start}-${end} of ${total} ${roleLabel}`;

    const pagination = document.getElementById('credentialPagination');
    if (pagination) {
        pagination.innerHTML = `
            <button type="button" class="credential-page-arrow" data-page="${Math.max(1, credentialPage - 1)}" aria-label="Previous page">&lt;</button>
            ${paginationItemsForCredentials(credentialPage, totalPages).map(item => item === '...'
                ? '<span class="credential-page-ellipsis">...</span>'
                : `<button type="button" class="credential-page-btn ${item === credentialPage ? 'active' : ''}" data-page="${item}" aria-label="Page ${item}">${item}</button>`
            ).join('')}
            <button type="button" class="credential-page-arrow" data-page="${Math.min(totalPages, credentialPage + 1)}" aria-label="Next page">&gt;</button>`;
        pagination.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => {
            credentialPage = Number(button.dataset.page);
            renderCredentialTable();
        }));
    }
}

window.renderCredentialTable = renderCredentialTable;

function renderAssignCredentialFields() {
    const role = document.getElementById('new_role')?.value || '';
    const fields = document.getElementById('assignCredentialFields');
    if (!fields) return;

    const roleField = `
        <div class="assign-field">
            <label for="new_role">Role Type</label>
            <select id="new_role" class="input-field-custom assign-field-control" required>
                <option value="">-- Select Role Type --</option>
                <option value="STUDENT"${role === 'STUDENT' ? ' selected' : ''}>Student</option>
                <option value="RECRUITER"${role === 'RECRUITER' ? ' selected' : ''}>Recruiter</option>
                <option value="TPO_ADMIN"${role === 'TPO_ADMIN' ? ' selected' : ''}>Placement Officer (TPO)</option>
            </select>
        </div>`;
    const userIdField = `
        <div class="assign-field">
            <label for="new_id">User ID</label>
            <input type="text" id="new_id" placeholder="Assign User ID" class="input-field-custom assign-field-control" required>
        </div>`;
    const passwordField = `
        <div class="assign-field">
            <label for="new_pass">Assign Password</label>
            <input type="password" id="new_pass" placeholder="Assign Password" class="input-field-custom assign-field-control" required>
        </div>`;

    if (role === 'STUDENT') {
        fields.innerHTML = roleField + userIdField + `
            <div class="assign-field"><label for="new_student_name">Student Name</label><input type="text" id="new_student_name" placeholder="Student Name" class="input-field-custom assign-field-control" required></div>
            <div class="assign-field"><label for="new_roll_no">Roll No / Register No</label><input type="text" id="new_roll_no" placeholder="Roll No / Register No" class="input-field-custom assign-field-control"></div>
            <div class="assign-field"><label for="new_department">Department</label><select id="new_department" class="input-field-custom assign-field-control"><option value="">Select Department</option><option>B.E. Computer Science &amp; Engg</option><option>B.Tech Information Technology</option><option>ECE</option><option>EEE</option><option>Mechanical</option><option>Civil</option></select></div>
            <div class="assign-field"><label for="new_batch_year">Batch / Year</label><input type="text" id="new_batch_year" placeholder="2023 - 2027" class="input-field-custom assign-field-control"></div>
            <div class="assign-field"><label for="new_status">Status / Action</label><select id="new_status" class="input-field-custom assign-field-control"><option value="Active" selected>Active</option><option value="Inactive">Inactive</option></select></div>
            ${passwordField}
            <div class="assign-submit-field"><button type="submit" class="assign-create-button">Create Credential</button></div>`;
    } else if (role === 'RECRUITER') {
        fields.innerHTML = roleField + userIdField + `
            <div class="assign-field"><label for="new_full_name">Full Name</label><input type="text" id="new_full_name" placeholder="Full Name" class="input-field-custom assign-field-control" required></div>
            <div class="assign-field"><label for="new_company_name">Company Name</label><input type="text" id="new_company_name" placeholder="Company Name" class="input-field-custom assign-field-control"></div>
            ${passwordField}
            <div class="assign-submit-field"><button type="submit" class="assign-create-button">Create Credential</button></div>`;
    } else {
        fields.innerHTML = roleField + userIdField + `
            <div class="assign-field"><label for="new_full_name">Full Name</label><input type="text" id="new_full_name" placeholder="Full Name" class="input-field-custom assign-field-control" required></div>
            ${passwordField}
            <div class="assign-submit-field"><button type="submit" class="assign-create-button">Create Credential</button></div>`;
    }

    document.getElementById('new_role')?.addEventListener('change', () => {
        renderAssignCredentialFields();
    });
}

window.loadMgmtSubModule = function(type, button, isRevalidation = false) {
    const container = document.getElementById('workspaceContent');
    const requestId = ++workspaceRequestId;
    setWorkspaceBackVisibility(true);
    if (!isRevalidation) container.dataset.animated = 'false';
    if (container) {
        container.innerHTML = '';
        container.dataset.managementModule = type;
    }
    if (!isRevalidation) pushPlacementView('management-module', 'MANAGEMENT', type);
    const userAccounts = APP_STATE.users;
    const applications = APP_STATE.applications;
    const jobs = APP_STATE.jobs;

    if (type === 'CREDENTIALS') {
        container.innerHTML = `
            <h2 class="dashboard-title">Issue / Create Credentials</h2>
            <div class="form-card assign-credentials-card">
                <h3>Assign Credentials</h3>
                <form id="createAccountForm" class="assign-credentials-grid">
                    <div id="assignCredentialFields" class="assign-credentials-fields"></div>
                </form>
            </div>
            <div class="table-card system-accounts-card" style="margin-top:24px;">
                <div class="system-accounts-header">
                    <h3>System Accounts (Live Database)</h3>
                    <div class="credential-toolbar-right">
                        <label class="credential-search-wrap" for="credentialSearch">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"></circle><path d="m16 16 4 4"></path></svg>
                            <input id="credentialSearch" type="text" class="credential-filter-control" placeholder="Search student by name, ID, or dept..." autocomplete="off">
                        </label>
                        <div class="credential-role-filter">
                            <button type="button" id="credentialFilterToggle" class="credential-filter-button" aria-label="Filter accounts by role" aria-expanded="false">
                                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v5l-4 2v-7Z"></path></svg>
                            </button>
                            <div id="credentialRoleMenu" class="credential-role-menu credential-filter-menu" hidden>
                                <button type="button" data-role="ALL"><span id="allCredentialCount">All Accounts (562)</span></button>
                                <button type="button" data-role="STUDENT"><span id="studentCredentialCount">Student (500)</span></button>
                                <button type="button" data-role="RECRUITER"><span id="recruiterCredentialCount">Recruiter (54)</span></button>
                                <button type="button" data-role="TPO"><span id="tpoCredentialCount">TPO (7)</span></button>
                                <button type="button" data-role="MANAGEMENT"><span id="managementCredentialCount">Management (1)</span></button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="credential-table-wrap">
                    <table class="data-table credential-data-table" id="credentialsTable">
                        <thead id="credentialsTableHead"></thead>
                        <tbody id="credentialsTableBody"></tbody>
                    </table>
                </div>
                <div class="credential-pagination-footer">
                    <div class="credential-page-summary" id="credentialPageSummary"></div>
                    <div class="credential-pagination" id="credentialPagination"></div>
                </div>
            </div>`;

        renderAssignCredentialFields();
        renderCredentialTable();
        document.getElementById('credentialSearch')?.addEventListener('input', () => {
            credentialPage = 1;
            renderCredentialTable();
        });
        const filterToggle = document.getElementById('credentialFilterToggle');
        const roleMenu = document.getElementById('credentialRoleMenu');
        if (roleMenu) {
            roleMenu.hidden = true;
            roleMenu.classList.remove('is-open');
        }
        filterToggle?.setAttribute('aria-expanded', 'false');
        roleMenu?.querySelectorAll('[data-role]').forEach(option => {
            const isActive = option.dataset.role === credentialActiveTab;
            option.classList.toggle('is-active', isActive);
            option.setAttribute('aria-selected', String(isActive));
        });
        filterToggle?.addEventListener('click', event => {
            event.stopPropagation();
            if (!roleMenu) return;
            const willOpen = roleMenu.hidden;
            roleMenu.hidden = !willOpen;
            roleMenu.classList.toggle('is-open', willOpen);
            filterToggle.setAttribute('aria-expanded', String(willOpen));
        });
        roleMenu?.querySelectorAll('[data-role]').forEach(option => option.addEventListener('click', () => {
            credentialActiveTab = option.dataset.role;
            credentialPage = 1;
            roleMenu.querySelectorAll('[data-role]').forEach(item => {
                const isActive = item.dataset.role === credentialActiveTab;
                item.classList.toggle('is-active', isActive);
                item.setAttribute('aria-selected', String(isActive));
            });
            roleMenu.hidden = true;
            roleMenu.classList.remove('is-open');
            filterToggle?.setAttribute('aria-expanded', 'false');
            renderCredentialTable();
        }));
        document.addEventListener('click', event => {
            if (!roleMenu || roleMenu.hidden) return;
            if (!roleMenu.contains(event.target) && !filterToggle?.contains(event.target)) {
                roleMenu.hidden = true;
                roleMenu.classList.remove('is-open');
                filterToggle?.setAttribute('aria-expanded', 'false');
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || !roleMenu || roleMenu.hidden) return;
            roleMenu.hidden = true;
            roleMenu.classList.remove('is-open');
            filterToggle?.setAttribute('aria-expanded', 'false');
            filterToggle?.focus();
        });
        const credentialBody = document.getElementById('credentialsTableBody');
        if (credentialBody && !credentialBody.dataset.actionDelegationBound) {
            credentialBody.dataset.actionDelegationBound = 'true';
            credentialBody.addEventListener('click', event => {
                const actionButton = event.target.closest('[data-action]');
                if (!actionButton) return;
                event.preventDefault();
                event.stopPropagation();
                const userId = actionButton.dataset.userId;
                if (!userId) return;
                if (actionButton.dataset.action === 'delete-credential') {
                    window.deleteUserAccount(actionButton, userId);
                }
            });
        }
        document.getElementById('createAccountForm').onsubmit = async function(e) {
            e.preventDefault();
            const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
            const actionId = 'create-account';
            if (!beginAction(submitBtn, 'Saving...', actionId)) return;
            const role = document.getElementById('new_role')?.value || '';
            const fullName = role === 'STUDENT'
                ? document.getElementById('new_student_name')?.value.trim() || ''
                : document.getElementById('new_full_name')?.value.trim() || '';
            const payload = {
                role,
                username: document.getElementById('new_id')?.value.trim() || '',
                name: fullName,
                password: document.getElementById('new_pass')?.value || ''
            };
            const optimisticUser = {
                user_email: payload.username,
                username: payload.username,
                user_name: payload.name,
                name: payload.name,
                role_name: payload.role,
                password: payload.password,
                assignedPassword: payload.password,
                optimistic: true
            };
            APP_STATE.users = [...APP_STATE.users, optimisticUser];
            invalidateResource('/users');
            const rows = document.getElementById('credentialsTableBody');
            if (document.getElementById('credentialsTableBody')) renderCredentialTable();
            e.currentTarget.reset();
            try {
                const result = await postToServlet('/register', payload);
                if (!result || result.status !== 'SUCCESS') {
                    APP_STATE.users = APP_STATE.users.filter(user => user !== optimisticUser);
                    if (document.getElementById('credentialsTableBody')) renderCredentialTable();
                    document.getElementById('new_role').value = payload.role;
                    renderAssignCredentialFields();
                    document.getElementById('new_id').value = payload.username;
                    document.getElementById(payload.role === 'STUDENT' ? 'new_student_name' : 'new_full_name').value = payload.name;
                    document.getElementById('new_pass').value = payload.password;
                    showToast(result && result.message ? result.message : 'Unable to create account.');
                    return;
                }
                const verifiedUsers = await getFromServlet('/users', true);
                const persistedUser = verifiedUsers.find(user =>
                    String(user.user_email || user.username).toLowerCase() === payload.username.toLowerCase()
                );
                if (!persistedUser) throw new Error('Account creation was not confirmed by the PostgreSQL users table.');
                APP_STATE.users = verifiedUsers;
                if (document.getElementById('credentialsTableBody')) renderCredentialTable();
            } catch (error) {
                APP_STATE.users = APP_STATE.users.filter(user => user !== optimisticUser);
                if (document.getElementById('credentialsTableBody')) renderCredentialTable();
                document.getElementById('new_role').value = payload.role;
                renderAssignCredentialFields();
                document.getElementById('new_id').value = payload.username;
                document.getElementById(payload.role === 'STUDENT' ? 'new_student_name' : 'new_full_name').value = payload.name;
                document.getElementById('new_pass').value = payload.password;
                showToast(error.message || 'Account creation could not be verified against PostgreSQL.');
            } finally {
                endAction(submitBtn, actionId);
            }
        };
    } 
    else if (type === 'STUDENTS') {
        const studentAccs = userAccounts.filter(u => (u.role_name || u.role || (u.role_id === 2 ? 'STUDENT' : '')) === 'STUDENT');
        container.innerHTML = `
            <h2 class="dashboard-title">Real-time Student Module Audit View</h2>
            <div class="table-card" style="margin-top:20px;">
                <div class="audit-search-toolbar">
                    <label class="module-search-wrap" for="studentAuditSearch">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"></circle><path d="m16 16 4 4"></path></svg>
                        <input id="studentAuditSearch" class="module-search-input" type="text" placeholder="Search user ID, roll no, name, department, CGPA, company, job, or status..." autocomplete="off">
                    </label>
                </div>
                <div class="audit-table-wrap">
                <table class="data-table audit-table">
                    <thead><tr><th>ROLL NO / USER ID</th><th>STUDENT NAME</th><th>DEPT</th><th>CGPA</th><th>APPLIED JOB DRIVES & LIVE STATUS</th></tr></thead>
                    <tbody>
                        ${studentAccs.length > 0 ? studentAccs.map(s => {
                            const sUid = String(s.user_email || s.username);
                            const sName = s.user_name || s.name || sUid;
                            const apps = applications.filter(a =>
                                String(a.student_id || a.studentId).toLowerCase() === sUid.toLowerCase()
                            );
                            const searchData = [
                                sUid,
                                s.roll_number || s.register_number || s.rollNo || s.registerNo || '',
                                sName,
                                s.dept || s.department || '',
                                s.cgpa || '',
                                ...apps.flatMap(a => [
                                    a.company || '',
                                    a.role || '',
                                    String(a.status || 'PENDING').toUpperCase()
                                ])
                            ].join(' ').toLowerCase();
                            return `
                                <tr data-audit-search="${escapeHtml(searchData)}">
                                    <td><strong>${escapeHtml(sUid)}</strong></td>
                                    <td>${escapeHtml(sName)}</td>
                                    <td>${escapeHtml(s.dept || s.department || '')}</td>
                                    <td>${escapeHtml(s.cgpa || '')}</td>
                                    <td>
                                        <div class="audit-drive-list">
                                        ${apps.length > 0 ? apps.map(a => {
                                            const status = String(a.status || 'PENDING').toUpperCase();
                                            const statusClass = status === 'SELECTED' ? 'selected' : (status === 'REJECTED' ? 'rejected' : 'pending');
                                            const company = a.company || a.recruiter_id || a.recruiterId || 'Recruiter';
                                            return `
                                                <div class="audit-drive-item">
                                                    <span class="audit-drive-name">${escapeHtml(company)} (${escapeHtml(a.role || 'Role')})</span>
                                                    <span class="audit-drive-status audit-drive-status-${statusClass}"><svg viewBox="0 0 8 8" aria-hidden="true"><circle cx="4" cy="4" r="4"/></svg>${escapeHtml(status)}</span>
                                                </div>
                                            `;
                                        }).join('') : '<span class="text-muted">No Drives Applied Yet</span>'}
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('') : '<tr><td colspan="5" style="text-align:center;">No student accounts found.</td></tr>'}
                    </tbody>
                </table>
                </div>
            </div>`;

        let auditSearchTimer;
        container.querySelector('#studentAuditSearch')?.addEventListener('input', event => {
            window.clearTimeout(auditSearchTimer);
            auditSearchTimer = window.setTimeout(() => {
                credentialPage = 1;
                const searchText = String(event.target.value || '').trim().toLowerCase();
                const rows = [...container.querySelectorAll('.audit-table tbody tr[data-audit-search]')];
                let visibleCount = 0;
                rows.forEach(row => {
                    const searchable = String(row.dataset.auditSearch || '').trim().toLowerCase();
                    const matches = !searchText || searchable.includes(searchText);
                    row.hidden = !matches;
                    if (matches) visibleCount++;
                });
                showSearchEmptyState(container.querySelector('.audit-table'), visibleCount, 5);
            }, 120);
        });
    } 
    else if (type === 'RECRUITERS') {
        const recruiterAccs = userAccounts.filter(u => (u.role_name || u.role || (u.role_id === 3 ? 'RECRUITER' : '')) === 'RECRUITER');
        container.innerHTML = `
            <h2 class="dashboard-title">Recruiter Module Real-time Stats</h2>
            <div class="table-card" style="margin-top:20px;">
                <table class="data-table">
                    <thead><tr><th>RECRUITER ID</th><th>RECRUITER NAME</th><th>POSTED JOBS COUNT</th><th>SELECTED CANDIDATES</th><th>REJECTED CANDIDATES</th></tr></thead>
                    <tbody>
                        ${recruiterAccs.length > 0 ? recruiterAccs.map(r => {
                            const recUid = String(r.user_email || r.username);
                            const recName = r.user_name || r.name || recUid;
                            const rJobs = jobs.filter(j => String(j.recruiter_id || j.recruiterId).toLowerCase() === recUid.toLowerCase());
                            const selected = applications.filter(a => String(a.recruiter_id || a.recruiterId).toLowerCase() === recUid.toLowerCase() && a.status === 'SELECTED');
                            const rejected = applications.filter(a => String(a.recruiter_id || a.recruiterId).toLowerCase() === recUid.toLowerCase() && a.status === 'REJECTED');
                            return `
                                <tr>
                                    <td><strong>${escapeHtml(recUid)}</strong></td>
                                    <td>${escapeHtml(recName)}</td>
                                    <td><strong class="table-value">${rJobs.length} Jobs Posted</strong></td>
                                    <td>${statusBadge('SELECTED', `${selected.length} Selected`)}</td>
                                    <td>${statusBadge('REJECTED', `${rejected.length} Rejected`)}</td>
                                </tr>
                            `;
                        }).join('') : '<tr><td colspan="5" style="text-align:center;">No recruiter accounts found.</td></tr>'}
                    </tbody>
                </table>
            </div>`;
    }
    else if (type === 'OFFICERS') {
        const tpoAccs = userAccounts.filter(u => (u.role_name || u.role || (u.role_id === 4 ? 'TPO_ADMIN' : '')) === 'TPO_ADMIN');
        container.innerHTML = `
            <h2 class="dashboard-title">Placement Officers (TPO Admins)</h2>
            <div class="table-card" style="margin-top:20px;">
                <table class="data-table">
                    <thead><tr><th>USER ID</th><th>OFFICER NAME</th><th>ROLE</th></tr></thead>
                    <tbody>
                        ${tpoAccs.length > 0 ? tpoAccs.map(t => {
                            const tUid = String(t.user_email || t.username);
                            const tName = t.user_name || t.name || tUid;
                            return `
                                <tr>
                                    <td><strong>${escapeHtml(tUid)}</strong></td>
                                    <td>${escapeHtml(tName)}</td>
                                    <td><strong class="role-value">TPO_ADMIN</strong></td>
                                </tr>
                            `;
                        }).join('') : '<tr><td colspan="3" style="text-align:center;">No TPO Officer accounts found in Database.</td></tr>'}
                    </tbody>
                </table>
            </div>`;
    }

    animateWorkspaceContent(container);

    if (!isRevalidation) {
        const endpoints = ['/users'];
        if (type === 'STUDENTS' || type === 'RECRUITERS') endpoints.push('/applications');
        if (type === 'RECRUITERS') endpoints.push('/jobs');
        void revalidateResources(endpoints).then(changedEndpoints => {
            if (requestId === workspaceRequestId && changedEndpoints.length) loadMgmtSubModule(type, null, true);
        }).catch(error => console.error('Unable to refresh management records from PostgreSQL:', error));
    }
};

window.deleteUserAccount = async function(button, userId) {
    const protectedUser = (APP_STATE.users || []).find(user =>
        String(user.user_email || user.username) === String(userId)
    );
    if (protectedUser &&
        (accountRole(protectedUser) === 'MANAGEMENT' || String(userId).toLowerCase() === 'admin')) {
        showToast('Admin account is protected.');
        return;
    }
    const actionId = `delete-user:${userId}`;
    if (!beginAction(button, 'Deleting...', actionId)) return;
    let previousIndex = -1;
    let previousUser = null;
    let rows = null;
    try {
        if (!confirm(`Are you sure you want to delete user account: ${userId}?`)) return;
        previousIndex = APP_STATE.users.findIndex(user => String(user.user_email || user.username) === String(userId));
        previousUser = APP_STATE.users[previousIndex];
        if (!previousUser) return;
        APP_STATE.users = APP_STATE.users.filter(user => user !== previousUser);
        invalidateResource('/users');
        rows = document.getElementById('credentialsTableBody');
        if (document.getElementById('credentialsTableBody')) renderCredentialTable();
        const result = await postToServlet('/delete-user', { userId: userId });
        if (!result || result.status !== 'SUCCESS') {
            APP_STATE.users = [...APP_STATE.users];
            APP_STATE.users.splice(Math.min(previousIndex, APP_STATE.users.length), 0, previousUser);
            if (document.getElementById('credentialsTableBody')) renderCredentialTable();
            showToast(result && result.message ? result.message : 'Unable to delete account.');
            return;
        }
        const verifiedUsers = await getFromServlet('/users', true);
        if (verifiedUsers.some(user => String(user.user_email || user.username) === String(userId))) {
            throw new Error('Account deletion was not confirmed by the PostgreSQL users table.');
        }
        APP_STATE.users = verifiedUsers;
        if (document.getElementById('credentialsTableBody')) renderCredentialTable();
    } catch (error) {
        if (previousUser && !APP_STATE.users.some(user =>
            String(user.user_email || user.username) === String(userId)
        )) {
            APP_STATE.users.splice(Math.min(previousIndex, APP_STATE.users.length), 0, previousUser);
        }
        if (document.getElementById('credentialsTableBody')) renderCredentialTable();
        showToast(error.message || 'Account deletion could not be verified against PostgreSQL.');
    } finally {
        endAction(button, actionId);
    }
};

window.logoutToMainDashboard = function() {
    workspaceRequestId++;
    sessionGeneration++;
    PlacementAPI.clearSessionCache();
    APP_STATE.currentUser = null;
    pendingRequests.clear();
    resourceErrors.clear();
    inFlightRequests.clear();
    resourceResponseRevisions.clear();
    reportedResourceRevisions.clear();
    APP_STATE.jobs = [];
    APP_STATE.applications = [];
    APP_STATE.companies = [];
    APP_STATE.students = [];
    APP_STATE.users = [];
    APP_STATE.loadedEndpoints.clear();
    APP_STATE.updatedAt = {};
    readNotificationIds.clear();
    clearedNotificationIds.clear();
    activeNotificationTab = 'ALL';
    currentUser = null;
    profileEditing = false;
    editingJobId = null;
    document.getElementById('workspaceContent').innerHTML = '';
    document.getElementById('workspaceContent').dataset.animated = 'false';
    document.getElementById('userBadge').innerHTML = '';
    document.getElementById('userIdentity').innerHTML = '';
    const appNotice = document.getElementById('appNotice');
    if (appNotice) appNotice.hidden = true;
    setWorkspaceBackVisibility(false);
    document.getElementById('portalWorkspace').style.display = 'none';
    document.getElementById('mainDashboard').style.display = '';
    document.body.classList.add('landing-view');
    syncMobileRoleNav(null);
    if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
};

window.addEventListener('placement-motion-libraries-ready', initializeMotionSystem);

function translateModalTitle() {
    const title = document.getElementById('modalTitle');
    const role = document.getElementById('selectedRole')?.value;
    if (!title || !role) return;
    const roleKeys = {
        STUDENT: 'studentPortal',
        TPO_ADMIN: 'tpoPortal',
        RECRUITER: 'recruiterPortal',
        MANAGEMENT: 'managementPortal'
    };
    const lang = document.documentElement.lang === 'ta' ? 'ta' : 'en';
    title.textContent = `${TRANSLATIONS[lang][roleKeys[role] || 'login']} ${TRANSLATIONS[lang].login}`;
}

function applyTranslations(lang) {
    const normalized = lang === 'ta' ? 'ta' : 'en';
    document.documentElement.lang = normalized;
    const dictionary = TRANSLATIONS[normalized];
    document.querySelectorAll('[data-i18n]').forEach(element => {
        const key = element.dataset.i18n;
        if (dictionary[key] !== undefined) element.textContent = dictionary[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
        const key = element.dataset.i18nPlaceholder;
        if (dictionary[key] !== undefined) element.placeholder = dictionary[key];
    });
    translateModalTitle();
    if (currentUser && typeof updateHeaderUserBadge === 'function') updateHeaderUserBadge();
}

document.documentElement.lang = 'en';

function updateLandingLiveCounts() {
    const jobs = Array.isArray(APP_STATE.jobs) ? APP_STATE.jobs : [];
    const applications = Array.isArray(APP_STATE.applications) ? APP_STATE.applications : [];
    const placed = applications.filter(application =>
        String(application.status || '').toUpperCase() === 'SELECTED'
    ).length;
    const drives = document.getElementById('landingDrivesCount');
    const placedCount = document.getElementById('landingPlacedCount');
    const studentDrives = document.getElementById('studentActiveDrives');
    if (drives) drives.textContent = String(jobs.length || 0);
    if (placedCount) placedCount.textContent = String(placed ? placed : '842+');
    if (studentDrives) studentDrives.textContent = String(jobs.length || 0);
}

void Promise.all([
    getFromServlet('/jobs'),
    getFromServlet('/applications')
]).then(updateLandingLiveCounts).catch(error => {
    console.error('Unable to load initial PostgreSQL resources:', error);
    updateLandingLiveCounts();
});

initializeMotionSystem();