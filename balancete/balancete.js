let paginaAtual = 1;
const apiBalancete = 'api.php';
let balanceteTable;

document.addEventListener('DOMContentLoaded', async () => {
    const startYear = 2020;
    const currentYear = new Date().getFullYear();
    const yearOptions = [];

    for (let y = currentYear; y >= startYear; y--) {
        yearOptions.push({ label: y.toString(), value: y.toString() });
    }

    const resCat = await fetch('../config/api.php?action=get_options&grupo=categoria_balancete');
    const categoriaOptions = await resCat.json();

    balanceteTable = new TableManager({
        containerId: 'balancete-table-container',
        apiEndpoint: apiBalancete,
        themeColor: 'orange',
        defaultSort: 'data_movimento',

        filters: [
            {
                key: 'tipo',
                label: 'Tipo de Movimento',
                options: [
                    { label: 'Receitas (+)', value: 'Receita' },
                    { label: 'Despesas (-)', value: 'Despesa' }
                ]
            },
            {
                key: 'categoria',
                label: 'Categorias',
                options: categoriaOptions 
            },
            {
                key: 'mes',
                label: 'Mês',
                options: [
                    { label: 'Janeiro', value: '1' }, { label: 'Fevereiro', value: '2' },
                    { label: 'Março', value: '3' }, { label: 'Abril', value: '4' },
                    { label: 'Maio', value: '5' }, { label: 'Junho', value: '6' },
                    { label: 'Julho', value: '7' }, { label: 'Agosto', value: '8' },
                    { label: 'Setembro', value: '9' }, { label: 'Outubro', value: '10' },
                    { label: 'Novembro', value: '11' }, { label: 'Dezembro', value: '12' }
                ]
            },
            {
                key: 'ano',
                label: 'Ano',
                options: yearOptions 
            }
        ],

        searchFields: [
            { key: 'descricao', label: 'Descrição' },
            { key: 'categoria', label: 'Categoria' }
        ],

        addButton: {
            label: "Nova Transação",
            icon: "fa-plus",
            onClick: () => abrirModalBalancete()
        },

        columns: [
            {
                label: 'Data',
                key: 'data_movimento',
                sortable: true,
                render: (item) => formatarData(item.data_movimento)
            },
            {
                label: 'Descrição',
                key: 'descricao',
                render: (item) => {
                    let html = `<strong>${item.descricao}</strong>`;
                    if (item.pessoa_nome || item.animal_nome) {
                        html += `<br><small style="color:#888">`;
                        if (item.pessoa_nome) html += `<i class="fa fa-user"></i> ${item.pessoa_nome} `;
                        if (item.animal_nome) html += `<i class="fa fa-paw"></i> ${item.animal_nome}`;
                        html += `</small>`;
                    }
                    return html;
                }
            },
            { label: 'Categoria', key: 'categoria', sortable: true, render: (item) => item.categoria || 'Geral' },
            {
                label: 'Valor',
                key: 'valor',
                sortable: true,
                render: (item) => {
                    const isReceita = item.tipo === 'Receita';
                    const valClass = isReceita ? 'val-income' : 'val-expense';
                    return `<span class="${valClass}">${isReceita ? '+' : '-'} ${item.valor} €</span>`;
                }
            }
        ],

        actions: [
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarTransacao(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => confirmarEliminarTransacao(id) }
        ]
    });

    
    const originalLoad = balanceteTable.loadData.bind(balanceteTable);
    balanceteTable.loadData = async function () {
        await originalLoad();
        atualizarCardsResumo(); 
    };
    atualizarCardsResumo();
});


async function atualizarCardsResumo() {
    const params = new URLSearchParams({
        action: 'list',
        search: balanceteTable.state.search,
        searchField: balanceteTable.state.searchField
    });

    try {
        const res = await fetch(`${apiBalancete}?${params.toString()}`);
        const data = await res.json();

        if (data.summary) {
            document.getElementById('resumo-receitas').innerText = data.summary.receitas;
            document.getElementById('resumo-despesas').innerText = data.summary.despesas;
            document.getElementById('resumo-saldo').innerText = data.summary.saldo;

            const saldoCard = document.querySelector('.total h3');
            if (saldoCard) {
                saldoCard.style.color = data.summary.saldo_status === 'negativo' ? '#c62828' : '#ef6c00';
            }
        }
    } catch (e) { console.error("Erro ao atualizar sumário"); }
}


