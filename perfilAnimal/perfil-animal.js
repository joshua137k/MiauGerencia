const urlParams = new URLSearchParams(window.location.search);
const animalId  = urlParams.get('id');
let   dadosAtuais = {};

let sortColMed = 'data_intervencao';
let sortOrdMed = 'DESC';

document.addEventListener('DOMContentLoaded', () => {
    if (animalId) {
        carregarDadosAnimal(animalId);
    } else {
        Modals.showToast('Animal não especificado.', 'error');
    }
});

async function carregarDadosAnimal(id) {
    try {
        const response = await fetch(`../animais/api.php?action=get&id=${id}`);
        const animal   = await response.json();
        dadosAtuais    = animal;

        document.getElementById('title-nome').innerText      = animal.nome.toUpperCase();
        document.getElementById('breadcrumb-nome').innerText = animal.nome;

        if (animal.foto) {
            document.getElementById('view-foto').src = `../pdf/${animal.foto}`;
        } else {
            document.getElementById('view-foto').src = `placehold_dog.png`;
        }

        for (let key in animal) {
            const el = document.getElementById(`view-${key}`);
            if (!el) continue;
            
            if (key === 'observacoes') {
                let obs = animal[key] || '';
                let tempDiv = document.createElement('div');
                tempDiv.innerHTML = obs;
                if (tempDiv.textContent.trim() === '') {
                    el.innerHTML = '<span style="color:#bbb; font-style:italic;">Sem observações registadas.</span>';
                } else {
                    el.innerHTML = obs;
                }
            } 
            else if (key === 'esterilizado' || key === 'adotado') {
                el.innerText = animal[key] == 1 ? 'Sim' : 'Não';
            } 
            else {
                el.innerText = animal[key] || '-';
            }
        }

        document.getElementById('view-idade').innerText = calcularIdade(animal.data_nascimento);

        const elAdotado   = document.getElementById('view-adotado');
        const elDataAdoc  = document.getElementById('view-data_adocao');
        const elAdotante  = document.getElementById('view-id_adotante');

        if (animal.adotado == 1) {
            elAdotado.innerHTML = '<span style="color:#2dce89;font-weight:bold;">Sim (Adotado)</span>';
            elDataAdoc.innerText = formatarData(animal.data_adocao);
            if (animal.id_adotante) {
                elAdotante.innerHTML = `
                    <a href="../perfilPessoa/index.html?id=${animal.id_adotante}"
                       style="text-decoration:none;color:#14b8a6;font-weight:bold;">
                        #${animal.id_adotante} — ${animal.nome_adotante || 'Ver perfil'}
                        <i class="fa fa-external-link" style="font-size:10px;"></i>
                    </a>`;
            } else {
                elAdotante.innerText = 'Não identificado';
            }
        } else {
            if (elAdotado)  elAdotado.innerText  = 'Não (Em Abrigo)';
            if (elDataAdoc) elDataAdoc.innerText  = '---';
            if (elAdotante) elAdotante.innerText  = 'Ninguém associado';
        }

        const elDoenca = document.getElementById('view-tem_doenca');
        if (elDoenca) {
            if (animal.tem_doenca == 1) {
                elDoenca.innerHTML =
                    `<span style="color:#f5365c;font-weight:bold;">Sim (${animal.doenca_nome || 'Não especificada'})</span>`;
            } else {
                elDoenca.innerText = 'Não';
            }
        }

        const estadoFormatado = animal.estado ? animal.estado.trim().toLowerCase() : '';
        const temDataObito = animal.data_obito && animal.data_obito !== '0000-00-00';

        if (estadoFormatado === 'falecido' || temDataObito) {
            const badge = document.getElementById('badge-estado');
            if (badge) {
                badge.style.background = "#333";
                badge.innerText = "FALECIDO";
            }
            if (document.getElementById('item-causa-morte')) document.getElementById('item-causa-morte').style.display = 'block';
            if (document.getElementById('item-data-obito')) document.getElementById('item-data-obito').style.display = 'block';
            document.getElementById('title-nome').style.color = "#f5365c";
            const btnObito = document.getElementById('btn-registar-obito') || document.querySelector('button[onclick="abrirModalObito()"]');
            if (btnObito) {
                btnObito.style.setProperty('display', 'none', 'important');
            }
        } else {
            const btnObito = document.getElementById('btn-registar-obito') || document.querySelector('button[onclick="abrirModalObito()"]');
            if (btnObito) {
                btnObito.style.setProperty('display', 'flex', 'important');
            }
        }

        carregarPadrinhosAtuais(animal.nome);

        if (typeof carregarBoletimVacinas === 'function') carregarBoletimVacinas(id);
        if (typeof carregarGaleria         === 'function') carregarGaleria(id, 'animal');
        if (typeof carregarHistoricoMedico === 'function') carregarHistoricoMedico(id);

    } catch (e) {
        console.error('Erro detalhado:', e);
        Modals.showToast('Erro ao carregar dados.', 'error');
    }
}

