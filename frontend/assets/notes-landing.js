/* Shared site.js retains language/theme/scroll ownership. */
document.addEventListener('studio:language-change', () => {
  document.title = `${document.getElementById('personal-notes-title').textContent} — Qihang Studio`;
});
