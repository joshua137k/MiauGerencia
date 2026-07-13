let paginaAtual = 1;
const apiMedicina = 'api.php';
let debounceTimer;
let medicinaTable;

document.addEventListener('DOMContentLoaded', async () => {
    const resProc = await fetch('../config/api.php?action=get_options&grupo=procedimento_medico');
    const procOptions = await resProc.json();
    medicinaTable = new TableManager({
        containerId: 'medicina-table-container',
        apiEndpoint: apiMedicina,
        themeColor: 'teal',
        defaultSort: 'data_intervencao',

        filters: [
            { 
                key: 'filter', 
                label: 'Procedimentos', 
                options: procOptions 
            }
        ],
        
        searchFields: [
            { key: 'animal_nome', label: 'Animal' },
            { key: 'procedimento', label: 'Procedimento' }
        ],

        addButton: {
            label: "Registar Intervenção",
            icon: "fa-plus",
            onClick: () => abrirModalMedicina() 
        },

        columns: [
            { 
                label: 'Animal', 
                key: 'animal_nome', 
                sortable: true, 
                render: (m) => m.animal_id 
                    ? `<a href="../perfilAnimal/index.html?id=${m.animal_id}" style="text-decoration:none; color: inherit;">
                         <strong style="color: #82B3A4;">${m.animal_nome} <i class="fa fa-external-link" style="font-size:10px"></i></strong>
                       </a>`
                    : `<strong>${m.animal_nome}</strong>`
            },
            { 
                label: 'Procedimento', 
                key: 'procedimento', 
                render: (m) => {
                    let cls = 'med-vacina';
                    if(m.procedimento.includes('Ester')) cls = 'med-ester';
                    if(m.procedimento.includes('Desp')) cls = 'med-desp';
                    return `<span class="badge ${cls}">${m.procedimento}</span>`;
                }
            },
            { 
                label: 'Data', 
                key: 'data_intervencao', 
                sortable: true, 
                render: (m) => formatarData(m.data_intervencao) 
            },
            { 
                label: 'Próxima Dose', 
                key: 'data_reforco', 
                sortable: true, 
                render: (m) => (m.data_reforco && m.data_reforco !== "0000-00-00") ? formatarData(m.data_reforco) : '---'
            },
            { label: 'Veterinário', key: 'veterinario', sortable: true }
        ],

        actions: [
            { icon: 'fa-pencil', class: 'edit', onClick: (id) => editarMedicina(id) },
            { icon: 'fa-trash', class: 'delete', onClick: (id) => confirmarEliminarMedicina(id) }
        ]
    });

});


async function abrirModalMedicina(dados = null) {
    const res = await fetch('../config/api.php?action=get_options&grupo=procedimento_medico');
    const funcoesDinamicas = await res.json(); 
    Modals.open({
        title: dados ? "Editar Registo Médico" : "Novo Registo Médico",
        columns: 2,
        theme: "teal",
        fields: [
            { name: "id", type: "hidden", value: dados ? dados.id : "" },
            { name: "animal_id", id: "val-animal-id", type: "hidden", value: dados ? dados.animal_id : "" },
            { 
                name: "animal_nome", 
                id: "animal-search-input",
                label: "Animal", 
                type: "text", 
                required: true, 
                placeholder: "Digite para pesquisar...",
                value: dados ? dados.animal_nome : "" 
            },
            { 
                name: "procedimento", 
                label: "Procedimento", 
                type: "select", 
                value: dados ? dados.procedimento : "Vacinação",
                options: funcoesDinamicas
            },
            { 
                name: "data_intervencao", 
                label: "Data da Intervenção", 
                type: "date", 
                required: true,
                value: dados ? dados.data_intervencao : "" 
            },
            { 
                name: "data_reforco", 
                label: "Próxima Dose / Reforço", 
                type: "date",
                value: dados ? dados.data_reforco : "" 
            },
            { 
                name: "veterinario", 
                label: "Veterinário / Clínica", 
                type: "text", 
                placeholder: "Nome do responsável",
                value: dados ? dados.veterinario : "",
                fullWidth: true
            }
        ],
        submitText: dados ? "Guardar Alterações" : "Guardar Registo",
        onRender: () => {
             setupAutocomplete('animal-search-input', 'val-animal-id', 'api.php', 'search_animals', 'nome');
        },
        onSave: async (formData) => {
            if (!formData.get('animal_id')) {
                Modals.showToast("Erro: Selecione um animal da lista de sugestões!", "error");
                return;
            }

            try {
                const res = await fetch(`${apiMedicina}?action=save`, { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.showToast("Registo médico guardado!", "success");
                    Modals.close();
                    medicinaTable.refresh();
                } else {
                    Modals.showToast("Erro: " + result.message, "error");
                }
            } catch (e) {
                Modals.showToast("Erro ao comunicar com o servidor.", "error");
            }
        }
    });
}

function confirmarEliminarMedicina(id) {
    Modals.open({
        title: "Eliminar Registo Médico?",
        size: "small",
        theme: "red",
        columns: 1,
        fields: [
            { name: "id", type: "hidden", value: id },
            { type: "info", label: "Tens a certeza que pretendes eliminar este registo? Esta ação não pode ser revertida." }
        ],
        submitText: "Sim, Eliminar",
        onSave: async (formData) => {
            const idEliminar = formData.get('id');
            try {
                const res = await fetch(`${apiMedicina}?action=delete&id=${idEliminar}`);
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.showToast("Registo removido com sucesso.", "success");
                    Modals.close();
                    medicinaTable.refresh();
                }
            } catch (e) {
                Modals.showToast("Erro ao eliminar.", "error");
            }
        }
    });
}

async function editarMedicina(id) {
    try {
        const res = await fetch(`${apiMedicina}?action=get&id=${id}`);
        const m = await res.json();
        abrirModalMedicina(m);
    } catch (e) {
        Modals.showToast("Erro ao obter dados.", "error");
    }
}