async function carregarGaleria(id, tipo) {
    try {
        const response = await fetch(`../static/api/galeria.php?action=list&id=${id}&tipo=${tipo}`);
        const arquivos = await response.json();

        let container = document.getElementById('galeria-section');
        if (!container) {
            const section     = document.createElement('div');
            section.className = 'info-card';
            section.id        = 'galeria-section';
            section.innerHTML = `
                <h3><i class="fa fa-folder-open"></i> Galeria de Documentos e Fotos</h3>
                <div id="galeria-list" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:15px;margin-top:15px;"></div>
                <button class="btn-perfil btn-editar" style="margin-top:25px;background:#14b8a6;width:auto;"
                    onclick="abrirModalUpload(${id},'${tipo}')">
                    <i class="fa fa-upload"></i> Novo Arquivo / Foto
                </button>`;
            document.querySelector('.info-sections')?.appendChild(section);
            container = document.getElementById('galeria-list');
        } else {
            container = document.getElementById('galeria-list');
        }

        if (arquivos.length === 0) {
            container.innerHTML = '<p style="color:#999;font-size:.9rem;grid-column:1/-1;">Nenhum documento anexado.</p>';
            return;
        }

        container.innerHTML = arquivos.map(arq => {
            const isImg       = arq.tipo === 'imagem';
            const isPrincipal = dadosAtuais.foto === arq.arquivo_nome;
            
            const thumb = isImg
                ? `<div style="width:100%;height:100px;background:url('../pdf/${arq.arquivo_nome}') center/cover;border-radius:8px;box-sizing:border-box;border:${isPrincipal ? '3px solid #14b8a6' : '1px solid #eee'};"></div>`
                : `<div style="width:100%;height:100px;display:flex;align-items:center;justify-content:center;background:#f8fafc;border-radius:8px;"><i class="fa fa-file-pdf-o" style="font-size:40px;color:#c86f45;"></i></div>`;
            
            const btnMain = isImg
                ? `<button onclick="definirFotoPrincipal('${arq.arquivo_nome}')"
                        style="position:absolute;top:-5px;left:-5px;background:${isPrincipal ? '#ffc107' : '#fff'};color:${isPrincipal ? '#fff' : '#ccc'};border:1px solid #eee;border-radius:50%;width:22px;height:22px;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 4px rgba(0,0,0,.1); z-index:10;"
                        title="${isPrincipal ? 'Foto Principal' : 'Tornar foto principal'}">
                    <i class="fa fa-star"></i></button>` : '';

            return `
                <div class="arquivo-item" style="position:relative;border:1px solid #eee;padding:8px;border-radius:10px;background:#fff;">
                    ${btnMain}
                    <a href="../pdf/${arq.arquivo_nome}" target="_blank" style="text-decoration:none;color:inherit;">
                        ${thumb}
                        <small style="display:block;margin-top:8px;font-size:11px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                            ${arq.arquivo_label}
                        </small>
                    </a>
                    <button onclick="eliminarArquivo(${arq.id},${id},'${tipo}')"
                        style="position:absolute;top:-5px;right:-5px;background:#f5365c;color:white;border:none;border-radius:50%;width:22px;height:22px;cursor:pointer;display:flex;align-items:center;justify-content:center; z-index:10;">
                        <i class="fa fa-times"></i>
                    </button>
                </div>`;
        }).join('');
    } catch (e) { console.error('Erro galeria:', e); }
}