async function abrirModalBalancete(dados = null) {
    const res = await fetch('../config/api.php?action=get_options&grupo=categoria_balancete');
    const funcoesDinamicas = await res.json(); 
    Modals.open({
        title: dados ? "Editar Transação" : "Nova Transação",
        columns: 2,
        theme: "orange",
        fields: [
            { name: "id", type: "hidden", value: dados?.id || "" },
            {
                name: "tipo", label: "Tipo", type: "select", value: dados?.tipo || "Receita",
                options: [{ value: "Receita", label: "Receita (+)" }, { value: "Despesa", label: "Despesa (-)" }]
            },
            { name: "valor", label: "Valor (€)", type: "number", required: true, min: "0", value: dados?.valor || "" },
            { name: "descricao", label: "Descrição", type: "text", required: true, fullWidth: true, value: dados?.descricao || "" },
            { name: "data_movimento", label: "Data", type: "date", required: true, value: dados?.data_movimento || new Date().toISOString().split('T')[0] },
            {
                name: "categoria", label: "Categoria", type: "select", value: dados?.categoria || "Geral",
                options: funcoesDinamicas
            },
            { type: 'section', label: 'Associações (Opcional)', icon: 'fa-link' },
            {
                name: "pessoa_nome", id: "search-pessoa", label: "Relacionado a Pessoa",
                type: "text", placeholder: "Pesquisar pessoa...", value: dados?.pessoa_nome || ""
            },
            { name: "pessoa_id", id: "val-pessoa-id", type: "hidden", value: dados?.pessoa_id || "" },

            {
                name: "animal_nome", id: "search-animal", label: "Relacionado a Animal",
                type: "text", placeholder: "Pesquisar animal...", value: dados?.animal_nome || ""
            },
            { name: "animal_id", id: "val-animal-id", type: "hidden", value: dados?.animal_id || "" }
        ],
        onRender: () => {
            setupAutocomplete('search-pessoa', 'val-pessoa-id', 'search_entities');

            setupAutocomplete('search-animal', 'val-animal-id', 'search_animals');
        },
        submitText: "Guardar",
        onSave: async (formData) => {
            const valorDigitado = parseFloat(formData.get('valor'));

            if (isNaN(valorDigitado) || valorDigitado < 0) {
                Modals.showToast("Erro: O valor tem de ser igual ou superior a 0!", "error");
                return; 
            }

            try {
                const res = await fetch(`${apiBalancete}?action=save`, {
                    method: 'POST',
                    body: formData
                });

                const result = await res.json();

                if (result.status === 'success') {
                    Modals.showToast("Movimento guardado!", "success");
                    Modals.close();

                    if (typeof balanceteTable !== 'undefined') balanceteTable.refresh();
                    if (typeof atualizarCardsResumo === 'function') atualizarCardsResumo();

                } else {
                    Modals.showToast("Erro: " + result.message, "error");
                }
            } catch (e) {
                Modals.showToast("Erro de comunicação com o servidor.", "error");
                console.error("Erro no save do balancete:", e);
            }
        }
    });
}


function confirmarEliminarTransacao(id) {
    Modals.open({
        title: "Eliminar Transação?",
        size: "small",
        theme: "red",
        columns: 1,
        fields: [
            { name: "id", type: "hidden", value: id },
            { type: "info", label: "Tens a certeza que pretendes eliminar este movimento? O saldo da associação será recalculado." }
        ],
        submitText: "Sim, Eliminar",
        onSave: async (formData) => {
            const idEliminar = formData.get('id');
            try {
                const res = await fetch(`${apiBalancete}?action=delete&id=${idEliminar}`);
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.showToast("Movimento removido.", "success");
                    Modals.close();
                    balanceteTable.refresh();
                }
            } catch (e) {
                Modals.showToast("Erro ao eliminar.", "error");
            }
        }
    });
}



async function editarTransacao(id) {
    try {
        const res = await fetch(`${apiBalancete}?action=get&id=${id}`);
        const item = await res.json();
        abrirModalBalancete(item);
    } catch (e) { Modals.showToast("Erro ao carregar dados.", "error"); }
}



let myCharts = {};


function toggleBalanceteView(view) {
    const table = document.getElementById('balancete-table-container');
    const charts = document.getElementById('analytics-section');
    const comp = document.getElementById('comparison-section');
    const btnExport = document.getElementById('btn-export-pdf');

    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    const clickedPill = document.querySelector(`.pill[onclick*="${view}"]`);
    if (clickedPill) clickedPill.classList.add('active');

    table.style.display = (view === 'table') ? 'block' : 'none';
    charts.style.display = (view === 'charts') ? 'block' : 'none';
    comp.style.display = (view === 'comparison') ? 'block' : 'none';

    if (btnExport) {
        btnExport.style.display = (view === 'table') ? 'none' : 'flex';
    }

    if (view === 'charts') carregarDadosGraficos();
    if (view === 'comparison') carregarDadosComparativos();
}

