(() => {
  const body = document.body;
  const toggleBtn = document.getElementById('darkToggle');

  if (localStorage.getItem('theme') === 'dark') body.classList.add('dark');

  toggleBtn?.addEventListener('click', () => {
    body.classList.toggle('dark');
    localStorage.setItem('theme', body.classList.contains('dark') ? 'dark' : 'light');
  });

  // Active nav
  const current = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => {
    const href = (a.getAttribute('href') || '').split('/').pop();
    if (href === current) a.classList.add('active');
    if (location.pathname.includes('/blog/') && href === 'blogs.html') a.classList.add('active');
  });

  // Search
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const term = String(e.target.value || '').toLowerCase().trim();
      document.querySelectorAll('.blog-grid .card').forEach(card => {
        card.style.display = (card.dataset.title || '').includes(term) ? '' : 'none';
      });
    });
  }
})();