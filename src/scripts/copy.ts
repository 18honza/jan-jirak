import { links } from '../data/links';

const button = document.querySelector<HTMLButtonElement>('[data-copy]')!;
const address = document.querySelector<HTMLElement>('[data-address]')!;
const hint = document.querySelector<HTMLElement>('[data-hint]')!;
const label = button.textContent!;
let timer = 0;

button.hidden = false;
button.addEventListener('click', async () => {
  clearTimeout(timer);
  try {
    await navigator.clipboard.writeText(links.email);
    button.textContent = 'Copied';
    hint.textContent = '';
    timer = window.setTimeout(() => (button.textContent = label), 2400);
  } catch {
    getSelection()?.selectAllChildren(address);
    hint.textContent = 'Press Ctrl or Cmd + C to copy';
  }
});