async function abrirModal() {
    if (!dadosAtuais.nome) {
        Modals.showToast('Erro: Dados do animal não carregados.', 'error');
        return;
    }

    const [res1, res2] = await Promise.all([
        fetch('../config/api.php?action=get_options&grupo=especie_animal'),
        fetch('../config/api.php?action=get_options&grupo=porte_animal'),
    ]);
    const especie = await res1.json();
    const porte   = await res2.json();

    Modals.open({
        title: 'Editar Perfil: ' + dadosAtuais.nome,
        columns: 3,
        theme: 'teal',
        fields: [
            { type: 'hidden', name: 'observacoes', value: dadosAtuais.observacoes || '' },

            { type: 'section', label: 'Identificação e Características', icon: 'fa-id-card' },
            { label: 'Nome', name: 'nome', value: dadosAtuais.nome, required: true },
            { label: 'Espécie', name: 'especie', value: dadosAtuais.especie, required: true,
              type: 'select', options: especie },
            { label: 'Raça', name: 'raca', value: dadosAtuais.raca, required: true },
            { label: 'Género', name: 'genero', value: dadosAtuais.genero, required: true,
              type: 'select',
              options: [{label:'Macho',value:'Macho'},{label:'Fêmea',value:'Fêmea'}] },
            { label: 'Cor',  name: 'cor',  value: dadosAtuais.cor,  required: true },
            { label: 'Porte', name: 'porte', value: dadosAtuais.porte, required: true,
              type: 'select', options: porte },
            { label: 'Tipo de Pêlo', name: 'pelo', value: dadosAtuais.pelo, required: true },
            { label: 'Data Nascimento', name: 'data_nascimento',
              value: dadosAtuais.data_nascimento, type: 'date' },

            { type: 'section', label: 'Saúde e Bem-estar', icon: 'fa-heartbeat' },
            { label: 'Possui Doença?', name: 'tem_doenca', id: 'edit-tem-doenca',
              value: dadosAtuais.tem_doenca || '0', type: 'select',
              options: [{label:'Não',value:'0'},{label:'Sim',value:'1'}] },
            { label: 'Qual Doença?', name: 'doenca_nome', id: 'edit-doenca-nome',
              value: dadosAtuais.doenca_nome || '', placeholder: 'Escreva a doença...' },
            { label: 'Esterilizado', name: 'esterilizado', value: dadosAtuais.esterilizado,
              required: true, type: 'select',
              options: [{label:'Não',value:'0'},{label:'Sim',value:'1'}] },
            { label: 'Data Esterilização', name: 'data_esterilizacao',
              value: dadosAtuais.data_esterilizacao, type: 'date' },
            { label: 'Local Esterilização', name: 'local_esterilizacao',
              value: dadosAtuais.local_esterilizacao },
            { label: 'Nº Chip', name: 'chip', value: dadosAtuais.chip },
            { label: 'Data Chip', name: 'data_chip', value: dadosAtuais.data_chip, type: 'date' },
            { label: 'Clínica Responsável', name: 'clinica_responsavel',
              value: dadosAtuais.clinica_responsavel, fullWidth: true },

            { type: 'section', label: 'Logística e Abrigo', icon: 'fa-map-marker' },
            { label: 'Localização', name: 'localizacao', value: dadosAtuais.localizacao,
              placeholder: 'Ala/Boxe' },
            { label: 'Modo Entrada', name: 'modo_entrada', value: dadosAtuais.modo_entrada },
            { label: 'Data Entrada', name: 'data_entrada',
              value: dadosAtuais.data_entrada, type: 'date' },

            { type: 'section', label: 'Adoção e Apadrinhamento', icon: 'fa-home' },
            { label: 'Está Adotado?', name: 'adotado', id: 'edit-select-adotado',
              value: dadosAtuais.adotado || '0', type: 'select',
              options: [{label:'Não',value:'0'},{label:'Sim',value:'1'}] },
            { label: 'Data de Adoção', name: 'data_adocao', id: 'edit-data-adocao',
              value: dadosAtuais.data_adocao || '', type: 'date' },
            { label: 'Pesquisar Adotante', name: 'adotante_nome_display',
              id: 'edit-search-adotante', type: 'text',
              value: dadosAtuais.nome_adotante || '',
              placeholder: 'Escreva o nome da pessoa...' },
            { name: 'id_adotante', id: 'edit-val-adotante-id', type: 'hidden',
              value: dadosAtuais.id_adotante || '' },
        ],

        onRender: () => {
            setupAutocomplete(
                'edit-search-adotante',
                'edit-val-adotante-id',
                '../animais/api.php',
                'search_pessoas'
            );

            const selDoenca = document.getElementById('edit-tem-doenca');
            const grpDoenca = document.getElementById('edit-doenca-nome')?.closest('.input-group');
            const toggleDoenca = () => {
                if (grpDoenca) grpDoenca.style.display = selDoenca.value === '1' ? 'flex' : 'none';
            };
            selDoenca?.addEventListener('change', toggleDoenca);
            toggleDoenca();

            const selAdotado = document.getElementById('edit-select-adotado');
            const grpData    = document.getElementById('edit-data-adocao')?.closest('.input-group');
            const grpBusca   = document.getElementById('edit-search-adotante')?.closest('.input-group');

            const toggleAdocao = () => {
                const sim = selAdotado.value === '1';
                if (grpData)  grpData.style.display  = sim ? 'flex' : 'none';
                if (grpBusca) grpBusca.style.display = sim ? 'flex' : 'none';
                if (!sim) {
                    const dataEl = document.getElementById('edit-data-adocao');
                    const hidEl  = document.getElementById('edit-val-adotante-id');
                    const visEl  = document.getElementById('edit-search-adotante');
                    if (dataEl) dataEl.value = '';
                    if (hidEl)  hidEl.value  = '';
                    if (visEl)  visEl.value  = '';
                }
            };
            selAdotado?.addEventListener('change', toggleAdocao);
            toggleAdocao();
        },

        onSave: (formData) => salvarEdicao(formData),
    });
}


