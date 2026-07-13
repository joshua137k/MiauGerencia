let animalTable;
 
document.addEventListener('DOMContentLoaded', async () => {
    const resEspecie = await fetch('../config/api.php?action=get_options&grupo=especie_animal');
    const especieOptions = await resEspecie.json();
    animalTable = new TableManager({
        containerId: 'tabela-animais-container',
        apiEndpoint: 'api.php',
        themeColor: 'teal',
        defaultSort: 'nome',
        allowMosaic: true,
        defaultView: 'mosaic',

        filters: [
            {
                key: 'especie',
                label: 'Todas as Espécies',
                options: especieOptions,
            },
            {
                key: 'genero',
                label: 'Todos os Géneros',
                options: [
                    { label: 'Macho', value: 'Macho' },
                    { label: 'Fêmea', value: 'Fêmea' },
                ],
            },
        ],

        searchFields: [
            { key: 'nome', label: 'Nome' },
            { key: 'chip', label: 'Chip'  },
        ],

        addButton: {
            label: 'Adicionar Animal',
            icon: 'fa-plus',
            onClick: () => abrirModal(),
        },

        columns: [
            {
                label: 'Nome',
                key: 'nome',
                sortable: true,
                render: (a) => {
                    const cor = (a.estado === 'Falecido')
                        ? 'color:#f5365c;font-weight:800;'
                        : 'color:inherit;';
                    return `<strong style="${cor}">${a.nome}</strong>`;
                },
            },
            {
                label: 'Idade',
                key: 'data_nascimento',
                sortable: false,
                render: (a) => calcularIdade(a.data_nascimento),  
            },
            { label: 'Género',         key: 'genero',       sortable: true },
            { label: 'Porte',          key: 'porte',        sortable: true },
            {
                label: 'Chip',
                key: 'chip',
                sortable: true,
                render: (a) => a.chip || '---',
            },
            {
                label: 'Data de Entrada',
                key: 'data_entrada',
                sortable: true,
                render: (a) => formatarData(a.data_entrada),       
            },
        ],

        actions: [
            {
                icon: 'fa-eye',
                class: 'btn-edit',
                onClick: (id) => { location.href = `../perfilAnimal/index.html?id=${id}`; },
            },
        ],

        mosaicRender: (a) => {
            let avatarHtml = a.foto 
                ? `<img src="../pdf/${a.foto}" alt="${a.nome}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`
                : `<i class="fa fa-paw"></i>`;

            let badges = '';
            if (a.estado === 'Falecido') {
                badges += '<span class="badge-role red" style="background:#fff1f2; color:#f5365c;">Falecido</span>';
            } else if (a.adotado == 1) {
                badges += '<span class="badge-role purple" style="background:#f3eaff; color:#9b51e0;">Adotado</span>';
            } else {
                badges += '<span class="badge-role teal" style="background:#eef7f5; color:#82b3a4;">Adotável</span>';
            }

            if (a.especie) {
                badges += `<span class="badge-role gray" style="background:#f1f5f9; color:#64748b;">${a.especie}</span>`;
            }

            return `
                <div class="tm-mosaic-card">
                    <div class="person-avatar" style="padding: 0; overflow: hidden; width: 90px; height: 90px;">
                        ${avatarHtml}
                    </div>
                    <h3 style="${a.estado === 'Falecido' ? 'color:#f5365c;' : ''}">${a.nome}</h3>
                    <p style="margin-bottom: 8px; font-size: 0.8rem;">
                        ${a.genero || '---'} • ${a.porte || '---'} • ${calcularIdade(a.data_nascimento)}
                    </p>
                    
                    <div class="card-badges">
                        ${badges}
                    </div>
                    
                    <div class="card-actions">
                        <button class="btn-mini view" title="Ver Perfil Completo" onclick="location.href='../perfilAnimal/index.html?id=${a.id}'"><i class="fa fa-eye"></i></button>
                    </div>
                </div>
            `;
        }
    });
});

