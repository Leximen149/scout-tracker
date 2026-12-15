(function () {
    const form = document.getElementById('wa-form');
    const input = document.getElementById('wa-url');
    const statusEl = document.getElementById('wa-status');
    const errorBox = document.getElementById('wa-error');
    const saveBtn = document.getElementById('wa-save-btn');
    const testBtn = document.getElementById('wa-test-btn');
    const removeBtn = document.getElementById('wa-remove-btn');
    const resetBtn = document.getElementById('wa-reset-btn');

    let current = null;

    function showError(message) {
        errorBox.textContent = message;
        errorBox.classList.remove('hidden');
        input.classList.add('input-error');
    }

    function clearError() {
        errorBox.textContent = '';
        errorBox.classList.add('hidden');
        input.classList.remove('input-error');
    }

    function badge(text, cls) {
        const el = document.createElement('span');
        el.className = `badge ${cls}`;
        el.textContent = text;
        return el;
    }

    function render(info) {
        current = info;
        input.value = info.url || '';

        statusEl.textContent = '';
        const line = document.createElement('span');

        if (!info.url) {
            statusEl.appendChild(badge('No link set', 'badge-warning'));
            line.textContent = ' New scouts will not see a "Join the WhatsApp group" button.';
        } else if (info.source === 'admin') {
            statusEl.appendChild(badge('Active', 'badge-invited'));
            const who = info.updatedBy ? ` by ${info.updatedBy}` : '';
            const when = info.updatedAt ? ` on ${new Date(info.updatedAt).toLocaleString()}` : '';
            line.textContent = ` Last changed${who}${when}.`;
        } else {
            statusEl.appendChild(badge('Server default', 'badge-primary'));
            line.textContent = ' Using the link from the server settings. Save a link here to override it.';
        }
        statusEl.appendChild(line);

        testBtn.classList.toggle('hidden', !info.url);
        testBtn.href = info.url || '#';
        removeBtn.classList.toggle('hidden', !info.url);
        resetBtn.classList.toggle('hidden', !(info.source === 'admin' && info.environmentDefault));
    }

    async function request(method, body) {
        const res = await fetch('/api/admin/settings/whatsapp', {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined,
        });
        if (res.status === 401) {
            window.location.href = '/login.html';
            return null;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || 'Something went wrong. Please try again.');
        }
        return data.whatsapp;
    }

    async function load() {
        try {
            const info = await request('GET');
            if (info) render(info);
        } catch (err) {
            statusEl.textContent = '';
            showError(err.message);
        }
    }

    async function save(url, successMessage) {
        clearError();
        saveBtn.disabled = true;
        try {
            const info = await request('PUT', { url });
            if (info) {
                render(info);
                window.AdminCommon.showToast(successMessage, 'success');
            }
        } catch (err) {
            showError(err.message);
        } finally {
            saveBtn.disabled = false;
        }
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const url = input.value.trim();
        if (!url) {
            showError('Paste the group invite link first, or use "Remove link" to turn the button off.');
            input.focus();
            return;
        }
        save(url, 'WhatsApp link saved. New scouts will see it right away.');
    });

    input.addEventListener('input', clearError);

    removeBtn.addEventListener('click', () => {
        window.AdminCommon.showConfirmModal({
            title: 'Remove WhatsApp link?',
            message: 'New scouts will no longer see a "Join the WhatsApp group" button after registering.',
            confirmLabel: 'Remove link',
            onConfirm: () => save('', 'WhatsApp link removed.'),
        });
    });

    resetBtn.addEventListener('click', async () => {
        clearError();
        try {
            const info = await request('DELETE');
            if (info) {
                render(info);
                window.AdminCommon.showToast('Now using the server default link.', 'success');
            }
        } catch (err) {
            showError(err.message);
        }
    });

    window.AdminCommon.initAdminShell({
        onReady: () => load(),
    });

    // Keep the "unsaved" state obvious: the Test button always opens the saved link
    testBtn.addEventListener('click', (e) => {
        if (!current || !current.url) e.preventDefault();
    });
})();
