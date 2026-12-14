(function () {
    const form = document.getElementById('signup-form');
    const errorBox = document.getElementById('signup-error');
    const submitBtn = document.getElementById('submit-btn');
    const emailInput = document.getElementById('college_email');
    const emailHint = document.getElementById('email-domain-hint');

    let allowedDomain = '';

    async function loadPublicConfig() {
        try {
            const res = await fetch('/api/public-config');
            if (!res.ok) return;
            const data = await res.json();
            if (data.allowedEmailDomain && !data.allowedEmailDomain.includes('[')) {
                allowedDomain = data.allowedEmailDomain;
                emailInput.placeholder = `name@${allowedDomain}`;
                emailHint.textContent = `Must end with @${allowedDomain}`;
            }
        } catch (_err) {
            // Non-blocking
        }
    }

    function showError(message, fieldName) {
        errorBox.textContent = message;
        errorBox.classList.remove('hidden');

        form.querySelectorAll('.input-error').forEach((el) => {
            el.classList.remove('input-error');
        });

        if (fieldName) {
            const fieldEl = document.getElementById(fieldName);
            if (fieldEl) {
                fieldEl.classList.add('input-error');
                fieldEl.focus();
            }
        }
    }

    function clearError() {
        errorBox.textContent = '';
        errorBox.classList.add('hidden');
        form.querySelectorAll('.input-error').forEach((el) => {
            el.classList.remove('input-error');
        });
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        clearError();

        const payload = {
            full_name: document.getElementById('full_name').value.trim(),
            college_id: document.getElementById('college_id').value.trim(),
            college_email: emailInput.value.trim(),
            phone_number: document.getElementById('phone_number').value.trim(),
        };

        if (!payload.full_name) {
            return showError('Please enter your full name.', 'full_name');
        }
        if (!payload.college_id) {
            return showError('Please enter your college ID.', 'college_id');
        }
        if (!payload.college_email) {
            return showError('Please enter your college email.', 'college_email');
        }
        if (allowedDomain && !payload.college_email.toLowerCase().endsWith(`@${allowedDomain}`)) {
            return showError(`College email must end with @${allowedDomain}.`, 'college_email');
        }
        if (!payload.phone_number) {
            return showError('Please enter your phone number.', 'phone_number');
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting...';

        try {
            const res = await fetch('/api/signup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                showError(data.error || 'Could not complete registration.', data.field);
                return;
            }

            try {
                sessionStorage.setItem(
                    'scout_signup_confirmation',
                    JSON.stringify({
                        id: data.id,
                        fullName: data.fullName || payload.full_name,
                        whatsappGroupInviteUrl: data.whatsappGroupInviteUrl || '',
                        confirmationToken: data.confirmationToken || '',
                    })
                );
            } catch (_err) {
                // Ignore storage errors
            }

            window.location.href = '/confirmation.html';
        } catch (_err) {
            showError('Network error. Please check your connection and try again.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Register';
        }
    });

    loadPublicConfig();
})();
