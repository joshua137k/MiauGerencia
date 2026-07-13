let listaAnimaisGlobal = [];
let paginaAtual = 1;
const apiPadrinhos = 'api.php';
let debounceTimer;
let padrinhosTable;


document.addEventListener('DOMContentLoaded', () => {
    padrinhosTable = new TableManager({
        containerId: 'padrinhos-table-container',
        apiEndpoint: 'api.php',
        themeColor: 'teal',
        defaultSort: 'id',
        filters: [
            {
                key: 'tipo_apoio',
                label: 'Tipo de Apoio',
                options: [
                    { label: 'Total', value: 'Total' },
                    { label: 'Alimentar', value: 'Apoio Alimentar' },
                    { label: 'Saúde', value: 'Apoio Saúde' }
                ]
            }
        ],
        searchFields: [
            { key: 'padrinho_nome', label: 'Padrinho' },
            { key: 'animal_nome', label: 'Animal' }
        ],
        columns: [
            {
                label: 'Animal',
                key: 'animal_nome',
                render: (item) => `<strong>${item.animal_nome}</strong>`
            },
            { label: 'Padrinho / Madrinha', key: 'padrinho_nome', render: (item) => `<strong>${item.padrinho_nome}</strong>` },
            {
                label: 'Tipo de Apoio',
                key: 'tipo_apoio',
                render: (item) => {
                    let classe = item.tipo_apoio.includes('Alimentar') ? 'badge-food' : (item.tipo_apoio.includes('Saúde') ? 'badge-health' : 'badge-total');
                    return `<span class="badge ${classe}">${item.tipo_apoio}</span>`;
                }
            },
            
            { label: 'Valor', key: 'valor_mensal', render: (item) => item.valor_mensal > 0 ? `${item.valor_mensal} €/mês` : '---' },
            { label: 'Início', key: 'data_inicio', render: (item) => formatarData(item.data_inicio) },
            { 
                label: 'Estado', 
                key: 'estado_pagamento', 
                render: (item) => item.estado_pagamento === 'Em atraso' 
                    ? '<span class="status-badge late">Em atraso</span>' 
                    : '<span class="status-badge paid">Regularizado</span>' 
            }
        ],
        actions: [
            { icon: 'fa-money', class: 'view', onClick: (id) => registarApoioPadrinho(id) },
            { icon: 'fa-history', class: 'edit', onClick: (id) => verHistoricoPadrinho(id) },
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarPadrinho(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => confirmarEliminarPadrinho(id) }
        ],
        addButton: {
            label: "Novo Apadrinhamento",
            icon: "fa-plus",
            onClick: () => abrirModalPadrinho()
        }
    });
});




