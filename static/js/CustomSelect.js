const PatappUI = {
    activeTrigger: null,
    activeOptions: null,
    isTicking: false,

    initSelects(container = document) {
        const selects = container.querySelectorAll('select:not(.patapp-hidden)');
        
        selects.forEach(select => {
            if (select.closest('.patapp-select-wrapper')) return;

            const wrapper = document.createElement('div');
            wrapper.className = 'patapp-select-wrapper';
            
            const trigger = document.createElement('div');
            trigger.className = 'patapp-select-trigger';
            const selectedText = select.options[select.selectedIndex]?.text || "Selecionar...";
            trigger.innerHTML = `<span class="current-value">${selectedText}</span><i class="fa fa-chevron-down"></i>`;
            
            const optionsContainer = document.createElement('div');
            optionsContainer.className = 'patapp-options';
            
            Array.from(select.options).forEach((opt, index) => {
                const optionDiv = document.createElement('div');
                optionDiv.className = `patapp-option ${select.selectedIndex === index ? 'selected' : ''}`;
                optionDiv.innerText = opt.text;
                
                optionDiv.onclick = (e) => {
                    e.stopPropagation();
                    select.value = opt.value;
                    trigger.querySelector('.current-value').innerText = opt.text;
                    optionsContainer.querySelectorAll('.patapp-option').forEach(el => el.classList.remove('selected'));
                    optionDiv.classList.add('selected');
                    fecharTodosSelects();
                    select.dispatchEvent(new Event('change'));
                };
                optionsContainer.appendChild(optionDiv);
            });

            optionsContainer.addEventListener('wheel', (e) => {
                const scrollPos = optionsContainer.scrollTop;
                const scrollHeight = optionsContainer.scrollHeight;
                const height = optionsContainer.clientHeight;
                const delta = e.deltaY;
                if ((delta > 0 && scrollPos + height >= scrollHeight) || (delta < 0 && scrollPos <= 0)) {
                    e.preventDefault();
                }
            }, { passive: false });

            select.classList.add('patapp-hidden');
            select.parentNode.insertBefore(wrapper, select);
            wrapper.appendChild(select);
            wrapper.appendChild(trigger);
            document.body.appendChild(optionsContainer);

            trigger.onclick = (e) => {
                e.stopPropagation();
                const isOpen = wrapper.classList.contains('open');

                if (isOpen) {
                    fecharTodosSelects();
                } else {
                    fecharTodosSelects();
                    wrapper.classList.add('open');
                    optionsContainer.classList.add('active');
                    
                    PatappUI.activeTrigger = trigger;
                    PatappUI.activeOptions = optionsContainer;
                    
                    atualizarPosicaoInstantanea();
                }
            };
        });
    }
};

function atualizarPosicaoInstantanea() {
    if (!PatappUI.activeTrigger || !PatappUI.activeOptions) return;

    const rect = PatappUI.activeTrigger.getBoundingClientRect();
    
    const x = Math.round(rect.left);
    const y = Math.round(rect.bottom + 8);
    const largura = Math.round(rect.width);
    
    PatappUI.activeOptions.style.width = largura + 'px';
    PatappUI.activeOptions.style.transform = `translate(${x}px, ${y}px)`;
    
    PatappUI.isTicking = false;
}

function fecharTodosSelects() {
    document.querySelectorAll('.patapp-select-wrapper').forEach(w => w.classList.remove('open'));
    document.querySelectorAll('.patapp-options').forEach(o => o.classList.remove('active'));
    PatappUI.activeTrigger = null;
    PatappUI.activeOptions = null;
}

window.addEventListener('scroll', () => {
    if (!PatappUI.isTicking && PatappUI.activeTrigger) {
        window.requestAnimationFrame(atualizarPosicaoInstantanea);
        PatappUI.isTicking = true;
    }
}, true);

window.addEventListener('resize', atualizarPosicaoInstantanea);

document.addEventListener('click', (e) => {
    if (!e.target.closest('.patapp-select-wrapper') && !e.target.closest('.patapp-options')) {
        fecharTodosSelects();
    }
});

document.addEventListener('DOMContentLoaded', () => PatappUI.initSelects());
window.PatappUI = PatappUI;