async function abrirModal(dados = null) {
    const [res1, res2] = await Promise.all([
        fetch('../config/api.php?action=get_options&grupo=especie_animal'),
        fetch('../config/api.php?action=get_options&grupo=porte_animal'),
    ]);
    const especie = await res1.json();
    const porte   = await res2.json();

    Modals.open({
        title: dados ? `Editar Perfil: ${dados.nome}` : 'Registo de Novo Animal',
        columns: 3,
        size: 'large',
        theme: 'teal',
        fields: [
            { type: 'hidden', name: 'id', value: dados?.id || '' },

            { type: 'section', label: 'Identificação', icon: 'fa-id-card' },
            { label: 'Nome',       name: 'nome',   value: dados?.nome   || '', required: true },
            { label: 'Espécie',    name: 'especie', value: dados?.especie || 'Canídeo',
              required: true, type: 'select', options: especie },
            { label: 'Raça',       name: 'raca',   value: dados?.raca   || '', required: true },
            { label: 'Género',     name: 'genero', value: dados?.genero  || 'Macho',
              required: true, type: 'select',
              options: [{label:'Macho',value:'Macho'},{label:'Fêmea',value:'Fêmea'}] },
            { label: 'Cor',        name: 'cor',    value: dados?.cor    || '', required: true },
            { label: 'Porte',      name: 'porte',  value: dados?.porte  || 'Médio',
              required: true, type: 'select', options: porte },
            { label: 'Tipo de Pêlo', name: 'pelo', value: dados?.pelo  || '', required: true },
            { label: 'Data Nascimento', name: 'data_nascimento',
              value: dados?.data_nascimento || '', type: 'date' },

            { type: 'section', label: 'Saúde e Bem-estar', icon: 'fa-heartbeat' },
            { label: 'Esterilizado', name: 'esterilizado', value: dados?.esterilizado || '0',
              type: 'select', options: [{label:'Não',value:'0'},{label:'Sim',value:'1'}] },
            { label: 'Data Esterilização', name: 'data_esterilizacao',
              value: dados?.data_esterilizacao || '', type: 'date' },
            { label: 'Local Esterilização', name: 'local_esterilizacao',
              value: dados?.local_esterilizacao || '' },
            { label: 'Nº Chip',    name: 'chip',      value: dados?.chip      || '' },
            { label: 'Data Chip',  name: 'data_chip', value: dados?.data_chip || '', type: 'date' },
            { label: 'Clínica Responsável', name: 'clinica_responsavel',
              value: dados?.clinica_responsavel || '', fullWidth: true },

            { type: 'section', label: 'Logística e Abrigo', icon: 'fa-map-marker' },
            { label: 'Estado',      name: 'estado',      value: dados?.estado      || 'Adotável', required: true },
            { label: 'Localização', name: 'localizacao', value: dados?.localizacao || '', placeholder: 'Boxe' },
            { label: 'Modo Entrada', name: 'modo_entrada', value: dados?.modo_entrada || '' },
            { label: 'Data Entrada', name: 'data_entrada', value: dados?.data_entrada || '', type: 'date' },

            { type: 'section', label: 'Adoção e Apadrinhamento', icon: 'fa-home' },
            { label: 'Adotado?', name: 'adotado', id: 'modal-select-adotado',
              value: dados?.adotado || '0', type: 'select',
              options: [{label:'Não',value:'0'},{label:'Sim',value:'1'}] },
            { label: 'Data Adoção', name: 'data_adocao', id: 'modal-data-adocao',
              value: dados?.data_adocao || '', type: 'date' },
            { label: 'Pesquisar Adotante', name: 'adotante_nome_display',
              id: 'modal-search-adotante', type: 'text',
              value: dados?.nome_adotante || '', placeholder: 'Escreva o nome da pessoa...' },
            { name: 'id_adotante', id: 'modal-val-adotante-id', type: 'hidden',
              value: dados?.id_adotante || '' },
        ],

        onRender: () => {
            setupAutocomplete(
                'modal-search-adotante',
                'modal-val-adotante-id',
                'api.php',
                'search_pessoas'
            );

            const selAdotado = document.getElementById('modal-select-adotado');
            const grpData    = document.getElementById('modal-data-adocao')
                                       ?.closest('.input-group');
            const grpBusca   = document.getElementById('modal-search-adotante')
                                       ?.closest('.input-group');

            const toggleAdocao = () => {
                const sim = selAdotado.value === '1';
                if (grpData)  grpData.style.display  = sim ? 'flex' : 'none';
                if (grpBusca) grpBusca.style.display = sim ? 'flex' : 'none';
                if (!sim) {
                    const inp = document.getElementById('modal-data-adocao');
                    const hid = document.getElementById('modal-val-adotante-id');
                    const vis = document.getElementById('modal-search-adotante');
                    if (inp) inp.value = '';
                    if (hid) hid.value = '';
                    if (vis) vis.value = '';
                }
            };

            selAdotado?.addEventListener('change', toggleAdocao);
            toggleAdocao();
        },

        submitText: dados ? 'Guardar Alterações' : 'Registar Animal',
        onSave: (formData) => salvarEdicao(formData),
    });
}

async function salvarEdicao(formData) {
    const isAdotado  = formData.get('adotado')     === '1';
    const dataAdocao = formData.get('data_adocao');
    const idAdotante = formData.get('id_adotante');

    if (isAdotado) {
        if (!dataAdocao || dataAdocao === '') {
            Modals.showToast('Erro: Se está adotado, a Data de Adoção é obrigatória!', 'error');
            return;
        }
        if (!idAdotante || idAdotante === '') {
            Modals.showToast('Erro: Selecione o adotante da lista de sugestões.', 'error');
            return;
        }
    }

    try {
        const res    = await fetch('api.php?action=save', { method: 'POST', body: formData });
        const result = await res.json();
        if (result.status === 'success') {
            Modals.close();
            animalTable.refresh();
            Modals.showToast('Animal registado com sucesso!', 'success');
        } else {
            Modals.showToast('Erro: ' + result.message, 'error');
        }
    } catch (error) {
        Modals.showToast('Erro de comunicação com o servidor.', 'error');
    }
}