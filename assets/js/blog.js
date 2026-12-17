(() => {
  const root = document.documentElement;
  const prefersDark = matchMedia('(prefers-color-scheme: dark)');
  let choice;
  try { choice = localStorage.getItem('blog-theme'); } catch {}
  function setTheme() {
    const dark = choice ? choice === 'dark' : prefersDark.matches;
    root.dataset.theme = dark ? 'dark' : 'light';
    const button = document.querySelector('[data-theme-toggle]');
    if (!button) return;
    button.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
    const icon = dark
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>'
      : '<path d="M20.8 14a9 9 0 0 1-10.9-10.8A9 9 0 1 0 20.8 14Z"/>';
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24">' + icon + '</svg>';
  }
  setTheme();
  prefersDark.addEventListener('change',setTheme);
  document.addEventListener('DOMContentLoaded', () => {
    const slot = document.querySelector('.utilities');
    if (!slot) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool';
    button.dataset.themeToggle = '';
    button.addEventListener('click', () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('blog-theme', choice); } catch {}
      setTheme();
    });
    slot.append(button);
    setTheme();
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  const search = document.querySelector('.catalog-tools input');
  if (!search) return;
  search.closest('label').hidden = false;
  const entries = Array.from(document.querySelectorAll('.reading-list li'));
  const count = document.querySelector('.catalog-tools [role=status]');
  const empty = document.querySelector('.no-results');
  function filter() {
    const terms = search.value.trim().toLowerCase().split(/\s+/);
    let visible = 0;
    for (const item of entries) {
      const text = item.textContent.toLowerCase();
      item.hidden = !terms.every(term => text.includes(term));
      if (!item.hidden) visible += 1;
    }
    count.textContent = visible + ' 篇';
    empty.hidden = visible > 0;
  }
  search.addEventListener('input', filter);
  window.addEventListener('pageshow', filter);
});
