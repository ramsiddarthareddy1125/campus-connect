/**
 * Password Reset: Step 1 (Request OTP)
 */

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('forgotForm');
  const submitBtn = document.getElementById('submitBtn');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const email = document.getElementById('email').value.trim();

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Dispatching Code...';

      try {
        const res = await fetch('/api/password-reset/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });

        const data = await res.json();

        if (!data.success) {
          showAlert('forgotAlert', data.message || 'Unable to process reset request.', 'danger');
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Verification Code';
          return;
        }

        showAlert('forgotAlert', 'Verification OTP sent! Redirecting to password reset...', 'success');

        setTimeout(() => {
          window.location.href = `reset-password.html?email=${encodeURIComponent(email)}`;
        }, 1200);

      } catch (error) {
        console.error('Forgot password error:', error);
        showAlert('forgotAlert', 'Server communication failure.', 'danger');
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Verification Code';
      }
    });
  }
});
