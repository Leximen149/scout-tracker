(function () {
    const form = document.getElementById('login-form');
    const errorBox = document.getElementById('login-error');
    const loginBtn = document.getElementById('login-btn');

    async function checkAlreadyLoggedIn() {
        try {
            const res = await fetch('/api/admin/me');
            if (res.ok) {
                window.location.href = '/admin.html';
            }
        } catch (_err) {
            // Stay on login page
        }
    }

    function showError(message) {
        errorBox.textContent = message;
        errorBox.classList.remove('hidden');
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        errorBox.classList.add('hidden');

        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        if (!email || !password) {
            showError('Please enter your email and password.');
            return;
        }

        loginBtn.disabled = true;
        loginBtn.textContent = 'Signing in...';

        try {
            const res = await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                showError(data.error || 'Invalid email or password.');
                return;
            }

            window.location.href = '/admin.html';
        } catch (_err) {
            showError('Network error. Please try again.');
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Sign In';
        }
    });

    checkAlreadyLoggedIn();
})();
