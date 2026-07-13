class ModalManager {
    constructor() {
        this.overlay = null;
        this.toastContainer = null;
        this.init();
    }

    init() {
        let modalCont = document.getElementById('dynamic-modal-container');
        if (!modalCont) {
            modalCont = document.createElement('div');
            modalCont.id = 'dynamic-modal-container';
            modalCont.className = 'modal-overlay';
            document.body.appendChild(modalCont);
            modalCont.addEventListener('click', (e) => {
                if (e.target === modalCont) this.close();
            });
        }
        this.overlay = modalCont;

        let toastCont = document.getElementById('dynamic-toast-container');
        if (!toastCont) {
            toastCont = document.createElement('div');
            toastCont.id = 'dynamic-toast-container';
            toastCont.style.cssText = "position:fixed; top:20px; right:20px; z-index:10005; display:flex; flex-direction:column; gap:10px; pointer-events:none;";
            document.body.appendChild(toastCont);
        }
        this.toastContainer = toastCont;
    }


    showToast(message, type = 'success', duration = 3000) {
        const toast = document.createElement('div');
        
        toast.className = `toast-notification ${type}`;
        
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        const icon = icons[type] || icons.success;

        toast.innerHTML = `
            <div class="toast-content">
                <i class="fa ${icon}"></i>
                <span>${message}</span>
            </div>
        `;

        this.toastContainer.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 500);
        }, duration);
    }

    /**
     * @param {Object} config - title, size, columns, fields, submitText, onSave, onRender
     */
    open(config) {
            const { 
                title = "Novo Registo", 
                size = "",
                theme = "", 
                columns = 2, 
                fields = [], 
                submitText = "Guardar", 
                onSave = () => {},
                onRender = () => {}
            } = config;

            this.overlay.innerHTML = `
                <div class="modal-box ${size} ${theme}">
                    <div class="modal-header">
                        <h3 id="modalTitle">${title}</h3>
                        <!-- Botão X para fechar -->
                        <button type="button" class="close-x" id="btn-modal-x">&times;</button>
                    </div>
                
                    <form id="dynamic-modal-form">
                        <div class="form-grid cols-${columns}">
                            ${fields.map(f => this.renderField(f)).join('')}
                        </div>
                        
                        <div class="modal-footer">
                            <button type="button" class="btn-cancel" id="btn-modal-close">Cancelar</button>
                            <button type="submit" class="btn-submit">${submitText}</button>
                        </div>
                    </form>
                </div>
            `;

            this.overlay.classList.add('active');

            document.getElementById('btn-modal-x').onclick = () => this.close();
            document.getElementById('btn-modal-close').onclick = () => this.close();

            const form = document.getElementById('dynamic-modal-form');
            form.onsubmit = (e) => {
                e.preventDefault();

                this.syncRichText();

                if (!form.checkValidity()) {
                    form.reportValidity();
                    this.showToast("Preencha os campos obrigatórios.", "error");
                    return;
                }
                onSave(new FormData(form));
            };
            
            PatappUI.initSelects(this.overlay); 
            onRender();
        }

    renderField(f) {
        if (f.type === 'hidden') return `<input type="hidden" name="${f.name}" id="${f.id || f.name}" value="${f.value || ''}">`;

        const common = `name="${f.name}" id="${f.id || f.name}" ${f.required ? 'required' : ''}`;
        let inputHtml = '';

        if (f.type === 'section') {
            return `<div class="modal-section-header full-width">
                        <i class="fa ${f.icon || 'fa-chevron-right'}"></i>
                        <span>${f.label}</span>
                    </div>`;
        }

        switch (f.type) {
            case 'info':
                return `<p class="modal-info-text">${f.label}</p>`;
            
            case 'select':
                inputHtml = `<select ${common}>${f.options.map(o => `<option value="${o.value}" ${f.value == o.value ? 'selected' : ''}>${o.label}</option>`).join('')}</select>`;
                break;

            case 'textarea':
                inputHtml = `<textarea ${common} placeholder="${f.placeholder || ''}">${f.value || ''}</textarea>`;
                break;

            case 'cards':
                return `
                <div class="role-selector-grid full-width">
                    ${f.options.map(opt => `
                        <div class="role-option-card ${opt.class || ''}" onclick="${opt.onClick}">
                            <i class="fa ${opt.icon}"></i>
                            <div class="role-card-text">
                                <span>${opt.label}</span>
                                <p>${opt.desc || ''}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>`;

            case 'toggle':
                return `
                <div class="${f.fullWidth ? 'input-group full-width' : 'input-group'}" style="flex-direction: row; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid #f1f5f9;">
                    <label style="margin:0; cursor:pointer;" for="${f.id || f.name}">${f.label}</label>
                    <label class="switch">
                        <input type="checkbox" name="${f.name}" id="${f.id || f.name}" ${f.value ? 'checked' : ''}>
                        <span class="slider"></span>
                    </label>
                </div>`;
            
            case 'file':
                inputHtml = `<input type="file" name="${f.name}" id="${f.id || f.name}" accept="${f.accept || '.pdf'}">`;
                break;

            case 'rich-text':
                return `
                <div class="rich-editor-container full-width">
                    <div class="editor-toolbar">
                        <!-- Tamanho -->
                        <div class="toolbar-group">
                            <button type="button" class="editor-btn" onclick="Modals.changeFontSize(-1)">-</button>
                            <input type="text" id="font-size-display" value="16" readonly style="width:25px; border:none; text-align:center; font-weight:bold; font-size:0.8rem;">
                            <button type="button" class="editor-btn" onclick="Modals.changeFontSize(1)">+</button>
                        </div>

                        <!-- Estilos -->
                        <div class="toolbar-group">
                            <button type="button" class="editor-btn" onclick="Modals.exec('bold')"><i class="fa fa-bold"></i></button>
                            <button type="button" class="editor-btn" onclick="Modals.exec('italic')"><i class="fa fa-italic"></i></button>
                            <button type="button" class="editor-btn" onclick="Modals.exec('underline')"><i class="fa fa-underline"></i></button>
                        </div>

                        <!-- Cores -->
                        <div class="toolbar-group">
                            <button type="button" class="editor-btn" style="position:relative;">
                                <i class="fa fa-font"></i>
                                <div id="preview-text-color" class="color-indicator" style="background: #000;"></div>
                                <input type="color" style="position:absolute; opacity:0; inset:0; cursor:pointer;" onchange="Modals.exec('foreColor', this.value); document.getElementById('preview-text-color').style.backgroundColor = this.value;">
                            </button>
                            <button type="button" class="editor-btn" style="position:relative;">
                                <i class="fa fa-pencil"></i>
                                <div id="preview-bg-color" class="color-indicator" style="background: #fff;"></div>
                                <input type="color" value="#ffffff" style="position:absolute; opacity:0; inset:0; cursor:pointer;" onchange="Modals.exec('hiliteColor', this.value); document.getElementById('preview-bg-color').style.backgroundColor = this.value;">
                            </button>
                        </div>

                        <!-- Listas e Media -->
                        <div class="toolbar-group">
                            <button type="button" class="editor-btn" onclick="Modals.exec('insertUnorderedList')"><i class="fa fa-list-ul"></i></button>
                            <button type="button" class="editor-btn" onclick="document.getElementById('editor-img-upload').click()"><i class="fa fa-image"></i></button>
                            <input type="file" id="editor-img-upload" style="display:none" accept="image/*" onchange="Modals.handleImageUpload(event)">
                        </div>

                        <!-- Histórico (Undo/Redo) -->
                        <div class="toolbar-group">
                            <button type="button" class="editor-btn" onclick="Modals.exec('undo')" title="Anular"><i class="fa fa-undo"></i></button>
                            <button type="button" class="editor-btn" onclick="Modals.exec('redo')" title="Refazer"><i class="fa fa-repeat"></i></button>
                        </div>
                    </div>

                    <div id="rich-editor" class="rich-editor" contenteditable="true">${f.value || ''}</div>
                    <input type="hidden" name="${f.name}" id="rich-text-input">
                </div>`;

            default:
                const minAttr = f.min !== undefined ? `min="${f.min}"` : '';
                const stepAttr = (f.type === 'number') ? 'step="0.01"' : '';
                
                inputHtml = `<input type="${f.type || 'text'}" ${common} value="${f.value || ''}" 
                            placeholder="${f.placeholder || ''}" ${minAttr} ${stepAttr}>`;
        }

        const wrapperClass = f.fullWidth ? 'input-group full-width' : 'input-group';
        return `<div class="${wrapperClass}"><label>${f.label}</label>${inputHtml}</div>`;
    }

    close() {
        this.overlay.classList.remove('active');
    }


    handleImageUpload(event) {
        const file = event.target.files[0];
        const reader = new FileReader();
        reader.onload = (e) => {
            document.getElementById('rich-editor').focus();
            document.execCommand('insertImage', false, e.target.result);
        };
        reader.readAsDataURL(file);
    }

    syncRichText() {
        const editor = document.getElementById('rich-editor');
        const hiddenInput = document.getElementById('rich-text-input');
        if (editor && hiddenInput) {
            hiddenInput.value = editor.innerHTML; 
        }
    }


    exec(command, value = null) {
            const editor = document.getElementById('rich-editor');
            editor.focus();
            document.execCommand(command, false, value);
        }

        changeFontSize(delta) {
            const display = document.getElementById('font-size-display');
            let currentSize = parseInt(display.value) + (delta * 2);
            if (currentSize < 8) currentSize = 8;
            if (currentSize > 72) currentSize = 72;
            display.value = currentSize;

            const selection = window.getSelection();
            if (selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                const span = document.createElement("span");
                span.style.fontSize = currentSize + "px";
                
                if (!selection.isCollapsed) {
                    const contents = range.extractContents();
                    span.appendChild(contents);
                    range.insertNode(span);
                }
            }
    }

    changeFontSize(delta) {
        const display = document.getElementById('font-size-display');
        let newSize = parseInt(display.value) + (delta * 2); 
        if (newSize < 8) newSize = 8;
        if (newSize > 80) newSize = 80;
        display.value = newSize;

        const selection = window.getSelection();
        if (!selection.rangeCount) return;

        const span = document.createElement("span");
        span.style.fontSize = newSize + "px";
        
        const range = selection.getRangeAt(0);
        
        if (!selection.isCollapsed) {
            document.execCommand('fontSize', false, "7"); 
            const fonts = document.getElementById('rich-editor').getElementsByTagName("font");
            for (let i = 0; i < fonts.length; i++) {
                if (fonts[i].size == "7") {
                    fonts[i].removeAttribute("size");
                    fonts[i].style.fontSize = newSize + "px";
                }
            }
        }
    }

    handleImageUpload(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const imgHtml = `<img src="${e.target.result}" tabindex="0">`;
            this.exec('insertHTML', imgHtml);
        };
        reader.readAsDataURL(file);
    }

    syncRichText() {
        const editor = document.getElementById('rich-editor');
        const hiddenInput = document.getElementById('rich-text-input');
        if (editor && hiddenInput) {
            hiddenInput.value = editor.innerHTML;
        }
    }


}

    const Modals = new ModalManager();