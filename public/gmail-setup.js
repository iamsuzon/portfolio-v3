// Recheck the owner's session when navigating back to a cached admin page.
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});

for (const button of document.querySelectorAll('[data-copy]')) {
  const field = document.getElementById(button.dataset.copy);
  const label = button.textContent;
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      button.textContent = 'Copied';
    } catch {
      if (field.type === 'password') field.type = 'text';
      field.select();
      button.textContent = 'Select Copy on your device';
    }
    setTimeout(() => { button.textContent = label; }, 3000);
  });
}
