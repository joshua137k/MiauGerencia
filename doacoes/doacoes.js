let paginaAtual = 1;
const apiURL = 'api.php';
let timeoutPesquisa;
let doacaoTable;

document.addEventListener('DOMContentLoaded', () => {
    doacaoTable = new TableManager({
        containerId: 'tabela-doacoes-container',
        apiEndpoint: 'api.php',
        themeColor: 'orange',
        defaultSort: 'data_doacao',
        filters: [
            { key: 'tipo', label: 'Tipo de Doação', options: [{ label: 'Monetária', value: 'Monetária' }, { label: 'Bens Materiais', value: 'Bens' }] },
            { key: 'estado', label: 'Estado', options: [{ label: 'Recebido', value: 'Recebido' }, { label: 'Pendente', value: 'Pendente' }] }
        ],
        searchFields: [
            { key: 'doador', label: 'Doador' },
            { key: 'descricao_valor', label: 'Descrição / Valor' }
        ],
        addButton: {
            label: "Nova Doação",
            icon: "fa-plus",
            onClick: () => abrirModalDoacao()
        },
        columns: [
            { label: 'Data', key: 'data_doacao', sortable: true, render: (d) => formatarData(d.data_doacao) },
            { label: 'Doador', key: 'pessoa_nome', render: (d) => `<strong>${d.pessoa_nome || d.doador_nome_manual || 'Anónimo'}</strong>` },
            { label: 'Tipo', key: 'tipo' },
            { label: 'Descrição / Valor', key: 'descricao_valor', render: (d) => d.tipo === 'Monetária' ? `${d.descricao_valor} €` : d.descricao_valor },
            { label: 'Estado', key: 'estado', render: (d) => {
                const statusClass = d.estado === 'Recebido' ? 'stock-status-ok' : 'stock-status-low';
                return `<span class="stock-status ${statusClass}">${d.estado}</span>`;
            }}
        ],
        actions: [
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarDoacao(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => prepararEliminarDoacao(id) }
        ]
    });
});

function abrirModalDoacao(dados = null) {
    Modals.open({
        title: dados ? "Editar Doação" : "Nova Doação",
        columns: 2,
        theme: "orange",
        fields: [
            { type: 'hidden', name: 'id', value: dados?.id || '' },
            { type: 'section', label: 'Doador', icon: 'fa-user' },
            { label: "Pesquisar Doador Registado", name: "pessoa_nome", id: "search-pessoa", type: "text", placeholder: "Escreva o nome...", value: dados?.pessoa_nome || '' },
            { name: "pessoa_id", id: "val-pessoa-id", type: "hidden", value: dados?.pessoa_id || '' },
            { label: "Ou Nome Manual (se não registado)", name: "doador_nome_manual", type: "text", placeholder: "Ex: Anónimo, Empresa X", value: dados?.doador_nome_manual || '' },
            { type: 'section', label: 'Detalhes da Doação', icon: 'fa-gift' },
            { label: "Data", name: "data_doacao", type: "date", required: true, value: dados?.data_doacao || new Date().toISOString().split('T')[0] },
            { label: "Tipo", name: "tipo", type: "select", value: dados?.tipo || 'Monetária', options: [{ label: 'Monetária', value: 'Monetária' }, { label: 'Bens Materiais', value: 'Bens' }] },
            { label: "Valor (€) ou Descrição dos Bens", name: "descricao_valor", type: "text", required: true, placeholder: "Ex: 50.00 ou 2 Sacos Ração", value: dados?.descricao_valor || '', fullWidth: true },
            { label: "Estado", name: "estado", type: "select", value: dados?.estado || 'Recebido', options: [{ label: 'Recebido', value: 'Recebido' }, { label: 'Pendente', value: 'Pendente' }] }
        ],
        onRender: () => {
            setupAutocomplete('search-pessoa', 'val-pessoa-id', 'search_entities');
        },
        onSave: async (formData) => {
            try {
                const res = await fetch('api.php?action=save', { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    doacaoTable.refresh();
                    Modals.showToast("Doação registada com sucesso!", "success");
                } else {
                    Modals.showToast("Erro: " + result.message, "error");
                }
            } catch (e) { Modals.showToast("Erro ao processar pedido.", "error"); }
        }
    });
}


async function editarDoacao(id) {
    try {
        const response = await fetch(`${apiURL}?action=get&id=${id}`);
        const doacao = await response.json();
        abrirModalDoacao(doacao);
    } catch (e) { Modals.showToast("Erro ao carregar dados.", "error"); }
}

function prepararEliminarDoacao(id) {
    Modals.open({
        title: "Eliminar Doação",
        size: "small",
        theme: "red",
        columns: 1,
        fields: [
            { type: 'hidden', name: 'id', value: id },
            { type: "info", label: "Tens a certeza que pretendes eliminar esta doação?" }
        ],
        submitText: "Sim, Eliminar",
        onSave: async (formData) => {
            try {
                const res = await fetch(`${apiURL}?action=delete&id=${id}`);
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    doacaoTable.refresh();
                    Modals.showToast("Doação eliminada.", "success");
                }
            } catch (e) { Modals.showToast("Erro ao eliminar.", "error"); }
        }
    });
}

let myChartDoacoes = null;

function toggleDoacoesView(view) {
    const tableContainer = document.getElementById('tabela-doacoes-container');
    const dashboardContainer = document.getElementById('dashboard-doacoes-container');
    
    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    event.currentTarget.classList.add('active');

    if (view === 'table') {
        tableContainer.style.display = 'block';
        dashboardContainer.style.display = 'none';
    } else {
        tableContainer.style.display = 'none';
        dashboardContainer.style.display = 'block';
        carregarEstatisticasDoacoes();
    }
}

async function carregarEstatisticasDoacoes() {
    try {
        const anoAtual = new Date().getFullYear();
        const res = await fetch(`api.php?action=dashboard_stats&ano=${anoAtual}`);
        const data = await res.json();

        if (data.status === 'success') {
            document.getElementById('resumo-dinheiro').innerText = data.totais.dinheiro;
            document.getElementById('resumo-bens').innerText = data.totais.bens;
            document.getElementById('resumo-pendentes').innerText = data.totais.pendentes;
            renderChartDoacoes(data.mensal);
        }
    } catch (e) { console.error("Erro ao carregar estatísticas", e); }
}

function renderChartDoacoes(dadosMensais) {
    const ctx = document.getElementById('chartDoacoesMensal').getContext('2d');
    if (myChartDoacoes) myChartDoacoes.destroy();

    const labels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const dadosMonetaria = Array(12).fill(0);
    const dadosBens = Array(12).fill(0);

    dadosMensais.forEach(d => {
        const indexMes = d.mes - 1; 
        dadosMonetaria[indexMes] = d.qtd_monetaria;
        dadosBens[indexMes] = d.qtd_bens;
    });

    myChartDoacoes = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                { label: 'Doações Monetárias', data: dadosMonetaria, backgroundColor: '#c86f45', borderRadius: 5 },
                { label: 'Doações de Bens (Material)', data: dadosBens, backgroundColor: '#82b3a4', borderRadius: 5 }
            ]
        },
        options: {
            responsive: true,
            animation: { duration: 1500, easing: 'easeOutQuart' },
            plugins: { legend: { position: 'top' } },
            scales: {
                y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { borderDash: [5, 5] } },
                x: { grid: { display: false } }
            }
        }
    });
}