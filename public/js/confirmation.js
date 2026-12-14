(function () {
    const messageEl = document.getElementById('confirm-message');
    const waBtn = document.getElementById('whatsapp-join-btn');

    let signupData = null;

    try {
        const raw = sessionStorage.getItem('scout_signup_confirmation');
        if (!raw) return;

        signupData = JSON.parse(raw);
        if (signupData.fullName) {
            messageEl.textContent = `Welcome to AIU Rovers, ${signupData.fullName}! Your registration has been received.`;
        }
        if (signupData.whatsappGroupInviteUrl) {
            waBtn.href = signupData.whatsappGroupInviteUrl;
            waBtn.classList.remove('hidden');
        }
    } catch (_err) {
        // Ignore storage errors
    }

    if (waBtn) {
        waBtn.addEventListener('click', () => {
            if (!signupData || !signupData.id || !signupData.confirmationToken) {
                return;
            }

            fetch('/api/signup/joined-whatsapp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: signupData.id,
                    token: signupData.confirmationToken,
                }),
                keepalive: true,
            }).catch(() => {});
        });
    }
})();
