
function formatarData(dataSql) {
    if (!dataSql || dataSql === '0000-00-00' || dataSql === '') return '---';
    const partes = dataSql.split(' ')[0].split('-');
    if (partes.length !== 3) return dataSql;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function calcularIdade(dataNascimento) {
    if (!dataNascimento || dataNascimento === '0000-00-00') return '-';
    const hoje = new Date();
    const nascimento = new Date(dataNascimento);
    let anos = hoje.getFullYear() - nascimento.getFullYear();
    let meses = hoje.getMonth() - nascimento.getMonth();
    if (meses < 0 || (meses === 0 && hoje.getDate() < nascimento.getDate())) {
        anos--;
        meses += 12;
    }
    if (anos > 0) return anos === 1 ? '1 ano' : `${anos} anos`;
    return meses === 1 ? '1 mês' : `${meses} meses`;
}


function setupAutocomplete(inputId, hiddenId, apiUrl, action, labelKey = 'nome', onSelectCallback = null) {
    const input  = document.getElementById(inputId);
    const hidden = document.getElementById(hiddenId);
    if (!input) return;

    let resultsDiv = document.getElementById(inputId + '-results');
    if (!resultsDiv) {
        resultsDiv = document.createElement('div');
        resultsDiv.id        = inputId + '-results';
        resultsDiv.className = 'search-results-list';
        input.parentNode.style.position = 'relative';
        input.parentNode.appendChild(resultsDiv);
    }

    input.addEventListener('input', async function () {
        const query = this.value.trim();
        if (query.length === 0) {
            if (hidden) hidden.value = '';
            resultsDiv.style.display = 'none';
            return;
        }
        if (query.length < 2) return;

        try {
            const res  = await fetch(`${apiUrl}?action=${action}&q=${encodeURIComponent(query)}`);
            const data = await res.json();
            resultsDiv.innerHTML = '';

            const lista = Array.isArray(data) ? data : (data.items || []);

            if (lista.length > 0) {
                lista.forEach(item => {
                    const div       = document.createElement('div');
                    div.className   = 'autocomplete-item';
                    const texto     = item[labelKey] || item.nome_completo || item.nome || '';
                    const sub       = item.email ? `<br><small>${item.email}</small>` : '';
                    div.innerHTML   = `<strong>${texto}</strong>${sub}`;
                    
                    div.onmousedown = (e) => {
                        e.preventDefault();
                        input.value  = texto;
                        if (hidden) hidden.value = item.id;
                        resultsDiv.style.display = 'none';
                        
                        if (onSelectCallback) onSelectCallback(item);
                    };
                    resultsDiv.appendChild(div);
                });
                resultsDiv.style.display = 'block';
            } else {
                resultsDiv.style.display = 'none';
            }
        } catch (e) {
            console.error('Autocomplete error:', e);
        }
    });

    input.addEventListener('blur', () => {
        setTimeout(() => { resultsDiv.style.display = 'none'; }, 250);
    });
}

(function injectAutocompleteStyles() {
    if (document.getElementById('autocomplete-styles')) return;
    const style = document.createElement('style');
    style.id = 'autocomplete-styles';
    style.textContent = `
        .search-results-list{
            position:absolute;top:100%;left:0;right:0;
            background:#fff;border:1px solid #ddd;border-radius:12px;
            max-height:220px;overflow-y:auto;z-index:10005;
            box-shadow:0 8px 20px rgba(0,0,0,.15);display:none;
        }
        .autocomplete-item{
            padding:11px 15px;cursor:pointer;
            border-bottom:1px solid #f5f5f5;font-size:.9rem;transition:background .2s;
        }
        .autocomplete-item:hover{background:#eef7f5;color:#82b3a4;}
        .autocomplete-item:last-child{border-bottom:none;}
    `;
    document.head.appendChild(style);
})();