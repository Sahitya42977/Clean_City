const collector = checkAuth('collector');

document.addEventListener('DOMContentLoaded', () => {
    updateBadge();

    // Re-check status every minute
    setInterval(updateBadge, 60000);

    loadTasks();
    loadReviews();
});

function getSystemStatus(col) {
    if (col.taskStatus === 'Busy') return 'Busy';

    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    if (!col.shiftStart || !col.shiftEnd) return 'Offline';

    const [startH, startM] = col.shiftStart.split(':').map(Number);
    const startMins = startH * 60 + startM;
    const [endH, endM] = col.shiftEnd.split(':').map(Number);
    let endMins = endH * 60 + endM;

    if (endMins < startMins) {
        if (currentMins >= startMins || currentMins <= endMins) return 'Available';
    } else {
        if (currentMins >= startMins && currentMins <= endMins) return 'Available';
    }
    return 'Offline';
}

function showColSection(section) {
    document.getElementById('tasks-section').style.display = 'none';
    document.getElementById('reviews-section').style.display = 'none';

    document.querySelectorAll('.menu-item').forEach(el => el.classList.remove('active'));
    event.target.classList.add('active');

    document.getElementById(`${section}-section`).style.display = 'block';

    if (section === 'tasks') loadTasks();
    if (section === 'reviews') loadReviews();
}

function updateBadge() {
    const collectors = getDB('collectors');
    const me = collectors.find(c => c.id === collector.id);
    if (me) {
        const sysStatus = getSystemStatus(me);
        const span = document.getElementById('col-status-badge');
        span.textContent = sysStatus;

        let sc = 'offline';
        if (sysStatus === 'Available') sc = 'completed';
        if (sysStatus === 'Busy') sc = 'progress';
        span.className = `badge ${sc}`;
    }
}

