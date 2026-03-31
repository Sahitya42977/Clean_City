const admin = checkAuth('admin');

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('admin-city-badge').textContent = admin.city;
    document.querySelectorAll('.admin-city-label').forEach(el => el.textContent = admin.city);
    loadComplaints();
});

function showAdminSection(section) {
    document.getElementById('complaints-section').style.display = 'none';
    document.getElementById('registerCol-section').style.display = 'none';
    document.getElementById('collectors-section').style.display = 'none';

    document.querySelectorAll('.menu-item').forEach(el => el.classList.remove('active'));
    event.target.classList.add('active');

    document.getElementById(`${section}-section`).style.display = 'block';

    if (section === 'complaints') loadComplaints();
    if (section === 'collectors') loadCollectors();
}

function loadComplaints() {
    const complaints = getDB('complaints').filter(c => c.city === admin.city);
    const tbody = document.querySelector('#admin-complaints-table tbody');
    tbody.innerHTML = '';

    if (complaints.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No complaints in your city yet.</td></tr>';
        return;
    }

    complaints.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(c => {
        let statusClass = 'pending';
        if (c.status === 'Assigned') statusClass = 'assigned';
        if (c.status === 'In Progress') statusClass = 'progress';
        if (c.status === 'Completed') statusClass = 'completed';

        let actionBtn = '-';
        if (c.status === 'Pending') {
            actionBtn = `<button class="btn btn-primary" style="padding:0.5rem 1rem; width:auto; border-radius:8px;" onclick="openAssign('${c.id}')">Assign Task</button>`;
        }

        const imgStr = c.beforeImage ? `<img src="${c.beforeImage}" style="width:60px; height:60px; object-fit:cover; border-radius:8px;">` : 'No Image';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${imgStr}</td>
            <td>
                <strong style="display:block; margin-bottom:0.2rem;">${c.location}</strong>
                <span class="text-sm text-muted">ID: #${c.id.substring(5, 10).toUpperCase()}</span>
            </td>
            <td><span class="badge ${statusClass}">${c.status}</span></td>
            <td>${actionBtn}</td>
        `;
        tbody.appendChild(tr);
    });
}

function handleRegisterCollector(e) {
    e.preventDefault();
    const name = document.getElementById('reg-col-name').value;
    const email = document.getElementById('reg-col-email').value;
    const phone = document.getElementById('reg-col-phone').value;
    const shiftStart = document.getElementById('reg-col-time-start').value;
    const shiftEnd = document.getElementById('reg-col-time-end').value;
    const pwd = document.getElementById('reg-col-pwd').value;
    const confirm = document.getElementById('reg-col-confirm').value;

    if (pwd !== confirm) return alert("Passwords do not match!");

    const collectors = getDB('collectors');
    if (collectors.find(c => c.email === email)) return alert("Email already registered!");

    const cityAccro = admin.city.substring(0, 3).toUpperCase();
    const code = `COL-${cityAccro}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newCollector = {
        id: 'col_' + generateId(),
        code,
        name,
        email,
        phone,
        city: admin.city,
        shiftStart,
        shiftEnd,
        password: pwd,
        taskStatus: 'Idle', // Can be Idle or Busy
        role: 'collector',
        createdBy: admin.email
    };

    collectors.push(newCollector);
    setDB('collectors', collectors);

    showToast(`Registered successfully! Unique Login Code: <strong>${code}</strong>`);
    e.target.reset();
}

function getSystemStatus(collector) {
    if (collector.taskStatus === 'Busy') return 'Busy';

    // Verify time status logic
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    // Parse times
    if (!collector.shiftStart || !collector.shiftEnd) return 'Offline';

    const [startH, startM] = collector.shiftStart.split(':').map(Number);
    const startMins = startH * 60 + startM;

    const [endH, endM] = collector.shiftEnd.split(':').map(Number);
    let endMins = endH * 60 + endM;

    if (endMins < startMins) {
        // Handles overnight shift (e.g. 22:00 to 06:00)
        if (currentMins >= startMins || currentMins <= endMins) return 'Available';
    } else {
        if (currentMins >= startMins && currentMins <= endMins) return 'Available';
    }

    return 'Offline';
}

function loadCollectors() {
    const collectors = getDB('collectors').filter(c => c.city === admin.city);
    const tbody = document.querySelector('#admin-collectors-table tbody');
    tbody.innerHTML = '';

    if (collectors.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No collectors registered yet.</td></tr>';
        return;
    }

    collectors.forEach(c => {
        const sysStatus = getSystemStatus(c);
        let sc = 'offline';
        if (sysStatus === 'Available') sc = 'completed';
        if (sysStatus === 'Busy') sc = 'progress';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><code style="background:#f3f4f6; padding:0.2rem 0.4rem; border-radius:4px;">${c.code}</code></td>
            <td><strong>${c.name}</strong></td>
            <td>${c.shiftStart} - ${c.shiftEnd}</td>
            <td><span class="badge ${sc}">${sysStatus}</span></td>
        `;
        tbody.appendChild(tr);
    });
}

function openAssign(compId) {
    const collectors = getDB('collectors').filter(c => c.city === admin.city);
    const select = document.getElementById('assign-collector-select');
    select.innerHTML = '<option value="">Select Collector</option>';

    let availableCount = 0;
    collectors.forEach(c => {
        if (getSystemStatus(c) === 'Available') {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = `${c.name} (${c.code})`;
            select.appendChild(opt);
            availableCount++;
        }
    });

    if (availableCount === 0) {
        alert("No AVAILABLE collectors in your city! They are either offline or busy.");
        return;
    }

    document.getElementById('assign-comp-id').value = compId;
    document.getElementById('assign-task-id').innerText = compId.substring(5, 10).toUpperCase();
    document.getElementById('assign-modal').style.display = 'flex';
}

function closeAssign() {
    document.getElementById('assign-modal').style.display = 'none';
}

function submitAssign(e) {
    e.preventDefault();
    const compId = document.getElementById('assign-comp-id').value;
    const colId = document.getElementById('assign-collector-select').value;
    const eta = document.getElementById('assign-eta').value;

    const complaints = getDB('complaints');
    const collectors = getDB('collectors');

    const complaint = complaints.find(c => c.id === compId);
    const collector = collectors.find(c => c.id === colId);

    if (complaint && collector) {
        complaint.status = 'Assigned';
        complaint.collectorAssigned = { id: collector.id, name: collector.name, code: collector.code };
        complaint.estimatedTime = eta;

        collector.taskStatus = 'Busy';

        setDB('complaints', complaints);
        setDB('collectors', collectors);

        showToast("Task dispatched with estimated time restrictions!");
        closeAssign();
        loadComplaints();
    }
}
