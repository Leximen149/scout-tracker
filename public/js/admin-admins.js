(function () {
    const tbody = document.getElementById('admins-tbody');
    const addForm = document.getElementById('add-admin-form');
    const nameInput = document.getElementById('admin-full-name');
    const emailInput = document.getElementById('admin-email');
    const addBtn = document.getElementById('add-admin-btn');
    const adminError = document.getElementById('admin-error');

    const tempPwdModal = document.getElementById('temp-pwd-modal-backdrop');
    const tempPwdClose = document.getElementById('temp-pwd-close');
    const tempPwdDone = document.getElementById('temp-pwd-done');
    const copyCredsBtn = document.getElementById('copy-creds-btn');
    const createdEmailEl = document.getElementById('created-admin-email');
    const createdPwdEl = document.getElementById('created-admin-pwd');

    let admins = [];
    let currentAdminId = null;

    function showError(message) {
        adminError.textContent = message;
        adminError.classList.remove('hidden');
    }

    function clearError() {
        adminError.textContent = '';
        adminError.classList.add('hidden');
    }

    async function loadAdmins() {
        const res = await fetch('/api/admin/admins');
        if (res.status === 401) {
            window.location.href = '/login.html';
            return;
        }
        if (!res.ok) {
            window.AdminCommon.showToast('Could not load admins.', 'error');
            return;
        }
        const data = await res.json();
        admins = data.admins || [];
        currentAdminId = data.currentAdminId;
        renderAdmins();
    }

    function renderAdmins() {
        tbody.innerHTML = '';

        if (admins.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 5;
            td.className = 'empty-state';
            td.textContent = 'No admins found.';
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        for (const admin of admins) {
            const tr = document.createElement('tr');
            const isSelf = admin.id === currentAdminId;
            const isLast = admins.length <= 1;

            const tdName = document.createElement('td');
            tdName.textContent = admin.full_name;
            if (isSelf) {
                const youBadge = document.createElement('span');
                youBadge.className = 'badge badge-primary';
                youBadge.style.marginInlineStart = '0.5rem';
                youBadge.textContent = 'You';
                tdName.appendChild(youBadge);
            }

            const tdEmail = document.createElement('td');
            tdEmail.textContent = admin.email;

            const tdStatus = document.createElement('td');
            const statusBadge = document.createElement('span');
            if (admin.must_change_password) {
                statusBadge.className = 'badge badge-warning';
                statusBadge.textContent = 'Must change at login';
            } else {
                statusBadge.className = 'badge badge-invited';
                statusBadge.textContent = 'Active';
            }
            tdStatus.appendChild(statusBadge);

            const tdCreated = document.createElement('td');
            tdCreated.textContent = new Date(admin.created_at).toLocaleDateString();

            const tdActions = document.createElement('td');
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-danger btn-sm';
            delBtn.textContent = 'Delete';

            if (isSelf) {
                delBtn.disabled = true;
                delBtn.title = 'You cannot delete your own account';
            } else if (isLast) {
                delBtn.disabled = true;
                delBtn.title = 'Cannot delete the last admin';
            }

            delBtn.addEventListener('click', () => {
                window.AdminCommon.showConfirmModal({
                    title: 'Delete Admin',
                    message: `Remove admin access for "${admin.full_name}" (${admin.email})?`,
                    confirmLabel: 'Delete Admin',
                    onConfirm: async () => {
                        const res = await fetch(`/api/admin/admins/${admin.id}`, {
                            method: 'DELETE',
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                            window.AdminCommon.showToast(data.error || 'Could not delete admin.', 'error');
                            return;
                        }
                        window.AdminCommon.showToast('Admin deleted.', 'success');
                        await loadAdmins();
                    },
                });
            });

            tdActions.appendChild(delBtn);
            tr.append(tdName, tdEmail, tdStatus, tdCreated, tdActions);
            tbody.appendChild(tr);
        }
    }

    function closeTempPwdModal() {
        tempPwdModal.classList.add('hidden');
        createdEmailEl.textContent = '';
        createdPwdEl.textContent = '';
    }

    tempPwdClose.addEventListener('click', closeTempPwdModal);
    tempPwdDone.addEventListener('click', closeTempPwdModal);
    tempPwdModal.addEventListener('click', (e) => {
        if (e.target === tempPwdModal) closeTempPwdModal();
    });

    copyCredsBtn.addEventListener('click', async () => {
        const text = `Email: ${createdEmailEl.textContent}\nTemporary Password: ${createdPwdEl.textContent}`;
        try {
            await navigator.clipboard.writeText(text);
            window.AdminCommon.showToast('Credentials copied to clipboard.', 'success');
        } catch (_err) {
            window.AdminCommon.showToast('Could not copy to clipboard.', 'error');
        }
    });

    addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const full_name = nameInput.value.trim();
        const email = emailInput.value.trim();

        if (!full_name || !email) {
            showError('Full name and email are required.');
            return;
        }

        addBtn.disabled = true;
        try {
            const res = await fetch('/api/admin/admins', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ full_name, email }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                showError(data.error || 'Could not add admin.');
                return;
            }

            nameInput.value = '';
            emailInput.value = '';

            createdEmailEl.textContent = data.admin.email;
            createdPwdEl.textContent = data.temporaryPassword;
            tempPwdModal.classList.remove('hidden');

            await loadAdmins();
        } catch (_err) {
            showError('Network error creating admin.');
        } finally {
            addBtn.disabled = false;
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !tempPwdModal.classList.contains('hidden')) {
            closeTempPwdModal();
        }
    });

    window.AdminCommon.initAdminShell({
        onReady: loadAdmins,
    });
})();
