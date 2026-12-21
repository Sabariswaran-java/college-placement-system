const API_BASE = window.TOMCAT_URL || "http://localhost:8085/placementx-backend/api";
const APP_STATE = window.APP_STATE || (window.APP_STATE = {
    jobs: [],
    applications: [],
    companies: [],
    students: [],
    users: [],
    loadedEndpoints: new Set(),
    updatedAt: {},
    inFlightRequests: new Set()
});
const cache = new Map();
const pendingRequests = new Map();
const versions = new Map();
let sessionGeneration = 0;
const RESOURCE_KEYS = {
    '/companies': 'companies',
    '/students': 'students'
};
const CACHE_TTL = 30000;

function notifyError(message) {
    if (typeof window.showToast === 'function') window.showToast(message);
    else console.error(message);
}

function fetchResource(path) {
    if (pendingRequests.has(path)) return pendingRequests.get(path);
    const version = versions.get(path) || 0;
    const generation = sessionGeneration;
    const key = RESOURCE_KEYS[path];
    const request = fetch(`${API_BASE}${path}`)
        .then(async response => {
            if (!response.ok) throw new Error(`Server Status ${response.status}`);
            return response.json();
        })
        .then(data => {
            if (!Array.isArray(data)) throw new Error(`Invalid database response from ${path}.`);
            if (generation === sessionGeneration && version === (versions.get(path) || 0)) {
                cache.set(path, data);
                if (key) {
                    APP_STATE[key] = data;
                    APP_STATE.loadedEndpoints.add(path);
                    APP_STATE.updatedAt[path] = Date.now();
                }
            }
            return data;
        })
        .catch(error => {
            console.warn(`Unable to refresh ${path}:`, error);
            notifyError(`Unable to load ${path} from PostgreSQL.`);
            throw error;
        })
        .finally(() => {
            if (pendingRequests.get(path) === request) pendingRequests.delete(path);
        });
    pendingRequests.set(path, request);
    return request;
}

function getCached(path) {
    if (cache.has(path)) {
        if (Date.now() - (APP_STATE.updatedAt[path] || 0) > CACHE_TTL) {
            void fetchResource(path).catch(error => console.error(`Background refresh failed for ${path}:`, error));
        }
        return Promise.resolve(cache.get(path));
    }
    const key = RESOURCE_KEYS[path];
    if (key && APP_STATE.loadedEndpoints.has(path)) {
        const cachedData = APP_STATE[key];
        cache.set(path, cachedData);
        if (Date.now() - (APP_STATE.updatedAt[path] || 0) > CACHE_TTL) {
            void fetchResource(path).catch(error => console.error(`Background refresh failed for ${path}:`, error));
        }
        return Promise.resolve(cachedData);
    }
    if (pendingRequests.has(path)) return pendingRequests.get(path);
    return fetchResource(path);
}

function invalidate(path) {
    cache.delete(path);
    pendingRequests.delete(path);
    APP_STATE.loadedEndpoints.delete(path);
    versions.set(path, (versions.get(path) || 0) + 1);
}

function mutationFailed(result) {
    return !result || result.status === 'ERROR' || result.status === 'FAILED';
}

async function mutateCompany(actionId, optimisticUpdate, request, verify) {
    if (APP_STATE.inFlightRequests.has(actionId)) {
        return { status: 'ERROR', message: 'This action is already being processed.' };
    }
    APP_STATE.inFlightRequests.add(actionId);
    const previousCompanies = APP_STATE.companies;
    APP_STATE.companies = optimisticUpdate(previousCompanies);
    invalidate('/companies');
    cache.set('/companies', APP_STATE.companies);
    APP_STATE.loadedEndpoints.add('/companies');
    APP_STATE.updatedAt['/companies'] = Date.now();
    try {
        const result = await request();
        if (mutationFailed(result)) {
            APP_STATE.companies = previousCompanies;
            cache.set('/companies', previousCompanies);
            notifyError(result && result.message ? result.message : 'Unable to save company.');
            return result;
        }
        const verifiedCompanies = await fetchResource('/companies');
        if (!verify(verifiedCompanies)) throw new Error('The company update was not confirmed by PostgreSQL.');
        APP_STATE.companies = verifiedCompanies;
        cache.set('/companies', verifiedCompanies);
        return result;
    } catch (error) {
        APP_STATE.companies = previousCompanies;
        cache.set('/companies', previousCompanies);
        notifyError(error.message || 'Unable to save company.');
        return { status: 'ERROR', message: error.message || 'Unable to save company.' };
    } finally {
        APP_STATE.inFlightRequests.delete(actionId);
    }
}

export const PlacementAPI = {
    async login(data) {
        const params = new URLSearchParams({
            username: String(data.username || '').trim(),
            password: String(data.password || ''),
            role: String(data.role || data.roleType || '').trim(),
            roleType: String(data.role || data.roleType || '').trim()
        });
        try {
            const response = await fetch(`${API_BASE}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: params
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                return {
                    status: 'ERROR',
                    httpStatus: response.status,
                    kind: response.status === 403 ? 'ROLE_MISMATCH' : response.status === 401 ? 'INVALID_CREDENTIALS' : 'HTTP',
                    message: result.message || `Server Status ${response.status}`
                };
            }
            return result;
        } catch (error) {
            return {
                status: 'ERROR',
                kind: 'NETWORK',
                message: 'Cannot reach Tomcat on port 8085. Start Eclipse Tomcat or verify backend URL.'
            };
        }
    },
    clearSessionCache() {
        sessionGeneration++;
        for (const path of pendingRequests.keys()) {
            versions.set(path, (versions.get(path) || 0) + 1);
        }
        pendingRequests.clear();
        cache.clear();
    },
    async getCompanies() {
        return getCached('/companies');
    },
    async saveCompany(data) {
        const company = { ...data };
        const actionIdentity = company.id || company.companyId || company.company_name || company.name || 'new-company';
        if (!company.id && !company.companyId) company.id = `optimistic-${Date.now()}`;
        const params = new URLSearchParams(data);
        return mutateCompany(`company-save:${actionIdentity}`, companies => {
            const identity = company.id || company.companyId || company.company_name || company.name;
            const index = companies.findIndex(item =>
                String(item.id || item.companyId || item.company_name || item.name) === String(identity)
            );
            if (index < 0) return [...companies, company];
            return companies.map((item, itemIndex) => itemIndex === index ? company : item);
        }, async () => {
            const response = await fetch(`${API_BASE}/companies`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: params
            });
            const result = await response.json();
            return response.ok ? result : { status: 'ERROR', message: result.message || `Server Status ${response.status}` };
        }, companies => companies.some(saved => {
            const id = data.id || data.companyId;
            const name = data.name || data.company_name;
            return id
                ? String(saved.id || saved.companyId) === String(id)
                : String(saved.name || saved.company_name || '').toLowerCase() === String(name || '').toLowerCase();
        }));
    },
    async deleteCompany(id) {
        return mutateCompany(`company-delete:${id}`, companies =>
            companies.filter(company => String(company.id || company.companyId) !== String(id)), async () => {
            const response = await fetch(`${API_BASE}/companies?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
            const result = await response.json();
            if (!response.ok) return { status: 'ERROR', message: result.message || `Server Status ${response.status}` };
            return result;
        }, companies => !companies.some(company =>
            String(company.id || company.companyId) === String(id)
        ));
    },
    async getStudents() {
        return getCached('/students');
    },
    async getApplications() {
        return getCached('/applications');
    },
    async getRecords() {
        return getCached('/records');
    }
};
