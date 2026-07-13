function loadHTML(elementId, fileName) {
    fetch(fileName)
    .then(response => response.text())
    .then(data => {
        const container = document.getElementById(elementId);
        container.innerHTML = data;

        const scripts = container.querySelectorAll('script');
        scripts.forEach(script => {
            const newScript = document.createElement('script');
            if (script.src) {
                newScript.src = script.src;
            } else {
                newScript.textContent = script.textContent;
            }
            document.body.appendChild(newScript); 
            document.body.removeChild(newScript); 
        });
    })
    .catch(error => console.error("Erro ao carregar o HTML:", error));
}

function toggleUserMenu(event) {
    event.stopPropagation();
    const dropdown = document.getElementById('user-dropdown');
    const container = document.getElementById('profileContainer');
    
    dropdown.classList.toggle('show');
    container.classList.toggle('active');
}

document.addEventListener('click', function(event) {
    const dropdown = document.getElementById('user-dropdown');
    const container = document.getElementById('profileContainer');
    
    if (dropdown && !container.contains(event.target)) {
        dropdown.classList.remove('show');
        container.classList.remove('active');
    }
});

async function fazerLogout() {
    try {
        const response = await fetch('/miau/versao1/login/api.php?action=logout');
        window.location.href = '/miau/versao1/login/';
    } catch (error) {
        window.location.href = '/miau/versao1/login/';
    }
}


const originalFetch = window.fetch;
window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    
    if (response.status === 401) {
        console.warn("Acesso negado. Redirecionando para login...");
        window.location.href = '/miau/versao1/login/';
    }
    
    return response;
};

(async function initAuth() {
    if (!window.location.pathname.includes('/login/')) {
        fetch('/miau/versao1/api.php'); 
    }
})();

loadHTML('header', '/miau/versao1/static/html/header.html');
loadHTML('footer', '/miau/versao1/static/html/footer.html');