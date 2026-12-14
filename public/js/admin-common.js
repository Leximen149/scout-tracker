(function () {
    function showToast(message, type = 'success') {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 4000);
    }

    function showConfirmModal({ title, message, confirmLabel = 'Confirm', confirmClass = 'btn-danger', onConfirm }) {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');

        const dialog = document.createElement('div');
        dialog.className = 'modal-dialog';

        const header = document.createElement('div');
        header.className = 'modal-header';

        const h2 = document.createElement('h2');
        h2.className = 'modal-title';
        h2.textContent = title;

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'modal-close';
        closeBtn.setAttribute('aria-label', 'Close dialog');
        closeBtn.textContent = '×';

        header.append(h2, closeBtn);

        const body = document.createElement('p');
        body.textContent = message;

        const footer = document.createElement('div');
        footer.className = 'modal-footer';

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn btn-secondary';
        cancelBtn.textContent = 'Cancel';

        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = `btn ${confirmClass}`;
        okBtn.textContent = confirmLabel;

        footer.append(cancelBtn, okBtn);
        dialog.append(header, body, footer);
        backdrop.appendChild(dialog);
        document.body.appendChild(backdrop);

        function cleanup() {
            document.removeEventListener('keydown', onKeyDown);
            backdrop.remove();
        }

        function onKeyDown(e) {
            if (e.key === 'Escape') {
                cleanup();
            }
        }

        document.addEventListener('keydown', onKeyDown);
        closeBtn.addEventListener('click', cleanup);
        cancelBtn.addEventListener('click', cleanup);
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) cleanup();
        });

        okBtn.addEventListener('click', async () => {
            okBtn.disabled = true;
            try {
                await onConfirm();
                cleanup();
            } finally {
                okBtn.disabled = false;
            }
        });

        cancelBtn.focus();
    }

    function openPasswordModal({ forced = false, onChanged }) {
        const existing = document.getElementById('password-modal-backdrop');
        if (existing) existing.remove();

        const backdrop = document.createElement('div');
        backdrop.id = 'password-modal-backdrop';
        backdrop.className = 'modal-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');

        const dialog = document.createElement('div');
        dialog.className = 'modal-dialog';

        const header = document.createElement('div');
        header.className = 'modal-header';

        const title = document.createElement('h2');
        title.className = 'modal-title';
        title.textContent = forced ? 'Change Temporary Password' : 'Change Password';
        header.appendChild(title);

        if (!forced) {
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'modal-close';
            closeBtn.setAttribute('aria-label', 'Close dialog');
            closeBtn.textContent = '×';
            closeBtn.addEventListener('click', () => backdrop.remove());
            header.appendChild(closeBtn);
        }

        const intro = document.createElement('p');
        intro.className = 'page-subtitle';
        intro.textContent = forced
            ? 'Your account uses a temporary password. You must set a new password before continuing.'
            : 'Choose a strong password of at least 8 characters.';

        const errBox = document.createElement('div');
        errBox.className = 'alert alert-error hidden';
        errBox.setAttribute('role', 'alert');

        const form = document.createElement('form');
        form.className = 'form-stack';
        form.style.marginTop = '1rem';

        function buildField(id, labelText) {
            const group = document.createElement('div');
            group.className = 'form-group';
            const label = document.createElement('label');
            label.className = 'form-label';
            label.htmlFor = id;
            label.textContent = labelText;
            const input = document.createElement('input');
            input.className = 'form-input';
            input.type = 'password';
            input.id = id;
            input.required = true;
            group.append(label, input);
            return { group, input };
        }

        const currentField = buildField('cp-current', 'Current Password');
        const newField = buildField('cp-new', 'New Password (min 8 characters)');
        const confirmField = buildField('cp-confirm', 'Confirm New Password');

        const footer = document.createElement('div');
        footer.className = 'modal-footer';

        if (!forced) {
            const cancelBtn = document.createElement('button');
            cancelBtn.type = 'button';
            cancelBtn.className = 'btn btn-secondary';
            cancelBtn.textContent = 'Cancel';
            cancelBtn.addEventListener('click', () => backdrop.remove());
            footer.appendChild(cancelBtn);
        } else {
            const logoutBtn = document.createElement('button');
            logoutBtn.type = 'button';
            logoutBtn.className = 'btn btn-secondary';
            logoutBtn.textContent = 'Log Out';
            logoutBtn.addEventListener('click', async () => {
                await fetch('/api/admin/logout', { method: 'POST' });
                window.location.href = '/login.html';
            });
            footer.appendChild(logoutBtn);
        }

        const submitBtn = document.createElement('button');
        submitBtn.type = 'submit';
        submitBtn.className = 'btn btn-primary';
        submitBtn.textContent = 'Update Password';
        footer.appendChild(submitBtn);

        form.append(currentField.group, newField.group, confirmField.group, footer);
        dialog.append(header, intro, errBox, form);
        backdrop.appendChild(dialog);
        document.body.appendChild(backdrop);

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            errBox.classList.add('hidden');

            const currentPassword = currentField.input.value;
            const newPassword = newField.input.value.trim();
            const confirmPassword = confirmField.input.value.trim();

            if (!currentPassword || !newPassword) {
                errBox.textContent = 'All password fields are required.';
                errBox.classList.remove('hidden');
                return;
            }
            if (newPassword.length < 8) {
                errBox.textContent = 'New password must be at least 8 characters.';
                errBox.classList.remove('hidden');
                return;
            }
            if (newPassword !== confirmPassword) {
                errBox.textContent = 'New password and confirmation do not match.';
                errBox.classList.remove('hidden');
                return;
            }

            submitBtn.disabled = true;
            try {
                const res = await fetch('/api/admin/change-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        current_password: currentPassword,
                        new_password: newPassword,
                    }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    errBox.textContent = data.error || 'Could not update password.';
                    errBox.classList.remove('hidden');
                    return;
                }

                backdrop.remove();
                showToast('Password updated successfully.', 'success');
                if (typeof onChanged === 'function') {
                    onChanged(data.admin);
                }
            } catch (_err) {
                errBox.textContent = 'Network error. Please try again.';
                errBox.classList.remove('hidden');
            } finally {
                submitBtn.disabled = false;
            }
        });

        currentField.input.focus();
    }

    async function initAdminShell({ onReady }) {
        const userLabel = document.getElementById('admin-user-label');
        const logoutBtn = document.getElementById('logout-btn');
        const changePwdBtn = document.getElementById('change-password-btn');

        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                await fetch('/api/admin/logout', { method: 'POST' });
                window.location.href = '/login.html';
            });
        }

        try {
            const res = await fetch('/api/admin/me');
            if (res.status === 401) {
                window.location.href = '/login.html';
                return;
            }
            if (!res.ok) {
                showToast('Failed to verify admin session.', 'error');
                return;
            }

            const data = await res.json();
            const admin = data.admin;

            if (userLabel) {
                userLabel.textContent = `${admin.full_name} (${admin.email})`;
            }

            if (changePwdBtn) {
                changePwdBtn.addEventListener('click', () => {
                    openPasswordModal({ forced: false });
                });
            }

            if (admin.must_change_password) {
                openPasswordModal({
                    forced: true,
                    onChanged: () => {
                        if (typeof onReady === 'function') {
                            onReady(data);
                        }
                    },
                });
                return;
            }

            if (typeof onReady === 'function') {
                onReady(data);
            }
        } catch (_err) {
            showToast('Network error loading admin session.', 'error');
        }
    }

    window.AdminCommon = {
        initAdminShell,
        showToast,
        showConfirmModal,
        openPasswordModal,
    };
})();