async function gerarRelatorioPDF() {
    Modals.showToast("A preparar relatório completo (Aguarde...)", "info", 6000);

    const viewTable = document.getElementById('balancete-table-container');
    const viewAnalytics = document.getElementById('analytics-section');
    const viewComparison = document.getElementById('comparison-section');
    
    const originalTableDisplay = viewTable.style.display;
    const originalAnalyticsDisplay = viewAnalytics.style.display;
    const originalComparisonDisplay = viewComparison.style.display;

    viewAnalytics.style.display = 'block';

    const [graficosOk, compResult] = await Promise.all([
        carregarDadosGraficos(true), 
        carregarDadosComparativos()
    ]);

    await new Promise(resolve => setTimeout(resolve, 1500));

    const template = document.getElementById('report-template');
    const anoSelecionado = compResult ? compResult.data.ano_label : new Date().getFullYear();

    document.getElementById('pdf-year-title').innerText = "Relatório Anual de Contas - " + anoSelecionado;
    document.getElementById('pdf-total-receitas').innerText = document.getElementById('resumo-receitas').innerText;
    document.getElementById('pdf-total-despesas').innerText = document.getElementById('resumo-despesas').innerText;
    document.getElementById('pdf-total-saldo').innerText = document.getElementById('resumo-saldo').innerText;

    const chartIds = ['chartMensal', 'chartReceitas', 'chartDespesas'];
    chartIds.forEach(id => {
        const canvas = document.getElementById(id);
        const pdfImg = document.getElementById('pdf-' + id);
        if (canvas && pdfImg) {
            const tempCtx = canvas.getContext('2d');
            tempCtx.globalCompositeOperation = 'destination-over';
            tempCtx.fillStyle = "white";
            tempCtx.fillRect(0, 0, canvas.width, canvas.height);
            pdfImg.src = canvas.toDataURL('image/png', 1.0);
        }
    });

    const pdfTableArea = document.getElementById('pdf-comparison-table-area');
    if (compResult && compResult.html) {
        pdfTableArea.innerHTML = `
            <table style="width: 100%; border-collapse: collapse; margin-top: 20px; color: #333; font-family: Arial, sans-serif;">
                <thead>
                    <tr style="background-color: #f8fafc;">
                        <th style="padding: 12px; border: 1px solid #dee2e6; text-align: left; font-size: 12px;">Rubrica / Categoria</th>
                        <th style="padding: 12px; border: 1px solid #dee2e6; text-align: right; font-size: 12px;">Ano Anterior (${compResult.data.anterior_label})</th>
                        <th style="padding: 12px; border: 1px solid #dee2e6; text-align: right; font-size: 12px;">Ano Atual (${compResult.data.ano_label})</th>
                        <th style="padding: 12px; border: 1px solid #dee2e6; text-align: right; font-size: 12px;">Evolução</th>
                    </tr>
                </thead>
                <tbody>
                    ${compResult.html}
                </tbody>
            </table>
        `;
        
        pdfTableArea.querySelectorAll('td').forEach(td => {
            td.style.border = "1px solid #dee2e6";
            td.style.padding = "8px 12px";
            td.style.fontSize = "11px";
        });
    }

    const mainContainer = document.querySelector('.content-container');
    const header = document.getElementById('header');
    const footer = document.getElementById('footer');
    const banner = document.querySelector('.page-banner');
    
    if(mainContainer) mainContainer.style.display = 'none';
    if(header) header.style.display = 'none';
    if(footer) footer.style.display = 'none';
    if(banner) banner.style.display = 'none';
    
    template.style.display = 'block'; 
    window.scrollTo(0, 0); 

    await new Promise(resolve => setTimeout(resolve, 1000));

    const opt = {
        margin: [10, 10, 10, 10],
        filename: `Relatorio_Contas_${anoSelecionado}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true, scrollY: 0, windowScrollY: 0 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().set(opt).from(template).save().then(() => {
        template.style.display = 'none';
        if(mainContainer) mainContainer.style.display = 'block';
        if(header) header.style.display = 'block';
        if(footer) footer.style.display = 'block';
        if(banner) banner.style.display = 'block';

        viewTable.style.display = originalTableDisplay;
        viewAnalytics.style.display = originalAnalyticsDisplay;
        viewComparison.style.display = originalComparisonDisplay;
        
        if(originalAnalyticsDisplay === 'block') carregarDadosGraficos(false);
        
        Modals.showToast("Relatório gerado com sucesso!", "success");
    }).catch(err => {
        console.error("Erro ao gerar PDF:", err);
        template.style.display = 'none';
        if(mainContainer) mainContainer.style.display = 'block';
        if(header) header.style.display = 'block';
        if(footer) footer.style.display = 'block';
        if(banner) banner.style.display = 'block';
        viewTable.style.display = originalTableDisplay;
        viewAnalytics.style.display = originalAnalyticsDisplay;
        viewComparison.style.display = originalComparisonDisplay;
    });
}


async function carregarDadosComparativos() {
    const ano = document.querySelector('select[name="ano"]')?.value || new Date().getFullYear(); 
    try {
        const res = await fetch(`api.php?action=get_comparison_data&ano=${ano}`);
        const data = await res.json();

        const labelAtual = document.getElementById('label-ano-atual');
        const labelAnterior = document.getElementById('label-ano-anterior');
        const compTitle = document.getElementById('comparison-title');
        
        if (labelAtual) labelAtual.innerText = data.ano_label;
        if (labelAnterior) labelAnterior.innerText = data.anterior_label;
        if (compTitle) compTitle.innerText = `Análise Comparativa: ${data.ano_label} vs ${data.anterior_label}`;

        const body = document.getElementById('comparison-body');
        const categorias = [...new Set([
            ...Object.keys(data.atual.Receita || {}),
            ...Object.keys(data.anterior.Receita || {}),
            ...Object.keys(data.atual.Despesa || {}),
            ...Object.keys(data.anterior.Despesa || {})
        ])];

        let html = `<tr><td colspan="4" style="background:#f8fafc; font-weight:bold; color:#14b8a6; text-align:center;">ENTRADAS (RECEITAS)</td></tr>`;
        html += gerarLinhasComp(data.atual.Receita, data.anterior.Receita, categorias, 'Receita');
        html += `<tr><td colspan="4" style="background:#f8fafc; font-weight:bold; color:#c86f45; text-align:center;">SAÍDAS (DESPESAS)</td></tr>`;
        html += gerarLinhasComp(data.atual.Despesa, data.anterior.Despesa, categorias, 'Despesa');

        if(body) body.innerHTML = html;
        
        return { data, html };
    } catch (e) { return null; }
}


function gerarLinhasComp(atual, anterior, categorias, tipo) {
    let linhas = '';
    categorias.forEach(cat => {
        const valA = atual?.[cat] || 0;
        const valB = anterior?.[cat] || 0;
        if (valA === 0 && valB === 0) return;

        const diff = valA - valB;
        const icon = diff >= 0 ? '<span style="color:#2dce89; font-size:14px;">▲</span>' : '<span style="color:#f5365c; font-size:14px;">▼</span>';

        linhas += `
            <tr>
                <td style="padding-left: 15px; color: #475569; font-weight: 600;">${cat}</td>
                <td style="text-align:right; color: #64748b;">${valB.toFixed(2)} €</td>
                <td style="text-align:right; font-weight:bold; color: #1e293b;">${valA.toFixed(2)} €</td>
                <td style="text-align:right;">${icon} ${Math.abs(diff).toFixed(2)} €</td>
            </tr>
        `;
    });
    return linhas;
}


async function carregarDadosGraficos(isForPDF = false) {
    const ano = document.querySelector('select[name="ano"]')?.value || new Date().getFullYear();
    try {
        const res = await fetch(`api.php?action=get_analytics&ano=${ano}`);
        const data = await res.json();

        renderChartMensal(data.mensal, isForPDF);
        renderPieChart('chartReceitas', data.cat_receitas, 'Receitas', isForPDF);
        renderPieChart('chartDespesas', data.cat_despesas, 'Despesas', isForPDF);
        return true;
    } catch (e) { return false; }
}


function renderChartMensal(dados, noAnimation = false) {
    const ctx = document.getElementById('chartMensal').getContext('2d');
    if (myCharts['mensal']) myCharts['mensal'].destroy();

    const labels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const receitas = Array(12).fill(0);
    const despesas = Array(12).fill(0);
    dados.forEach(d => { receitas[d.mes - 1] = d.receitas; despesas[d.mes - 1] = d.despesas; });

    myCharts['mensal'] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                { label: 'Receitas', data: receitas, backgroundColor: '#82b3a4' },
                { label: 'Despesas', data: despesas, backgroundColor: '#c86f45' }
            ]
        },
        options: {
            animation: noAnimation ? false : { duration: 1000 }, 
            responsive: true
        }
    });
}


function renderPieChart(id, dados, titulo, noAnimation = false) {
    const ctx = document.getElementById(id).getContext('2d');
    if (myCharts[id]) myCharts[id].destroy();

    myCharts[id] = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: dados.map(d => d.categoria),
            datasets: [{
                data: dados.map(d => d.total),
                backgroundColor: ['#14b8a6', '#f59e0b', '#3b82f6', '#a855f7', '#f43f5e', '#64748b']
            }]
        },
        options: {
            animation: noAnimation ? false : { duration: 1000 }, 
            cutout: '70%'
        }
    });
}