async function verHistoricoPadrinho(id) {
    try {
        const res = await fetch(`${apiPadrinhos}?action=history_payments&id=${id}`);
        const historico = await res.json();

        let tableHtml = `
            <div class="table-responsive" style="margin-top: 15px; border-radius: 8px; border: 1px solid #eee;">
                <table class="data-table" style="width: 100%; text-align: left; border-collapse: collapse;">
                    <thead>
                        <tr style="background: #f8fafc;">
                            <th style="padding: 12px; border-bottom: 2px solid #ddd;">Data</th>
                            <th style="padding: 12px; border-bottom: 2px solid #ddd;">Descrição</th>
                            <th style="padding: 12px; border-bottom: 2px solid #ddd;">Valor</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        if (historico.length === 0) {
            tableHtml += `<tr><td colspan="3" style="text-align: center; padding: 15px; color: #666;">Nenhum pagamento registado para este apadrinhamento.</td></tr>`;
        } else {
            historico.forEach(item => {
                tableHtml += `
                    <tr style="border-bottom: 1px solid #f1f5f9;">
                        <td style="padding: 12px;"><strong>${formatarData(item.data_movimento)}</strong></td>
                        <td style="padding: 12px; color: #555;">${item.descricao}</td>
                        <td style="padding: 12px; font-weight: bold; color: #82b3a4;">${item.valor} €</td>
                    </tr>
                `;
            });
        }

        tableHtml += `</tbody></table></div>`;

        Modals.open({
            title: "Histórico de Pagamentos",
            size: "large",
            theme: "teal",
            columns: 1,
            fields: [
                { type: 'info', label: tableHtml }
            ],
            submitText: "Fechar",
            onSave: () => {
                Modals.close();
            }
        });

        setTimeout(() => {
            const btnCancel = document.getElementById('btn-modal-close');
            if (btnCancel) btnCancel.style.display = 'none';
        }, 10);

    } catch (e) {
        console.error("Erro ao carregar histórico:", e);
        Modals.showToast("Erro ao carregar o histórico.", "error");
    }
}






function abrirModalPadrinho(dados = null) {
    Modals.open({
        title: dados ? "Editar Apadrinhamento" : "Novo Apadrinhamento",
        columns: 2,
        theme: "teal",
        fields: [
            { name: "id", type: "hidden", value: dados?.id || "" },
            { type: 'section', label: 'Identificação das Partes', icon: 'fa-link' },

            {
                name: "padrinho_nome", id: "search-pessoa", label: "Pesquisar Pessoa",
                type: "text", required: true, value: dados?.padrinho_nome || "",
                placeholder: "Escreva o nome da madrinha/padrinho..."
            },
            { name: "pessoa_id", id: "val-pessoa-id", type: "hidden", value: dados?.pessoa_id || "" },

            {
                name: "animal_nome", id: "search-animal", label: "Pesquisar Animal",
                type: "text", required: true, value: dados?.animal_nome || "",
                placeholder: "Qual animal será apadrinhado?"
            },
            { name: "animal_id", id: "val-animal-id", type: "hidden", value: dados?.animal_id || "" },

            { type: 'section', label: 'Condições do Apoio', icon: 'fa-hand-holding-heart' },
            {
                name: "tipo_apoio", label: "Tipo de Apoio", type: "select",
                value: dados?.tipo_apoio || "Total",
                options: [
                    { value: "Total", label: "Total" },
                    { value: "Apoio Alimentar", label: "Apoio Alimentar" },
                    { value: "Apoio Saúde", label: "Apoio Saúde" }
                ]
            },
            { name: "valor_mensal", label: "Contribuição Mensal (€)", type: "number", value: dados?.valor_mensal || "" },
            { name: "data_inicio", label: "Data de Início", type: "date", required: true, value: dados?.data_inicio || new Date().toISOString().split('T')[0] }
        ],
        onRender: () => {
            setupAutocomplete('search-pessoa', 'val-pessoa-id', 'search_people');
            setupAutocomplete('search-animal', 'val-animal-id', 'search_animals');
        },
        onSave: async (formData) => {
            if (!formData.get('pessoa_id') || !formData.get('animal_id')) {
                Modals.showToast("Deves selecionar a pessoa e o animal das listas de sugestões!", "error");
                return;
            }
            const res = await fetch(`api.php?action=save`, { method: 'POST', body: formData });
            const result = await res.json();
            if (result.status === 'success') {
                Modals.close();
                padrinhosTable.refresh();
                Modals.showToast("Apadrinhamento registado!");
            }
        }
    });
}




function confirmarEliminarPadrinho(id) {
    Modals.open({
        title: "Eliminar Padrinho?",
        size: "small",
        theme: "red",
        columns: 1,
        fields: [
            { name: "id", type: "hidden", value: id },
            { type: "info", label: "Tens a certeza? Esta ação afetará o saldo total da associação." }
        ],
        submitText: "Sim, Eliminar",
        onSave: async (formData) => {
            try {
                const res = await fetch(`${apiPadrinhos}?action=delete&id=${id}`);
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.showToast("Registo apagado.", "success");
                    Modals.close();
                    padrinhosTable.refresh();
                }
            } catch (err) { Modals.showToast("Erro ao apagar.", "error"); }
        }
    });
}

function setupAnimalSearchLogic() {
    const input = document.getElementById('animal-search-input');
    const hiddenId = document.getElementById('select-animal');
    const resultsDiv = document.createElement('div');
    resultsDiv.id = 'animal-search-results';
    resultsDiv.className = 'search-results-list';
    input.parentNode.style.position = 'relative';
    input.parentNode.appendChild(resultsDiv);

    input.addEventListener('input', function () {
        const termo = this.value.toLowerCase();
        resultsDiv.innerHTML = '';
        if (termo.length < 1) { resultsDiv.style.display = 'none'; return; }
        const filtrados = listaAnimaisGlobal.filter(a => a.nome.toLowerCase().includes(termo));
        if (filtrados.length > 0) {
            filtrados.forEach(animal => {
                const div = document.createElement('div');
                div.textContent = animal.nome;
                div.onclick = () => { input.value = animal.nome; hiddenId.value = animal.id; resultsDiv.style.display = 'none'; };
                resultsDiv.appendChild(div);
            });
            resultsDiv.style.display = 'block';
        } else { resultsDiv.style.display = 'none'; }
    });
}

function carregarAnimaisGlobal() {
    fetch(`${apiPadrinhos}?action=list_animals`)
        .then(res => res.json())
        .then(animais => { listaAnimaisGlobal = animais; });
}

async function editarPadrinho(id) {
    try {
        const res = await fetch(`${apiPadrinhos}?action=get&id=${id}`);
        const data = await res.json();
        abrirModalPadrinho(data);
    } catch (e) { Modals.showToast("Erro ao carregar dados.", "error"); }
}

async function registarApoioPadrinho(id) {
    try {
        const res = await fetch(`api.php?action=get&id=${id}`);
        const dados = await res.json();

        Modals.open({
            title: `Registar Apoio: ${dados.padrinho_nome}`,
            size: "small",
            theme: "teal",
            fields: [
                { type: 'hidden', name: 'id', value: id },
                { type: 'info', label: `Animal Apadrinhado: <strong>${dados.animal_nome}</strong>` },
                { label: "Valor do Apoio (€)", name: "valor", type: "number", min: "0.01", step: "0.01", required: true, value: dados.valor_mensal },
                { label: "Data", name: "data", type: "date", required: true, value: new Date().toISOString().split('T')[0] }
            ],
            submitText: "Registar no Balancete",
            onSave: async (formData) => {
                try {
                    const res = await fetch(`api.php?action=pay_sponsorship`, { method: 'POST', body: formData });
                    const result = await res.json();

                    if (result.status === 'success') {
                        Modals.close(); 
                        Modals.showToast("Apoio enviado para o Balancete!", "success");
                    } else {
                        Modals.showToast("Erro: " + result.message, "error");
                    }
                } catch (e) {
                    console.error("Erro na conversão da resposta:", e);
                    Modals.showToast("Erro ao processar o pagamento.", "error");
                }
            }
        });
    } catch (e) {
        console.error("Erro ao carregar dados do apadrinhamento:", e);
    }
}