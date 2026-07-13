let voluntariosTable;

document.addEventListener('DOMContentLoaded', async() => {
    const resEstado = await fetch('../config/api.php?action=get_options&grupo=estado_voluntario');
    const estadoOptions = await resEstado.json();
    voluntariosTable = new TableManager({
        containerId: 'voluntarios-table-container',
        apiEndpoint: 'api.php',
        themeColor: 'orange',
        defaultSort: 'nome_completo',
        filters: [
            { key: 'estado', label: 'Estado', options: estadoOptions  },
            { key: 'chave_acesso', label: 'Chave', options: [{ label: 'Sim', value: '1' }, { label: 'Não', value: '0' }] }
        ],
        searchFields: [{ key: 'nome_completo', label: 'Nome' }, { key: 'email', label: 'Email' }],
        columns: [
            {
                label: 'Nome', key: 'nome_completo',
                render: (v) => `<a href="../perfilPessoa/index.html?id=${v.id}" style="text-decoration:none; color:inherit;"><strong style="color:#C86F45">${v.nome_completo}</strong></a>`
            },
            { label: 'Contacto', key: 'telemovel', render: (v) => v.telemovel || '---' },
            {
                label: 'Estado', key: 'estado',
                render: (v) => `<span class="status-active">${v.estado}</span>`
            },
            {
                label: 'Chave', key: 'chave_acesso',
                render: (v) => parseInt(v.chave_acesso) ? '✅ Sim' : '❌ Não'
            },
            { label: 'Início', key: 'data_inicio', render: (v) => v.data_inicio ? new Date(v.data_inicio).toLocaleDateString('pt-PT') : '---' }
        ],
        actions: [
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarVoluntario(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => confirmarRemoverVoluntario(id) }
        ],
        addButton: { label: "Novo Voluntário", icon: "fa-plus", onClick: () => abrirModalVoluntario() }
    });
});

async function abrirModalVoluntario(dados = null) {
    const res1 = await fetch('../config/api.php?action=get_options&grupo=estado_voluntario');
    const res2 = await fetch('../config/api.php?action=get_options&grupo=funcao_voluntario');
    const estado = await res1.json(); 
    const funcao = await res2.json(); 
    Modals.open({
        title: dados ? "Editar Voluntário" : "Novo Voluntário",
        columns: 2,
        theme: "orange",
        fields: [
            { name: "id", id: "val-pessoa-id", type: "hidden", value: dados?.id || "" },
            { type: 'section', label: 'Identificação e Contactos', icon: 'fa-user' },
            {
                name: "nome_completo", id: "search-pessoa", label: "Nome Completo",
                type: "text", required: true, fullWidth: true,
                value: dados?.nome_completo || "", placeholder: "Pesquise ou escreva um novo..."
            },
            { name: "email", id: "val-email", label: "E-mail", type: "email", value: dados?.email || "" },
            { name: "telemovel", id: "val-telemovel", label: "Telemóvel", type: "text", value: dados?.telemovel || "" },

            { type: 'section', label: 'Dados Operacionais', icon: 'fa-briefcase' },
            {
                name: "funcao", label: "Função Principal", type: "select", value: dados?.funcao || "Limpeza/Canis",
                options: funcao
            },
            {
                name: "estado", label: "Estado", type: "select", value: dados?.estado || "Novo",
                options: estado
            },
            {
                name: "chave_acesso", label: "Tem Chave?", type: "select", value: dados?.chave_acesso || "0",
                options: [{ label: 'Não', value: '0' }, { label: 'Sim', value: '1' }]
            },
            { name: "data_inicio", label: "Data de Início", type: "date", value: dados?.data_inicio || new Date().toISOString().split('T')[0] }
        ],
        onRender: () => {
            if (!dados) setupAutocompletePessoas('search-pessoa', 'val-pessoa-id', 'val-email', 'val-telemovel');
        },
        onSave: async (formData) => {
            try {
                const res = await fetch('api.php?action=save', { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    voluntariosTable.refresh();
                    Modals.showToast("Voluntário guardado com sucesso!", "success");
                } else {
                    Modals.showToast("Erro: " + result.message, "error");
                }
            } catch (e) { Modals.showToast("Erro ao processar pedido.", "error"); }
        }
    });
}

function setupAutocompletePessoas(inputId, hiddenId, emailId, telId) {
    const input = document.getElementById(inputId);
    const hidden = document.getElementById(hiddenId);
    const emailField = document.getElementById(emailId);
    const telField = document.getElementById(telId);

    let resultsDiv = document.createElement('div');
    resultsDiv.className = 'search-results-list';
    input.parentNode.style.position = 'relative';
    input.parentNode.appendChild(resultsDiv);

    input.addEventListener('input', async function () {
        if (this.value.length < 2) { resultsDiv.style.display = 'none'; hidden.value = ""; return; }
        const res = await fetch(`api.php?action=search_pessoas&q=${this.value}`);
        const pessoas = await res.json();
        resultsDiv.innerHTML = '';
        if (pessoas.length > 0) {
            pessoas.forEach(p => {
                const div = document.createElement('div');
                div.className = 'autocomplete-item';
                div.innerHTML = `<strong>${p.nome_completo}</strong><br><small>${p.email || 'Sem email'}</small>`;
                div.onmousedown = () => {
                    input.value = p.nome_completo;
                    hidden.value = p.id;
                    emailField.value = p.email || "";
                    telField.value = p.telemovel || "";
                    resultsDiv.style.display = 'none';
                };
                resultsDiv.appendChild(div);
            });
            resultsDiv.style.display = 'block';
        } else { resultsDiv.style.display = 'none'; }
    });
    input.addEventListener('blur', () => setTimeout(() => resultsDiv.style.display = 'none', 200));
}

async function editarVoluntario(id) {
    const res = await fetch(`api.php?action=get&id=${id}`);
    const v = await res.json();
    abrirModalVoluntario(v);
}

function confirmarRemoverVoluntario(id) {
    Modals.open({
        title: "Remover Voluntário?",
        size: "small",
        theme: "red",
        fields: [{ type: "info", label: "Isto removerá o estatuto de voluntário, mas manterá a pessoa no sistema." }],
        submitText: "Sim, Remover",
        onSave: async () => {
            await fetch(`api.php?action=delete&id=${id}`);
            Modals.close();
            voluntariosTable.refresh();
            Modals.showToast("Voluntário removido.");
        }
    });
}