function loadTasks() {
    const complaints = getDB('complaints').filter(c =>
        c.collectorAssigned &&
        c.collectorAssigned.id === collector.id &&
        (c.status === 'Assigned' || c.status === 'In Progress')
    );

    const container = document.getElementById('tasks-container');
    container.innerHTML = '';

    if (complaints.length === 0) {
        container.innerHTML = '<div class="card text-center text-muted">No active tasks assigned. Take a break!</div>';
        return;
    }

    complaints.forEach(c => {
        let actionBtn = '';
        if (c.status === 'Assigned') {
            actionBtn = `<button class="btn btn-primary" style="background:var(--status-progress); width:auto;" onclick="markInProgress('${c.id}')">🚚 Start Work (Mark In Progress)</button>`;
        } else if (c.status === 'In Progress') {
            actionBtn = `<button class="btn btn-primary" style="background:var(--status-completed); width:auto;" onclick="openCompleteModal('${c.id}')">✅ Finish Work (Capture Photo)</button>`;
        }

        const div = document.createElement('div');
        div.style.border = '1px solid var(--border-light)';
        div.style.padding = '1.5rem';
        div.style.borderRadius = 'var(--radius)';
        div.style.background = '#f9fafb';
        div.style.display = 'flex';
        div.style.flexDirection = 'column';
        div.style.gap = '1rem';

        div.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <h4 style="margin-bottom:0.5rem; color:var(--text-dark)">Task ID: #${c.id.substring(5, 10).toUpperCase()}</h4>
                    <p class="text-sm">📍 <strong>Location:</strong> ${c.location}</p>
                    <p class="text-sm">📝 <strong>Description:</strong> ${c.description}</p>
                    <p class="text-sm" style="color:var(--primary-dark)">⏳ <strong>Estimated Completion Needed:</strong> ${c.estimatedTime || 'N/A'}</p>
                </div>
                <span class="badge ${c.status === 'Assigned' ? 'assigned' : 'progress'}">${c.status}</span>
            </div>
            
            <div style="margin-top:0.5rem;">
                <p class="text-sm text-muted" style="margin-bottom: 0.5rem;">Reported Live Image:</p>
                <img src="${c.beforeImage}" style="width:100%; max-width:300px; height:auto; object-fit:cover; border-radius:12px; border:2px solid var(--border-light);">
            </div>

            <div style="margin-top:0.5rem;">
                ${actionBtn}
            </div>
        `;
        container.appendChild(div);
    });
}

function loadReviews() {
    const feedbacks = getDB('feedback').filter(f => f.collectorId === collector.id);
    const container = document.getElementById('reviews-container');
    container.innerHTML = '';

    if (feedbacks.length === 0) {
        container.innerHTML = '<div class="card text-center text-muted">No reviews received yet.</div>';
        return;
    }

    feedbacks.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(f => {
        let stars = '';
        for (let i = 0; i < f.rating; i++) stars += '⭐';

        const reviewEl = document.createElement('div');
        reviewEl.style.border = '1px solid var(--border-light)';
        reviewEl.style.padding = '1.5rem';
        reviewEl.style.borderRadius = 'var(--radius)';
        reviewEl.style.background = '#ffffff';

        reviewEl.innerHTML = `
            <div style="display:flex; justify-content:space-between;">
                <strong>Task #${f.complaintId.substring(5, 10).toUpperCase()}</strong>
                <span class="text-sm text-muted">${formatDate(f.date)}</span>
            </div>
            <div style="margin: 0.5rem 0;">${stars}</div>
            <p style="color:var(--text-dark);">"${f.comment}"</p>
        `;
        container.appendChild(reviewEl);
    });
}

function markInProgress(compId) {
    const complaints = getDB('complaints');
    const c = complaints.find(c => c.id === compId);
    if (c) {
        c.status = 'In Progress';
        setDB('complaints', complaints);
        showToast("Task status updated. On your way!");
        loadTasks();
    }
}

async function initColCam() {
    document.getElementById('col-video-preview').style.display = 'none';
    document.getElementById('col-video-stream').style.display = 'block';
    const success = await startCamera('col-video-stream');
    if (success) {
        document.getElementById('col-start-cam-btn').style.display = 'none';
        document.getElementById('col-capture-cam-btn').style.display = 'inline-block';
        document.getElementById('col-retake-cam-btn').style.display = 'none';
    }
}

function takeColPhoto() {
    const base64 = captureSnapshot('col-video-stream');
    document.getElementById('col-captured-image-base64').value = base64;

    stopCamera();

    const preview = document.getElementById('col-video-preview');
    preview.src = base64;
    preview.style.display = 'block';
    document.getElementById('col-video-stream').style.display = 'none';

    document.getElementById('col-capture-cam-btn').style.display = 'none';
    document.getElementById('col-retake-cam-btn').style.display = 'inline-block';
}

function retakeColPhoto() {
    initColCam();
}

function openCompleteModal(compId) {
    document.getElementById('complete-comp-id').value = compId;
    document.getElementById('complete-modal').style.display = 'flex';
}

function closeCompleteModal() {
    stopCamera();
    document.getElementById('complete-modal').style.display = 'none';
}

async function submitTaskComplete(e) {
    e.preventDefault();
    const compId = document.getElementById('complete-comp-id').value;
    const imgBase64 = document.getElementById('col-captured-image-base64').value;

    if (!imgBase64) return alert("You must capture an 'after' photo.");

    const complaints = getDB('complaints');
    const collectors = getDB('collectors');

    const c = complaints.find(c => c.id === compId);
    const col = collectors.find(c => c.id === collector.id);

    if (c && col) {
        c.status = 'Completed';
        c.afterImage = imgBase64;

        col.taskStatus = 'Idle'; // Allow time-base checking again

        setDB('complaints', complaints);
        setDB('collectors', collectors);

        showToast("Great job! Task marked as Completed.");
        e.target.reset();
        closeCompleteModal();
        updateBadge();
        loadTasks();
    }
}
