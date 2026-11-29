/**
 * Password Reset: Step 2 (Verify OTP & Set New Password)
 */

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const emailParam = urlParams.get('email');

  const emailInput = document.getElementById('email');
  if (emailInput && emailParam) {
    emailInput.value = emailParam;
  }

  const form = document.getElementById('resetForm');
  const submitBtn = document.getElementById('submitBtn');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const email = document.getElementById('email').value.trim();
      const otp = document.getElementById('otp').value.trim();
      const newPassword = document.getElementById('newPassword').value;
      const confirmPassword = document.getElementById('confirmPassword').value;

      if (newPassword !== confirmPassword) {
        showAlert('resetAlert', 'Passwords do not match.', 'danger');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Updating Password...';

      try {
        const res = await fetch('/api/password-reset/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, otp, newPassword, confirmPassword })
        });

        const data = await res.json();

        if (!data.success) {
          showAlert('resetAlert', data.message || 'Password reset failed.', 'danger');
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<i class="fa-solid fa-key"></i> Update Password';
          return;
        }

        showAlert('resetAlert', 'Password successfully reset! Redirecting to login...', 'success');

        setTimeout(() => {
          window.location.href = 'login.html';
        }, 1500);

      } catch (error) {
        console.error('Reset password error:', error);
        showAlert('resetAlert', 'Server communication error.', 'danger');
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-key"></i> Update Password';
      }
    });
  }
});
