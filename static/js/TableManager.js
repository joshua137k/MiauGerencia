class TableManager {
    constructor(config) {
        this.containerId = config.containerId;
        this.apiEndpoint = config.apiEndpoint;
        this.columns = config.columns;
        this.actions = config.actions || [];
        this.addButton = config.addButton;
        this.themeColor = config.themeColor || 'teal';
        this.filters = config.filters || [];
        this.allowMosaic = config.allowMosaic || false; 
        this.mosaicRender = config.mosaicRender || null; 

        this.searchFields = config.searchFields || [];

        this.state = {
            page: 1,
            search: '',
            searchField: 'all',
            sort: config.defaultSort || 'id',
            order: config.defaultOrder || 'DESC',
            extraFilters: config.extraFilters || {},
            viewMode: config.defaultView || 'table'
        };

        this.debounceTimer = null;
        this.init();
    }

init() {
    const container = document.getElementById(this.containerId);
    if (!container) return;

    const switcherHtml = this.allowMosaic ? `
        <div class="tm-view-switcher">
            <button class="tm-view-btn ${this.state.viewMode === 'table' ? 'active' : ''}" data-mode="table" title="Vista de Tabela"><i class="fa fa-list"></i></button>
            <button class="tm-view-btn ${this.state.viewMode === 'mosaic' ? 'active' : ''}" data-mode="mosaic" title="Vista de Mosaico"><i class="fa fa-th-large"></i></button>
        </div>
    ` : '';

    container.innerHTML = `
        <div class="management-bar">
            <div class="search-controls">
                ${switcherHtml}
                <div class="search-area">
                    <i class="fa fa-search"></i>
                    <input type="text" id="tm-search-input" placeholder="Pesquisar...">
                </div>
                ${this.filters.length > 0 ? `<button class="btn-filter-toggle" id="tm-toggle-filters"><i class="fa fa-filter"></i></button>` : ''}
            </div>
            ${this.addButton ? `<button class="btn-add ${this.themeColor}" id="tm-btn-add"><i class="fa ${this.addButton.icon}"></i> ${this.addButton.label}</button>` : ''}
        </div>
        
        <div class="tm-filters-drawer" id="tm-filters-drawer-${this.containerId}"></div>

        <!-- CONTENTOR DA TABELA -->
        <div class="table-responsive" id="tm-table-wrapper-${this.containerId}" style="${this.state.viewMode === 'mosaic' ? 'display:none' : ''}">
            <table class="data-table">
                <thead><tr id="tm-header-row"></tr></thead>
                <tbody id="tm-body"></tbody>
            </table>
        </div>

        <!-- CONTENTOR DO MOSAICO -->
        <div class="tm-mosaic-grid" id="tm-mosaic-${this.containerId}" style="${this.state.viewMode === 'table' ? 'display:none' : 'display:grid'}"></div>

        <div class="pagination-area" id="tm-pagination"></div>
    `;

    this.renderHeader();
    this.renderFilters(); 
    this.setupEvents();
    this.loadData();
}


    renderFilters() {
        const drawer = document.getElementById(`tm-filters-drawer-${this.containerId}`);
        if (!this.filters || this.filters.length === 0) return;

        this.filters.forEach(f => {
            const wrap = document.createElement('div');
            wrap.className = "filter-item";
            wrap.innerHTML = `<label>${f.label}</label>`;
            
            const select = document.createElement('select');
            select.innerHTML = `<option value="">Todos</option>` + 
                f.options.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
            
            select.onchange = (e) => {
                this.state.extraFilters[f.key] = e.target.value;
                this.state.page = 1;
                this.loadData();
            };

            wrap.appendChild(select);
            drawer.appendChild(wrap);
        });

        const resetWrap = document.createElement('div');
        resetWrap.className = "filter-item reset-item";
        
        resetWrap.innerHTML = `<label style="visibility:hidden; margin-bottom: 8px;">Reset</label>`;

        const resetBtn = document.createElement('button');
        resetBtn.className = "btn-tm-reset";
        resetBtn.title = "Limpar Filtros";
        resetBtn.innerHTML = '<i class="fa fa-undo"></i>';
        
        resetBtn.onclick = () => {
            this.state.extraFilters = {};
            this.state.page = 1;

            const selects = drawer.querySelectorAll('select');
            selects.forEach(s => {
                s.value = "";
                const wrapper = s.closest('.patapp-select-wrapper');
                if (wrapper) {
                    const triggerSpan = wrapper.querySelector('.current-value');
                    if (triggerSpan) triggerSpan.innerText = "Todos";
                    wrapper.querySelectorAll('.patapp-option').forEach(opt => opt.classList.remove('selected'));
                }
            });

            this.loadData();
        };

        resetWrap.appendChild(resetBtn);
        drawer.appendChild(resetWrap);
    }



    renderSearchSelector() {
        if (this.searchFields.length === 0) return '';
        return `
            <select id="tm-search-field" style="margin-left:10px; border-radius:15px; border:1px solid #ddd; padding:5px; font-size:0.85rem;">
                <option value="all">Procurar em Tudo</option>
                ${this.searchFields.map(f => `<option value="${f.key}">${f.label}</option>`).join('')}
            </select>
        `;
    }

    renderHeader() {
        const headerRow = document.getElementById('tm-header-row');
        headerRow.innerHTML = this.columns.map(col => {
            const isSorting = this.state.sort === col.key;
            const icon = isSorting ? (this.state.order === 'ASC' ? 'fa-chevron-up' : 'fa-chevron-down') : 'fa-sort';
            const sortAttr = col.sortable ? `style="cursor:pointer" onclick="window['${this.containerId}'].sortBy('${col.key}')"` : '';

            return `<th ${sortAttr}>
                ${col.label} 
                ${col.sortable ? `<span class="sort-arrow ${isSorting ? 'active' : ''}" style="margin-left:5px; opacity:${isSorting ? '1' : '0.3'}"><i class="fa ${icon}"></i></span>` : ''}
            </th>`;
        }).join('') + (this.actions.length > 0 ? '<th>Ações</th>' : '');
    }

    renderRows(items) {
        if (this.state.viewMode === 'mosaic' && this.mosaicRender) {
            const mosaicCont = document.getElementById(`tm-mosaic-${this.containerId}`);
            mosaicCont.innerHTML = items.length ? items.map(item => this.mosaicRender(item)).join('') : '<p style="grid-column: 1/-1; text-align:center; padding:20px;">Sem resultados.</p>';
        } else {
            const tbody = document.getElementById('tm-body');
            tbody.innerHTML = items.length ? '' : '<tr><td colspan="100%" style="text-align:center">Sem resultados.</td></tr>';
            
            items.forEach(item => {
                const tr = document.createElement('tr');
                let rClass = '';
                if (item.estado_quotas === 'Em atraso' || item.estado_pagamento === 'Em atraso') {
                    rClass += ' linha-atrasada';
                }

                if (rClass.trim()) {
                    tr.className = rClass.trim();
                }
                let colsHtml = this.columns.map(col => `<td>${col.render ? col.render(item) : (item[col.key] || '---')}</td>`).join('');
                if (this.actions.length) {
                    colsHtml += `<td class="actions-cell">`;
                    this.actions.forEach((act, idx) => {
                        colsHtml += `<button class="btn-mini ${act.class || ''}" onclick="window['${this.containerId}'].execAction(${idx}, ${item.id})"><i class="fa ${act.icon}"></i></button>`;
                    });
                    colsHtml += `</td>`;
                }
                tr.innerHTML = colsHtml;
                tbody.appendChild(tr);
            });
        }
    }

    async loadData() {
        const tbody = document.getElementById('tm-body');
        tbody.innerHTML = '<tr><td colspan="100%" style="text-align:center">A carregar dados...</td></tr>';

        const params = new URLSearchParams({
            action: 'list',
            page: this.state.page,
            search: this.state.search,
            searchField: this.state.searchField,
            sort: this.state.sort,
            order: this.state.order,
            ...this.state.extraFilters
        });

        try {
            const res = await fetch(`${this.apiEndpoint}?${params.toString()}`);
            const data = await res.json();

            this.renderRows(data.items || []);
            this.renderPagination(data.totalPages);
            
        } catch (e) { 
            console.error("Erro TableManager:", e); 
            tbody.innerHTML = '<tr><td colspan="100%" style="text-align:center; color:red;">Erro ao carregar dados.</td></tr>';
        }
    }

    renderPagination(total) {
        const pag = document.getElementById('tm-pagination');
        if (!pag) return;
        pag.innerHTML = '';

        if (total <= 1) return;

        const currentPage = this.state.page;
        const delta = 2; 
        const range = [];
        const rangeWithDots = [];

        for (let i = 1; i <= total; i++) {
            if (
                i === 1 ||                          
                i === total ||                      
                (i >= currentPage - delta && i <= currentPage + delta) 
            ) {
                range.push(i);
            }
        }

        let l;
        for (let i of range) {
            if (l) {
                if (i - l === 2) {
                    rangeWithDots.push(l + 1);
                } else if (i - l !== 1) {
                    rangeWithDots.push('...');
                }
            }
            rangeWithDots.push(i);
            l = i;
        }

        const prevBtn = document.createElement('span');
        prevBtn.className = `page-dot ${currentPage === 1 ? 'disabled' : ''}`;
        prevBtn.innerHTML = '<i class="fa fa-chevron-left"></i>';
        if (currentPage > 1) {
            prevBtn.onclick = () => { this.state.page--; this.loadData(); };
        }
        pag.appendChild(prevBtn);

        rangeWithDots.forEach(p => {
            const span = document.createElement('span');
            
            if (p === '...') {
                span.className = 'page-dot dots';
                span.innerText = '...';
                span.style.cursor = 'default';
                span.style.border = 'none';
            } else {
                span.className = `page-dot ${p === currentPage ? (this.themeColor === 'orange' ? 'active-orange' : 'active-gray') : ''}`;
                span.innerText = p;
                span.onclick = () => {
                    this.state.page = p;
                    this.loadData();
                };
            }
            pag.appendChild(span);
        });

        const nextBtn = document.createElement('span');
        nextBtn.className = `page-dot ${currentPage === total ? 'disabled' : ''}`;
        nextBtn.innerHTML = '<i class="fa fa-chevron-right"></i>';
        if (currentPage < total) {
            nextBtn.onclick = () => { this.state.page++; this.loadData(); };
        }
        pag.appendChild(nextBtn);
    }

    setupEvents() {
        window[this.containerId] = this;

        const btnToggle = document.getElementById('tm-toggle-filters');
        const drawer = document.getElementById(`tm-filters-drawer-${this.containerId}`);

        if (btnToggle && drawer) {
            btnToggle.onclick = () => {
                const isActive = drawer.classList.toggle('active');
                btnToggle.classList.toggle('active');

                if (isActive) {
                    setTimeout(() => {
                        if (typeof PatappUI !== 'undefined') {
                            PatappUI.initSelects(drawer);
                        } else {
                            console.error("PatappUI não encontrado! Verifica se o CustomSelect.js está carregado.");
                        }
                    }, 100);
                }
            };
        }

        const input = document.getElementById('tm-search-input');
        if (input) {
            input.oninput = (e) => {
                clearTimeout(this.debounceTimer);
                this.debounceTimer = setTimeout(() => {
                    this.state.search = e.target.value;
                    this.state.page = 1;
                    this.loadData();
                }, 500);
            };
        }


        if (this.addButton) document.getElementById('tm-btn-add').onclick = this.addButton.onClick;
    
        const viewBtns = document.querySelectorAll(`#${this.containerId} .tm-view-btn`);
        viewBtns.forEach(btn => {
            btn.onclick = () => {
                const mode = btn.dataset.mode;
                this.state.viewMode = mode;
                
                viewBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                
                document.getElementById(`tm-table-wrapper-${this.containerId}`).style.display = mode === 'table' ? 'block' : 'none';
                document.getElementById(`tm-mosaic-${this.containerId}`).style.display = mode === 'mosaic' ? 'grid' : 'none';
                
                this.loadData(); 
            };
        });
    
    
    }

    sortBy(key) {
        if (this.state.sort === key) {
            this.state.order = this.state.order === 'ASC' ? 'DESC' : 'ASC';
        } else {
            this.state.sort = key;
            this.state.order = 'ASC';
        }
        this.renderHeader();
        this.loadData();
    }

    execAction(idx, id) {
        if (this.actions[idx] && this.actions[idx].onClick) {
            this.actions[idx].onClick(id);
        }
    }

    refresh() { this.loadData(); }
}