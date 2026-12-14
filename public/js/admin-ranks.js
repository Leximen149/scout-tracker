(function () {
    const tbody = document.getElementById('ranks-tbody');
    const addForm = document.getElementById('add-rank-form');
    const newRankInput = document.getElementById('new-rank-name');
    const addRankBtn = document.getElementById('add-rank-btn');
    const rankError = document.getElementById('rank-error');

    const renameModal = document.getElementById('rename-modal-backdrop');
    const renameForm = document.getElementById('rename-rank-form');
    const renameIdInput = document.getElementById('rename-rank-id');
    const renameNameInput = document.getElementById('rename-rank-name');
    const renameError = document.getElementById('rename-modal-error');
    const renameCloseBtn = document.getElementById('rename-modal-close');
    const renameCancelBtn = document.getElementById('rename-cancel-btn');
    const renameSaveBtn = document.getElementById('rename-save-btn');

    let ranks = [];

    function showError(message) {
        rankError.textContent = message;
        rankError.classList.remove('hidden');
    }

    function clearError() {
        rankError.textContent = '';
        rankError.classList.add('hidden');
    }

    async function loadRanks() {
        const res = await fetch('/api/admin/ranks');
        if (res.status === 401) {
            window.location.href = '/login.html';
            return;
        }
        if (!res.ok) {
            window.AdminCommon.showToast('Could not load ranks.', 'error');
            return;
        }
        const data = await res.json();
        ranks = data.ranks || [];
        renderRanks();
    }

    async function moveRank(index, direction) {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= ranks.length) return;

        const reordered = [...ranks];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, moved);

        try {
            const res = await fetch('/api/admin/ranks/reorder', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ orderedIds: reordered.map((r) => r.id) }),
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                window.AdminCommon.showToast(errData.error || 'Could not reorder ranks.', 'error');
                return;
            }
            const data = await res.json();
            ranks = data.ranks || reordered;
            renderRanks();
            window.AdminCommon.showToast('Rank order updated.', 'success');
        } catch (_err) {
            window.AdminCommon.showToast('Network error updating rank order.', 'error');
        }
    }

    function renderRanks() {
        tbody.innerHTML = '';

        if (ranks.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 5;
            td.className = 'empty-state';
            td.textContent = 'No ranks found.';
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        ranks.forEach((rank, idx) => {
            const tr = document.createElement('tr');

            const tdOrder = document.createElement('td');
            tdOrder.className = 'mono';
            tdOrder.textContent = String(idx + 1);

            const tdName = document.createElement('td');
            tdName.textContent = rank.name;

            const tdCount = document.createElement('td');
            const countBadge = document.createElement('span');
            countBadge.className = rank.scout_count > 0 ? 'badge badge-primary' : 'badge badge-not-invited';
            countBadge.textContent = `${rank.scout_count} scout${rank.scout_count === 1 ? '' : 's'}`;
            tdCount.appendChild(countBadge);

            const tdReorder = document.createElement('td');
            const reorderWrap = document.createElement('div');
            reorderWrap.className = 'row-actions';

            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'btn btn-secondary btn-sm';
            upBtn.textContent = 'Move Up';
            upBtn.disabled = idx === 0;
            upBtn.addEventListener('click', () => moveRank(idx, -1));

            const downBtn = document.createElement('button');
            downBtn.type = 'button';
            downBtn.className = 'btn btn-secondary btn-sm';
            downBtn.textContent = 'Move Down';
            downBtn.disabled = idx === ranks.length - 1;
            downBtn.addEventListener('click', () => moveRank(idx, 1));

            reorderWrap.append(upBtn, downBtn);
            tdReorder.appendChild(reorderWrap);

            const tdActions = document.createElement('td');
            const actionsWrap = document.createElement('div');
            actionsWrap.className = 'row-actions';

            const renameBtn = document.createElement('button');
            renameBtn.type = 'button';
            renameBtn.className = 'btn btn-secondary btn-sm';
            renameBtn.textContent = 'Rename';
            renameBtn.addEventListener('click', () => openRenameModal(rank));

            const deleteBtn = document.createElement('button');
            deleteBtn.type = 'button';
            deleteBtn.className = 'btn btn-danger btn-sm';
            deleteBtn.textContent = 'Delete';
            if (rank.scout_count > 0) {
                deleteBtn.disabled = true;
                deleteBtn.title = 'Reassign scouts from this rank before deleting it';
            } else if (ranks.length <= 1) {
                deleteBtn.disabled = true;
                deleteBtn.title = 'At least one rank is required';
            }
            deleteBtn.addEventListener('click', () => {
                window.AdminCommon.showConfirmModal({
                    title: 'Delete Rank',
                    message: `Delete rank "${rank.name}"?`,
                    confirmLabel: 'Delete Rank',
                    onConfirm: async () => {
                        const res = await fetch(`/api/admin/ranks/${rank.id}`, {
                            method: 'DELETE',
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                            window.AdminCommon.showToast(data.error || 'Could not delete rank.', 'error');
                            return;
                        }
                        window.AdminCommon.showToast('Rank deleted.', 'success');
                        await loadRanks();
                    },
                });
            });

            actionsWrap.append(renameBtn, deleteBtn);
            tdActions.appendChild(actionsWrap);

            tr.append(tdOrder, tdName, tdCount, tdReorder, tdActions);
            tbody.appendChild(tr);
        });
    }

    function openRenameModal(rank) {
        renameError.classList.add('hidden');
        renameIdInput.value = String(rank.id);
        renameNameInput.value = rank.name;
        renameModal.classList.remove('hidden');
        renameNameInput.focus();
    }

    function closeRenameModal() {
        renameModal.classList.add('hidden');
    }

    renameCloseBtn.addEventListener('click', closeRenameModal);
    renameCancelBtn.addEventListener('click', closeRenameModal);
    renameModal.addEventListener('click', (e) => {
        if (e.target === renameModal) closeRenameModal();
    });

    renameForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        renameError.classList.add('hidden');

        const id = Number(renameIdInput.value);
        const name = renameNameInput.value.trim();

        if (name.length < 2) {
            renameError.textContent = 'Rank name must be at least 2 characters.';
            renameError.classList.remove('hidden');
            return;
        }

        renameSaveBtn.disabled = true;
        try {
            const res = await fetch(`/api/admin/ranks/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                renameError.textContent = data.error || 'Could not rename rank.';
                renameError.classList.remove('hidden');
                return;
            }
            closeRenameModal();
            window.AdminCommon.showToast('Rank renamed.', 'success');
            await loadRanks();
        } catch (_err) {
            renameError.textContent = 'Network error.';
            renameError.classList.remove('hidden');
        } finally {
            renameSaveBtn.disabled = false;
        }
    });

    addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearError();

        const name = newRankInput.value.trim();
        if (name.length < 2) {
            showError('Rank name must be at least 2 characters.');
            return;
        }

        addRankBtn.disabled = true;
        try {
            const res = await fetch('/api/admin/ranks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                showError(data.error || 'Could not add rank.');
                return;
            }
            newRankInput.value = '';
            window.AdminCommon.showToast(`Rank "${data.rank.name}" added.`, 'success');
            await loadRanks();
        } catch (_err) {
            showError('Network error adding rank.');
        } finally {
            addRankBtn.disabled = false;
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !renameModal.classList.contains('hidden')) {
            closeRenameModal();
        }
    });

    window.AdminCommon.initAdminShell({
        onReady: loadRanks,
    });
})();
