// used to control explore mode logic
//remains here because it also renders nav bar

const NAV_LINKS = [
    { label: 'Home', href: 'Index.html', page: 'home', icon: '🏠' },
    { label: 'K-4', href: 'K4.html', page: 'k4', icon: '🔷' },
    { label: '5-6', href: 'Grade56.html', page: 'grade56', icon: '📐' }
];

function renderNavbar() {
    const container = document.getElementById('navbar');
    if (!container) return;

    const currentPage = document.body.dataset.page || '';

    container.innerHTML = NAV_LINKS.map(link => {
        const activeClass = link.page === currentPage ? ' class="active"' : '';
        return `<a href="${link.href}"${activeClass}><span class="nav-icon">${link.icon}</span><span class="nav-label">${link.label}</span></a>`;
    }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    renderNavbar();
});