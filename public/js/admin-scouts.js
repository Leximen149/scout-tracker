(function () {
    const tbody = document.getElementById('scouts-tbody');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const exportCsvBtn = document.getElementById('export-csv-btn');
    const selectAllCheckbox = document.getElementById('select-all-checkbox');
    const bulkBar = document.getElementById('bulk-bar');
    const bulkCount = document.getElementById('bulk-count');
    const inviteWaBtn = document.getElementById('invite-wa-btn');
    const copyNumbersBtn = document.getElementById('copy-numbers-btn');
    const clearSelectionBtn = document.getElementById('clear-selection-btn');

    // Edit modal elements
    const editModal = document.getElementById('edit-modal-backdrop');
    const editForm = document.getElementById('edit-scout-form');
    const editError = document.getElementById('edit-modal-error');
    const editCloseBtn = document.getElementById('edit-modal-close');
    const editCancelBtn = document.getElementById('edit-cancel-btn');
    const editSaveBtn = document.getElementById('edit-save-btn');
    const editRankSelect = document.getElementById('edit-rank-id');

    // WhatsApp modal elements
    const waModal = document.getElementById('wa-modal-backdrop');
    const waModalClose = document.getElementById('wa-modal-close');
    const waModalDone = document.getElementById('wa-modal-done');
    const waModalSubtitle = document.getElementById('wa-modal-subtitle');
    const waMissingUrlWarn = document.getElementById('wa-missing-url-warning');
    const waLinksList = document.getElementById('wa-links-list');

    let scouts = [];
    let ranks = [];
    let selectedIds = new Set();
    let whatsappGroupInviteUrl = '';
    let searchTimer = null;

    function updateBulkBar() {
        const count = selectedIds.size;
        bulkCount.textContent = `${count} selected`;
        bulkBar.classList.toggle('hidden', count === 0);

        if (scouts.length > 0 && scouts.every((s) => selectedIds.has(s.id))) {
            selectAllCheckbox.checked = true;
            selectAllCheckbox.indeterminate = false;
        } else if (count > 0) {
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = true;
        } else {
            selectAllCheckbox.checked = false;
            selectAllCheckbox.indeterminate = false;
        }
    }

    async function loadRanks() {
        const res = await fetch('/api/admin/ranks');
        if (!res.ok) throw new Error('Failed to load ranks');
        const data = await res.json();
        ranks = data.ranks || [];

        editRankSelect.innerHTML = '';
        for (const rank of ranks) {
            const opt = document.createElement('option');
            opt.value = String(rank.id);
            opt.textContent = rank.name;
            editRankSelect.appendChild(opt);
        }
    }

    const statEls = {
        total: document.getElementById('stat-total'),
        invited: document.getElementById('stat-invited'),
        joined_last_7_days: document.getElementById('stat-new'),
        ranks: document.getElementById('stat-ranks'),
    };

    async function loadStats() {
        try {
            const res = await fetch('/api/admin/scouts/stats');
            if (!res.ok) return;
            const data = await res.json();
            const stats = data.stats || {};
            for (const [key, el] of Object.entries(statEls)) {
                if (el && Number.isFinite(stats[key])) {
                    el.textContent = stats[key].toLocaleString();
                }
            }
        } catch (_err) {
            // Stats are decorative; the table still works without them.
        }
    }

    async function loadScouts() {
        loadStats();

        const search = searchInput.value.trim();
        const url = search
            ? `/api/admin/scouts?search=${encodeURIComponent(search)}`
            : '/api/admin/scouts';

        const res = await fetch(url);
        if (res.status === 401) {
            window.location.href = '/login.html';
            return;
        }
        if (!res.ok) {
            window.AdminCommon.showToast('Could not load scouts.', 'error');
            return;
        }

        const data = await res.json();
        scouts = data.scouts || [];

        const visibleIds = new Set(scouts.map((s) => s.id));
        selectedIds = new Set([...selectedIds].filter((id) => visibleIds.has(id)));

        renderTable();
        updateBulkBar();
    }

    function renderTable() {
        tbody.innerHTML = '';

        if (scouts.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 8;
            td.className = 'empty-state';
            td.textContent = searchInput.value.trim()
                ? 'No scouts match your search.'
                : 'No scouts have registered yet.';
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        for (const scout of scouts) {
            const tr = document.createElement('tr');

            // Checkbox
            const tdCheck = document.createElement('td');
            tdCheck.className = 'checkbox-cell';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.className = 'checkbox-input';
            cb.checked = selectedIds.has(scout.id);
            cb.setAttribute('aria-label', `Select ${scout.full_name}`);
            cb.addEventListener('change', () => {
                if (cb.checked) {
                    selectedIds.add(scout.id);
                } else {
                    selectedIds.delete(scout.id);
                }
                updateBulkBar();
            });
            tdCheck.appendChild(cb);

            // Full Name
            const tdName = document.createElement('td');
            tdName.textContent = scout.full_name;

            // College Email
            const tdEmail = document.createElement('td');
            tdEmail.textContent = scout.college_email;

            // Phone Number
            const tdPhone = document.createElement('td');
            const phoneSpan = document.createElement('span');
            phoneSpan.dir = 'ltr';
            phoneSpan.className = 'mono';
            phoneSpan.textContent = scout.phone_number;
            tdPhone.appendChild(phoneSpan);

            // College ID
            const tdCollegeId = document.createElement('td');
            tdCollegeId.className = 'mono';
            tdCollegeId.textContent = scout.college_id;

            // Rank inline selector
            const tdRank = document.createElement('td');
            const rankSelect = document.createElement('select');
            rankSelect.className = 'form-select inline-rank-select';
            rankSelect.setAttribute('aria-label', `Rank for ${scout.full_name}`);
            for (const rank of ranks) {
                const opt = document.createElement('option');
                opt.value = String(rank.id);
                opt.textContent = rank.name;
                if (rank.id === scout.rank_id) {
                    opt.selected = true;
                }
                rankSelect.appendChild(opt);
            }
            rankSelect.addEventListener('change', async () => {
                const newRankId = Number(rankSelect.value);
                rankSelect.disabled = true;
                try {
                    const res = await fetch(`/api/admin/scouts/${scout.id}/rank`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ rank_id: newRankId }),
                    });
                    if (!res.ok) {
                        const errData = await res.json().catch(() => ({}));
                        window.AdminCommon.showToast(errData.error || 'Failed to update rank.', 'error');
                        rankSelect.value = String(scout.rank_id);
                        return;
                    }
                    const updatedData = await res.json();
                    scout.rank_id = updatedData.scout.rank_id;
                    scout.rank_name = updatedData.scout.rank_name;
                    window.AdminCommon.showToast(`Rank updated for ${scout.full_name}.`, 'success');
                } catch (_err) {
                    window.AdminCommon.showToast('Network error updating rank.', 'error');
                    rankSelect.value = String(scout.rank_id);
                } finally {
                    rankSelect.disabled = false;
                }
            });
            tdRank.appendChild(rankSelect);

            // WhatsApp status
            const tdWa = document.createElement('td');
            const badge = document.createElement('span');
            if (scout.whatsapp_status === 'invited') {
                badge.className = 'badge badge-invited';
                badge.textContent = 'Invited';
            } else {
                badge.className = 'badge badge-not-invited';
                badge.textContent = 'Not Invited';
            }
            tdWa.appendChild(badge);

            // Actions
            const tdActions = document.createElement('td');
            const actionsWrap = document.createElement('div');
            actionsWrap.className = 'row-actions';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'btn btn-secondary btn-sm';
            editBtn.textContent = 'View / Edit';
            editBtn.addEventListener('click', () => openEditModal(scout.id));

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-danger btn-sm';
            delBtn.textContent = 'Delete';
            delBtn.addEventListener('click', () => {
                window.AdminCommon.showConfirmModal({
                    title: 'Delete Scout',
                    message: `Are you sure you want to delete "${scout.full_name}" (${scout.college_id})? This action cannot be undone.`,
                    confirmLabel: 'Delete Scout',
                    onConfirm: async () => {
                        const res = await fetch(`/api/admin/scouts/${scout.id}`, {
                            method: 'DELETE',
                        });
                        if (!res.ok) {
                            const errData = await res.json().catch(() => ({}));
                            window.AdminCommon.showToast(errData.error || 'Could not delete scout.', 'error');
                            return;
                        }
                        selectedIds.delete(scout.id);
                        window.AdminCommon.showToast('Scout deleted.', 'success');
                        await loadScouts();
                    },
                });
            });

            actionsWrap.append(editBtn, delBtn);
            tdActions.appendChild(actionsWrap);

            tr.append(tdCheck, tdName, tdEmail, tdPhone, tdCollegeId, tdRank, tdWa, tdActions);
            tbody.appendChild(tr);
        }
    }

    async function openEditModal(scoutId) {
        editError.classList.add('hidden');
        try {
            const res = await fetch(`/api/admin/scouts/${scoutId}`);
            if (!res.ok) {
                window.AdminCommon.showToast('Could not load scout details.', 'error');
                return;
            }
            const { scout } = await res.json();

            document.getElementById('edit-id').value = String(scout.id);
            document.getElementById('edit-full-name').value = scout.full_name;
            document.getElementById('edit-college-id').value = scout.college_id;
            document.getElementById('edit-college-email').value = scout.college_email;
            document.getElementById('edit-phone-number').value = scout.phone_number;
            document.getElementById('edit-rank-id').value = String(scout.rank_id);
            document.getElementById('edit-whatsapp-status').value = scout.whatsapp_status;
            document.getElementById('edit-created-at').value = new Date(scout.created_at).toLocaleString();

            editModal.classList.remove('hidden');
            document.getElementById('edit-full-name').focus();
        } catch (_err) {
            window.AdminCommon.showToast('Network error loading scout details.', 'error');
        }
    }

    function closeEditModal() {
        editModal.classList.add('hidden');
    }

    editCloseBtn.addEventListener('click', closeEditModal);
    editCancelBtn.addEventListener('click', closeEditModal);
    editModal.addEventListener('click', (e) => {
        if (e.target === editModal) closeEditModal();
    });

    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        editError.classList.add('hidden');

        const id = Number(document.getElementById('edit-id').value);
        const payload = {
            full_name: document.getElementById('edit-full-name').value.trim(),
            college_id: document.getElementById('edit-college-id').value.trim(),
            college_email: document.getElementById('edit-college-email').value.trim(),
            phone_number: document.getElementById('edit-phone-number').value.trim(),
            rank_id: Number(document.getElementById('edit-rank-id').value),
            whatsapp_status: document.getElementById('edit-whatsapp-status').value,
        };

        editSaveBtn.disabled = true;
        editSaveBtn.textContent = 'Saving...';

        try {
            const res = await fetch(`/api/admin/scouts/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                editError.textContent = data.error || 'Could not save changes.';
                editError.classList.remove('hidden');
                return;
            }

            closeEditModal();
            window.AdminCommon.showToast('Scout details updated.', 'success');
            await loadScouts();
        } catch (_err) {
            editError.textContent = 'Network error saving scout.';
            editError.classList.remove('hidden');
        } finally {
            editSaveBtn.disabled = false;
            editSaveBtn.textContent = 'Save Changes';
        }
    });

    function buildWhatsAppUrl(scout) {
        const digits = scout.phone_number.replace(/[^\d]/g, '');
        const firstName = scout.full_name.split(/\s+/)[0] || scout.full_name;
        const message = whatsappGroupInviteUrl
            ? `Hello ${firstName}, welcome to AIU Rovers! Please join our official WhatsApp group here: ${whatsappGroupInviteUrl}`
            : `Hello ${firstName}, welcome to AIU Rovers!`;
        return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    }

    function closeWaModal() {
        waModal.classList.add('hidden');
    }

    waModalClose.addEventListener('click', closeWaModal);
    waModalDone.addEventListener('click', closeWaModal);
    waModal.addEventListener('click', (e) => {
        if (e.target === waModal) closeWaModal();
    });

    inviteWaBtn.addEventListener('click', async () => {
        const selectedScouts = scouts.filter((s) => selectedIds.has(s.id));
        if (selectedScouts.length === 0) return;

        inviteWaBtn.disabled = true;
        try {
            const res = await fetch('/api/admin/scouts/mark-invited', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: selectedScouts.map((s) => s.id) }),
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                window.AdminCommon.showToast(errData.error || 'Could not update WhatsApp status.', 'error');
                return;
            }

            await loadScouts();

            const links = selectedScouts.map((scout) => ({
                scout,
                url: buildWhatsAppUrl(scout),
            }));

            // Open directly for single selection; also show modal for multi-select so popup blockers never block links
            for (const item of links) {
                window.open(item.url, '_blank', 'noopener,noreferrer');
            }

            if (links.length > 1 || !whatsappGroupInviteUrl) {
                waLinksList.innerHTML = '';
                waModalSubtitle.textContent = `${links.length} scout(s) marked as invited. Click any link below if your browser blocked multiple tabs:`;
                waMissingUrlWarn.classList.toggle('hidden', Boolean(whatsappGroupInviteUrl));

                for (const item of links) {
                    const row = document.createElement('div');
                    row.className = 'wa-link-row';

                    const info = document.createElement('div');
                    const nameEl = document.createElement('strong');
                    nameEl.textContent = item.scout.full_name;
                    const phoneEl = document.createElement('div');
                    phoneEl.className = 'form-hint mono';
                    phoneEl.dir = 'ltr';
                    phoneEl.textContent = item.scout.phone_number;
                    info.append(nameEl, phoneEl);

                    const anchor = document.createElement('a');
                    anchor.href = item.url;
                    anchor.target = '_blank';
                    anchor.rel = 'noopener noreferrer';
                    anchor.className = 'btn btn-whatsapp btn-sm';
                    anchor.textContent = 'Open WhatsApp';

                    row.append(info, anchor);
                    waLinksList.appendChild(row);
                }

                waModal.classList.remove('hidden');
            } else {
                window.AdminCommon.showToast(`${selectedScouts[0].full_name} marked as invited.`, 'success');
            }
        } catch (_err) {
            window.AdminCommon.showToast('Network error sending WhatsApp invite.', 'error');
        } finally {
            inviteWaBtn.disabled = false;
        }
    });

    copyNumbersBtn.addEventListener('click', async () => {
        const selectedScouts = scouts.filter((s) => selectedIds.has(s.id));
        if (selectedScouts.length === 0) return;

        const text = selectedScouts.map((s) => s.phone_number).join('\n');
        try {
            await navigator.clipboard.writeText(text);
            window.AdminCommon.showToast(`Copied ${selectedScouts.length} phone number(s).`, 'success');
        } catch (_err) {
            window.AdminCommon.showToast('Could not copy to clipboard.', 'error');
        }
    });

    clearSelectionBtn.addEventListener('click', () => {
        selectedIds.clear();
        renderTable();
        updateBulkBar();
    });

    selectAllCheckbox.addEventListener('change', () => {
        if (selectAllCheckbox.checked) {
            scouts.forEach((s) => selectedIds.add(s.id));
        } else {
            selectedIds.clear();
        }
        renderTable();
        updateBulkBar();
    });

    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            loadScouts();
        }, 250);
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        loadScouts();
    });

    exportCsvBtn.addEventListener('click', () => {
        const search = searchInput.value.trim();
        const url = search
            ? `/api/admin/scouts/export?search=${encodeURIComponent(search)}`
            : '/api/admin/scouts/export';
        window.location.href = url;
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (!editModal.classList.contains('hidden')) closeEditModal();
            if (!waModal.classList.contains('hidden')) closeWaModal();
        }
    });

    window.AdminCommon.initAdminShell({
        onReady: async (sessionData) => {
            whatsappGroupInviteUrl = sessionData.whatsappGroupInviteUrl || '';
            await loadRanks();
            await loadScouts();
        },
    });
})();
