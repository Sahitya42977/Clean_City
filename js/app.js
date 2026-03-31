const INIT_ADMINS = [
    { email: "admin.hyd@local.com", password: "Admin@123", regNo: "HYD001", city: "Hyderabad", role: "admin", name: "Admin Hyderabad" },
    { email: "admin.blr@local.com", password: "Admin@123", regNo: "BLR001", city: "Bangalore", role: "admin", name: "Admin Bangalore" },
    { email: "admin.che@local.com", password: "Admin@123", regNo: "CHE001", city: "Chennai", role: "admin", name: "Admin Chennai" },
    { email: "admin.mum@local.com", password: "Admin@123", regNo: "MUM001", city: "Mumbai", role: "admin", name: "Admin Mumbai" },
    { email: "admin.del@local.com", password: "Admin@123", regNo: "DEL001", city: "Delhi", role: "admin", name: "Admin Delhi" }
];

const CITIES = ["Hyderabad", "Bangalore", "Chennai", "Mumbai", "Delhi"];

function initDB() {
    if (!localStorage.getItem('admins')) localStorage.setItem('admins', JSON.stringify(INIT_ADMINS));
    if (!localStorage.getItem('users')) localStorage.setItem('users', JSON.stringify([]));
    if (!localStorage.getItem('collectors')) localStorage.setItem('collectors', JSON.stringify([]));
    if (!localStorage.getItem('complaints')) localStorage.setItem('complaints', JSON.stringify([]));
    if (!localStorage.getItem('feedback')) localStorage.setItem('feedback', JSON.stringify([]));
}

function getDB(key) { return JSON.parse(localStorage.getItem(key)) || []; }
function setDB(key, data) { localStorage.setItem(key, JSON.stringify(data)); }
function getCurrentUser() { return JSON.parse(localStorage.getItem('currentUser')); }
function setCurrentUser(user) { localStorage.setItem('currentUser', JSON.stringify(user)); }
function logout() { localStorage.removeItem('currentUser'); window.location.href = 'index.html'; }

function checkAuth(role) {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'index.html';
        return null;
    }
    if (role && user.role !== role) {
        if (user.role === 'admin') window.location.href = 'admin.html';
        else if (user.role === 'collector') window.location.href = 'collector.html';
        else window.location.href = 'user.html';
        return null;
    }
    return user;
}

function showToast(message) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `✨ <span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

function generateId() { return Math.random().toString(36).substr(2, 9); }

// Camera Utility Functions
let currentStream = null;
async function startCamera(videoElementId) {
    const video = document.getElementById(videoElementId);
    try {
        currentStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        video.srcObject = currentStream;
        await video.play();
        return true;
    } catch (err) {
        console.error("Camera error:", err);
        alert("Camera access denied or unavailable.");
        return false;
    }
}

function stopCamera() {
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
}

function captureSnapshot(videoElementId) {
    const video = document.getElementById(videoElementId);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    return canvas.toDataURL('image/png'); // returns base64
}

// Format date elegantly
function formatDate(isoString) {
    const d = new Date(isoString);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

initDB();

document.addEventListener('DOMContentLoaded', () => {
    const userNameEl = document.getElementById('topbar-username');
    if (userNameEl) {
        const u = getCurrentUser();
        if (u) userNameEl.textContent = u.name || u.email;
    }
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', (e) => { e.preventDefault(); logout(); });

    document.querySelectorAll('.city-select').forEach(select => {
        if (select.children.length <= 1) {
            CITIES.forEach(city => {
                const opt = document.createElement('option');
                opt.value = city;
                opt.textContent = city;
                select.appendChild(opt);
            });
        }
    });
});