function abrirModalObito() {
    Modals.open({
        title: 'Registar Óbito: ' + dadosAtuais.nome,
        size: 'small',
        theme: 'red',
        columns: 1,
        fields: [
            { type: 'info', label: 'Ao confirmar, o animal será movido para o histórico de falecidos.' },
            { label: 'Data', name: 'data_obito', type: 'date', required: true,
              value: new Date().toISOString().split('T')[0] },
            { label: 'Causa', name: 'causa_morte', type: 'text', required: true },
            { label: 'Notas', name: 'obs_obito',   type: 'textarea' },
            { type: 'hidden', name: 'estado', value: 'Falecido' },
        ],
        submitText: 'Confirmar Falecimento',
        onSave: async (formData) => {
            for (let key in dadosAtuais) {
                if (!formData.has(key) && dadosAtuais[key] !== null) {
                    formData.append(key, dadosAtuais[key]);
                }
            }
            formData.append('id', animalId);
            try {
                const res    = await fetch('../animais/api.php?action=save', { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    Modals.showToast('Registo de óbito guardado com sucesso!', 'success');
                    setTimeout(() => { window.location.href = '../animais/index.html'; }, 1500);
                } else {
                    Modals.showToast('Erro: ' + result.message, 'error');
                }
            } catch (e) {
                Modals.showToast('Erro de comunicação com o servidor.', 'error');
            }
        },
    });
}

function abrirModalObservacoes() {
    Modals.open({
        title: 'Notas e Planeamento: ' + dadosAtuais.nome,
        columns: 1,
        size: 'large',
        theme: 'teal',
        fields: [
            { label: 'Espaço para notas de ' + dadosAtuais.nome,
              name: 'observacoes', type: 'rich-text', value: dadosAtuais.observacoes || '' },
        ],
        submitText: 'Guardar Notas',
        onSave: (formData) => {
            for (let key in dadosAtuais) {
                if (!formData.has(key) && dadosAtuais[key] !== null) {
                    formData.append(key, dadosAtuais[key]);
                }
            }
            salvarEdicao(formData);
        },
    });
}


async function salvarEdicao(formData) {
    const isAdotado  = formData.get('adotado')     === '1';
    const dataAdocao = formData.get('data_adocao');
    const idAdotante = formData.get('id_adotante');

    if (isAdotado) {
        if (!dataAdocao || dataAdocao === '') {
            Modals.showToast('Erro: Indica a data de adoção.', 'error');
            return;
        }
        if (!idAdotante || idAdotante === '') {
            Modals.showToast('Erro: Seleciona o adotante da lista de sugestões.', 'error');
            return;
        }
    }

    formData.append('id', animalId);
    if (!formData.has('observacoes')) {
        formData.append('observacoes', dadosAtuais.observacoes || '');
    }

    try {
        const response = await fetch('../animais/api.php?action=save', { method: 'POST', body: formData });
        const result   = await response.json();
        if (result.status === 'success') {
            Modals.close();
            carregarDadosAnimal(animalId);
            Modals.showToast('Dados guardados com sucesso!');
        } else {
            Modals.showToast('Erro: ' + result.message, 'error');
        }
    } catch (error) {
        Modals.showToast('Erro de comunicação com o servidor.', 'error');
    }
}

function prepararEliminar() {
    if (!animalId) return;
    Modals.open({
        title: 'Eliminar Animal?',
        size: 'small',
        columns: 1,
        theme: 'red',
        fields: [
            { type: 'hidden', name: 'id', value: animalId },
            { type: 'info', label: 'Tens a certeza que pretendes eliminar este animal? Esta ação não pode ser revertida.' },
        ],
        submitText: 'Sim, Eliminar',
        onSave: (formData) => executarEliminar(formData.get('id')),
    });
}

async function executarEliminar(id) {
    try {
        const res    = await fetch(`../animais/api.php?action=delete&id=${id}`);
        const result = await res.json();
        if (result.status === 'success') {
            Modals.close();
            Modals.showToast('Animal removido com sucesso!');
            location.href = '/miau/versao1/animais';
        } else {
            Modals.showToast('Erro ao eliminar: ' + result.message, 'error');
        }
    } catch (error) {
        Modals.showToast('Erro de comunicação com o servidor.', 'error');
    }
}


async function carregarHistoricoMedico(id) {
    try {
        const res      = await fetch(`../medicina/api.php?action=history_animal&animal_id=${id}&sort=${sortColMed}&order=${sortOrdMed}`);
        const historico = await res.json();
        const tbody     = document.getElementById('view-historico-medico');
        const pdfTbody  = document.getElementById('pdf-historico-medico');
        if (!tbody) return;

        if (historico.length === 0) {
            const emptyMsg = '<tr><td colspan="4" style="text-align:center;padding:15px;color:#999;font-style:italic;">Sem intervenções médicas registadas.</td></tr>';
            tbody.innerHTML = emptyMsg;
            if (pdfTbody) pdfTbody.innerHTML = emptyMsg;
            return;
        }

        const linhas = historico.map(h => `
            <tr>
                <td style="padding:10px;border-bottom:1px solid #f0f0f0;">${formatarData(h.data_intervencao)}</td>
                <td style="padding:10px;border-bottom:1px solid #f0f0f0;"><strong>${h.procedimento}</strong></td>
                <td style="padding:10px;border-bottom:1px solid #f0f0f0;color:#666;">${h.veterinario || '---'}</td>
                <td style="padding:10px;border-bottom:1px solid #f0f0f0;color:#c86f45;">
                    ${(h.data_reforco && h.data_reforco !== '0000-00-00') ? formatarData(h.data_reforco) : '---'}
                </td>
            </tr>
        `).join('');

        tbody.innerHTML = linhas;
        if (pdfTbody) pdfTbody.innerHTML = linhas;

    } catch (e) {
        console.error('Erro ao carregar histórico médico:', e);
    }
}

function sortHistoricoMedico(col) {
    if (sortColMed === col) {
        sortOrdMed = sortOrdMed === 'DESC' ? 'ASC' : 'DESC';
    } else {
        sortColMed = col;
        sortOrdMed = 'ASC';
    }

    const cols = ['data_intervencao', 'procedimento', 'veterinario', 'data_reforco'];
    cols.forEach(c => {
        const iconEl = document.getElementById('sort-med-' + c);
        if (!iconEl) return;
        if (c === sortColMed) {
            iconEl.innerHTML  = `<i class="fa fa-chevron-${sortOrdMed === 'ASC' ? 'up' : 'down'}"></i>`;
            iconEl.style.opacity = '1';
            iconEl.style.color   = '#c86f45';
        } else {
            iconEl.innerHTML  = '<i class="fa fa-sort"></i>';
            iconEl.style.opacity = '0.3';
            iconEl.style.color   = 'inherit';
        }
    });

    carregarHistoricoMedico(animalId);
}

async function carregarBoletimVacinas(id) {
    const res       = await fetch(`../medicina/api.php?action=history_animal&animal_id=${id}`);
    const historico = await res.json();
    const container = document.getElementById('vax-grid');
    if (!container) return;
    container.innerHTML = '';

    const vacinasApenas = historico.filter(h => h.procedimento.toLowerCase().includes('vacina'));
    const ultimasDoses  = {};
    vacinasApenas.forEach(v => {
        const nome = v.procedimento.replace('Vacina: ', '').trim();
        if (!ultimasDoses[nome]) ultimasDoses[nome] = v;
    });

    const tipos = Object.keys(ultimasDoses);
    if (tipos.length === 0) {
        container.innerHTML = '<p style="color:#999;font-style:italic;grid-column:1/-1;padding:10px;">Nenhuma vacina registada.</p>';
        return;
    }

    tipos.forEach(tipo => {
        const dose      = ultimasDoses[tipo];
        const hoje      = new Date();
        const dataRef   = dose.data_reforco && dose.data_reforco !== '0000-00-00'
                            ? new Date(dose.data_reforco) : null;
        let statusHtml  = '';
        let corIcone    = '#82b3a4';
        let icone       = 'fa-syringe';

        if (tipo.toLowerCase().includes('raiva'))      { icone = 'fa-microchip'; corIcone = '#c86f45'; }
        if (tipo.toLowerCase().includes('polivalente')) { icone = 'fa-shield';    corIcone = '#5d9cec'; }

        if (dataRef) {
            statusHtml = dataRef < hoje
                ? '<span class="vax-status vax-expired">Expirada</span>'
                : '<span class="vax-status vax-ok">Em dia</span>';
        } else {
            statusHtml = '<span class="vax-status vax-waiting">Sem reforço</span>';
        }

        container.innerHTML += `
            <div class="vax-item">
                <div class="vax-icon" style="background:${corIcone}20;color:${corIcone}">
                    <i class="fa ${icone}"></i>
                </div>
                <div class="vax-info">
                    <strong>${tipo}</strong>
                    <span>Toma: ${formatarData(dose.data_intervencao)}</span>
                </div>
                ${statusHtml}
            </div>`;
    });
}

async function carregarPadrinhosAtuais(nomeAnimal) {
    try {
        const res       = await fetch(`../padrinhos/api.php?action=list&search=${encodeURIComponent(nomeAnimal)}`);
        const data      = await res.json();
        const container = document.getElementById('view-padrinhos-lista');
        if (!container) return;

        if (data.items && data.items.length > 0) {
            container.innerHTML = data.items.map(p => `
                <a href="../perfilPessoa/index.html?id=${p.pessoa_id}" class="badge-role blue"
                   style="text-decoration:none;padding:6px 12px;font-size:0.8rem;">
                    <i class="fa fa-user"></i> #${p.pessoa_id} — ${p.padrinho_nome}
                </a>`).join('');
        } else {
            container.innerHTML = '<span style="color:#999;font-style:italic;font-size:.85rem;">Sem padrinhos registados.</span>';
        }
    } catch (e) { console.error('Erro Padrinhos:', e); }
}

function abrirModalVacina() {
    Modals.open({
        title: 'Nova Vacinação: ' + dadosAtuais.nome,
        theme: 'teal',
        columns: 2,
        fields: [
            { type: 'hidden', name: 'animal_id', value: animalId },
            { label: 'Tipo de Vacina', name: 'procedimento', type: 'select',
              options: [
                  { label: 'Raiva',         value: 'Vacina: Raiva'        },
                  { label: 'Polivalente',   value: 'Vacina: Polivalente'  },
                  { label: 'Leishmaniose',  value: 'Vacina: Leishmaniose' },
                  { label: 'Tosse do Canil', value: 'Vacina: Outra'       },
              ] },
            { label: 'Data da Toma', name: 'data_intervencao', type: 'date', required: true,
              value: new Date().toISOString().split('T')[0] },
            { label: 'Próximo Reforço', name: 'data_reforco', type: 'date' },
            { label: 'Veterinário/Clínica', name: 'veterinario', fullWidth: true },
        ],
        onSave: async (formData) => {
            try {
                const res    = await fetch('../medicina/api.php?action=save', { method: 'POST', body: formData });
                const result = await res.json();
                if (result.status === 'success') {
                    Modals.close();
                    Modals.showToast('Vacina registada com sucesso!', 'success');
                    carregarBoletimVacinas(animalId);
                    carregarHistoricoMedico(animalId);
                } else {
                    Modals.showToast('Erro: ' + result.message, 'error');
                }
            } catch (e) {
                Modals.showToast('Erro na ligação ao guardar vacina.', 'error');
            }
        },
    });
}



async function definirFotoPrincipal(nomeArquivo) {
    const res = await fetch(`../static/api/galeria.php?action=set_main&id=${animalId}&tipo=animal&arquivo=${nomeArquivo}`);
    const result = await res.json();
    if (result.status === 'success') {
        Modals.showToast('Foto de perfil atualizada!');
        document.getElementById('view-foto').src = `../pdf/${nomeArquivo}`;
        dadosAtuais.foto = nomeArquivo;
        carregarGaleria(animalId, 'animal');
    }
}

function abrirModalUpload(id, tipo) {
    Modals.open({
        title: 'Anexar Documento ou Foto',
        theme: 'teal',
        fields: [
            { name: 'entidade_id',   type: 'hidden', value: id   },
            { name: 'entidade_tipo', type: 'hidden', value: tipo },
            { label: 'Descrição',  name: 'label',   required: true, placeholder: 'Ex: Raio-X, Vacinas...' },
            { label: 'Arquivo',    name: 'arquivo',  type: 'file', accept: '.pdf,image/*', required: true },
        ],
        submitText: 'Enviar agora',
        onSave: async (formData) => {
            const res = await fetch('../static/api/galeria.php?action=upload', { method: 'POST', body: formData });
            const result = await res.json();
            if (result.status === 'success') {
                Modals.close();
                Modals.showToast('Arquivo salvo com sucesso!');
                carregarGaleria(id, tipo);
            } else {
                Modals.showToast('Erro no upload: ' + result.message, 'error');
            }
        },
    });
}

async function eliminarArquivo(arqId, entidadeId, tipo) {
    if (!confirm('Tem certeza que deseja apagar este documento?')) return;
    
    const res = await fetch(`../static/api/galeria.php?action=delete&id=${arqId}`);
    const result = await res.json();
    
    if (result.status === 'success') {
        Modals.showToast('Arquivo removido.');
        
        if (dadosAtuais.foto === result.deleted_filename) {
            dadosAtuais.foto = null;
            document.getElementById('view-foto').src = 'placehold_dog.png';
        }
        
        carregarGaleria(entidadeId, tipo);
    }
}

async function gerarPerfilPDF() {
    Modals.showToast('A preparar ficha técnica em PDF...', 'info', 5000);
    const template = document.getElementById('perfil-pdf-template');

    const setTexto = (id, texto) => { const el = document.getElementById(id); if (el) el.innerText = texto || '---'; };

    setTexto('pdf-animal-nome-capa',   dadosAtuais.nome);
    setTexto('pdf-animal-nome-titulo', dadosAtuais.nome);
    setTexto('pdf-data-geracao',       new Date().toLocaleDateString('pt-PT'));
    setTexto('pdf-id', animalId);

    ['especie','raca','genero','cor','porte','pelo','data_esterilizacao','local_esterilizacao',
     'vacina','chip','clinica_responsavel','localizacao','modo_entrada','data_entrada',
     'data_adocao','id_adotante','padrinho'].forEach(c => setTexto('pdf-' + c, dadosAtuais[c]));

    setTexto('pdf-idade',        calcularIdade(dadosAtuais.data_nascimento));
    setTexto('pdf-esterilizado', parseInt(dadosAtuais.esterilizado) ? 'Sim' : 'Não');
    setTexto('pdf-adotado',      parseInt(dadosAtuais.adotado)      ? 'Sim' : 'Não');

    const pdfFoto = document.getElementById('pdf-animal-foto');
    if (pdfFoto) {
        await new Promise(resolve => {
            const t = setTimeout(resolve, 2000);
            pdfFoto.onload  = () => { clearTimeout(t); resolve(); };
            pdfFoto.onerror = () => { clearTimeout(t); resolve(); };
            pdfFoto.src = dadosAtuais.foto ? `../pdf/${dadosAtuais.foto}` : 'placehold_dog.png';
            if (pdfFoto.complete) { clearTimeout(t); resolve(); }
        });
    }

    const hide = (sel) => { const el = document.querySelector(sel); if (el) el.style.display = 'none'; };
    const show = (sel) => { const el = document.querySelector(sel); if (el) el.style.display = 'block'; };

    hide('.content-container'); hide('#header'); hide('#footer'); hide('.page-banner');
    template.style.display = 'block';
    window.scrollTo(0, 0);
    await new Promise(r => setTimeout(r, 1000));

    const opt = {
        margin: [0, 0, 0, 0],
        filename: `Ficha_Tecnica_${dadosAtuais.nome}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, letterRendering: true, scrollY: 0 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] },
    };

    const restore = () => {
        template.style.display = 'none';
        show('.content-container'); show('#header'); show('#footer'); show('.page-banner');
        window.scrollTo(0, 0);
    };

    html2pdf().set(opt).from(template).save()
        .then(() => { Modals.showToast('Ficha Técnica exportada com sucesso!', 'success'); restore(); })
        .catch(err => { console.error('Erro PDF:', err); Modals.showToast('Erro ao gerar PDF', 'error'); restore(); });
}