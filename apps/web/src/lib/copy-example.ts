export function bindCopy(button: HTMLButtonElement, getText: () => string, label: HTMLElement = button) {
  let timer: number | undefined;
  const original = label.textContent?.trim() ?? 'Copy';

  button.addEventListener('click', async () => {
    if (button.disabled) return;

    window.clearTimeout(timer);
    button.disabled = true;

    try {
      await navigator.clipboard.writeText(getText());
      label.textContent = 'Copied';
    } catch {
      label.textContent = 'Copy failed';
    } finally {
      button.disabled = false;
      timer = window.setTimeout(() => {
        label.textContent = original;
      }, 1800);
    }
  });
}
