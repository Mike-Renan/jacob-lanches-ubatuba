// ==========================================
// 1. TABELA DE TAXAS DE ENTREGA (UBATUBA - JACOB LANCHES)
// ==========================================
const tabelaTaxasEntrega = {
    "silop": 5,
    "umuarama": 5,
    "sumare": 5,
    "barra dos pescadores": 5,

    "mato dentro": 10,
    "cdhu": 10,
    "jd carolina": 10,
    "jd samambaia": 10,
    "jd samanbaia": 10,
    "bela vista": 10,
    "marafunda": 10,

    "ipiranguinha": 10,
    "morro das mocas": 10,
    "vale do sol": 10,
    "pq dos ministerios": 10,
    "parque dos ministerios": 10,

    "cachoeira dos macacos": 15,

    "horto": 25,
    "pe da serra": 25,
    "figueira": 25,
    "jipao": 25,
    "pipoca": 25,
    "colonia": 25,
    "emdurb": 25,

    "pereque acu": 8,

    "taquaral": 13,
    "angelin": 13,
    "sumidouro": 13,

    "pedreira alta": 10,
    "pedreira baixa": 10,
    "usina velha": 10,
    "ressaca": 10,

    "casanga": 30,
    "itamambuca": 30,

    "praia vermelha": 20,
    "barra seca": 20,

    "itagua": 10,
    "acarau": 10,

    "estufa 1": 10,
    "estufa i": 10,
    "estufa 2": 10,
    "estufa ii": 10,

    "sesmaria": 15,

    "praia grande": 15,
    "tenorio": 15,

    "toninhas": 20,

    "enseada": 30,
    "pereque mirim": 30,

    "pq vivamar": 10,
    "monte valerio": 15
};

const WHATSAPP_JACOB = '5512996762008';
const CHAVE_PIX_JACOB = '12991870761';

function normalizarTexto(texto) {
    return texto ? texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() : "";
}

function formatarNomeBairro(chave) {
    const especiais = {
        "silop": "SILOP",
        "cdhu": "CDHU",
        "jd carolina": "Jd. Carolina",
        "jd samambaia": "Jd. Samambaia",
        "jd samanbaia": "Jd. Samambaia",
        "pq dos ministerios": "Pq. dos Ministérios",
        "parque dos ministerios": "Pq. dos Ministérios",
        "pe da serra": "Pé da Serra",
        "emdurb": "EMDURB",
        "estufa 1": "Estufa I",
        "estufa i": "Estufa I",
        "estufa 2": "Estufa II",
        "estufa ii": "Estufa II",
        "pq vivamar": "Pq. Vivamar"
    };
    if (especiais[chave]) return especiais[chave];
    return chave.replace(/\b\w/g, l => l.toUpperCase());
}

function montarLinkComprovanteZap(numeroComanda, nomeCliente, valor, titularPix) {
    const titularLinha = titularPix ? `\n*Titular do Pix:* ${titularPix}` : '';
    const msg =
        `Olá! Segue o comprovante do *Pedido #${numeroComanda}* (Jacob Lanches).\n` +
        `*Cliente:* ${nomeCliente}${titularLinha}\n` +
        `*Valor:* R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
    return `https://wa.me/${WHATSAPP_JACOB}?text=${encodeURIComponent(msg)}`;
}

function exibirBotaoNovoPedido(telaRastreio) {
    if (!telaRastreio || document.getElementById('btnNovoPedido')) return;

    const blocoFinal = document.createElement('div');
    blocoFinal.className = "text-center mt-6 pt-4 border-t border-gray-200";
    blocoFinal.innerHTML = `
        <p class="text-green-600 font-bold mb-3">Seu pedido foi concluído! Bom apetite no Jacob Lanches!</p>
        <button id="btnNovoPedido" type="button" class="w-full sm:w-auto px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-xl shadow cursor-pointer transition">
            🍔 Fazer Novo Pedido
        </button>
    `;

    blocoFinal.querySelector('#btnNovoPedido').addEventListener('click', () => {
        localStorage.removeItem('meuPedidoJacobLanches');
        localStorage.removeItem('pixPendenteJacobLanches');
        window.location.reload();
    });

    telaRastreio.appendChild(blocoFinal);
}

// ==========================================
// 2. CONEXÃO SUPABASE (JACOB LANCHES)
// ==========================================
const SUPABASE_URL = 'https://eksgctmjzrghhdkitdpu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_RIYsPZYw9w7YoD1WHAfldw_4X6J9G3W';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
    }
});

let catalogoItens = [];
let valorFinalTotal = 0;
let taxaEntregaAtual = 0;

async function carregarCardapioDoBanco() {
    const { data, error } = await supabaseClient
        .from('cardapio')
        .select('*')
        .or('ativo.eq.true,ativo.is.null')
        .order('nome', { ascending: true });

    if (!error && Array.isArray(data)) {
        catalogoItens = data;
    }

    if (typeof window.gerarCamposDeItens === 'function') {
        window.gerarCamposDeItens();
    }
}

function verificarPix() {
    const metodo = document.getElementById('paymentMethod')?.value;
    const areaPix = document.getElementById('areaPix');
    if (areaPix) {
        areaPix.style.display = (metodo === 'Pix' || (metodo && metodo.toLowerCase().includes('pix'))) ? 'block' : 'none';
    }
}

window.alternarTipoPedido = function() {
    const tipoEl = document.querySelector('input[name="tipo_pedido"]:checked');
    const tipo = tipoEl ? tipoEl.value : 'entrega';
    const secaoEndereco = document.getElementById('secao-endereco');
    const inputEndereco = document.getElementById('clientAddress');
    const inputBairro = document.getElementById('clientNeighborhood');

    if (tipo === 'retirada') {
        if (secaoEndereco) secaoEndereco.style.display = 'none';
        if (inputEndereco) {
            inputEndereco.required = false;
            if (inputEndereco.value && inputEndereco.value !== 'Retirada no Balcão') {
                inputEndereco.dataset.valorAntigo = inputEndereco.value;
            }
            inputEndereco.value = 'Retirada no Balcão';
        }
        if (inputBairro) {
            inputBairro.required = false;
            if (inputBairro.value && inputBairro.value !== 'Balcão') {
                inputBairro.dataset.valorAntigo = inputBairro.value;
            }
            inputBairro.value = 'Balcão';
        }
    } else {
        if (secaoEndereco) secaoEndereco.style.display = 'grid';
        if (inputEndereco) {
            inputEndereco.required = true;
            if (inputEndereco.value === 'Retirada no Balcão') {
                inputEndereco.value = inputEndereco.dataset.valorAntigo || '';
            }
        }
        if (inputBairro) {
            inputBairro.required = true;
            if (inputBairro.value === 'Balcão') {
                inputBairro.value = (inputBairro.dataset.valorAntigo && inputBairro.dataset.valorAntigo !== 'Balcão')
                    ? inputBairro.dataset.valorAntigo
                    : '';
            }
        }
    }

    if (typeof window.calcularTotalGeral === 'function') {
        window.calcularTotalGeral();
    }
};

document.addEventListener("DOMContentLoaded", function() {
    const inputQuantidade = document.getElementById('itemQuantity');
    const containerItens = document.getElementById('containerItensDinamicos');
    const selectBebida = document.getElementById('itemBebida');
    const inputBairro = document.getElementById('clientNeighborhood');
    const selectPagamento = document.getElementById('paymentMethod');
    const spanTotal = document.getElementById('valorTotalExibicao');
    const exibicaoPix = document.getElementById('valorPixExibicao');
    const spanTaxaVisual = document.getElementById('textoTaxaEntrega');
    const spanTaxaResumo = document.getElementById('textoTaxaEntregaResumo');

    document.getElementById('btnCopiarPix')?.addEventListener('click', async () => {
        const chave = document.getElementById('chavePixTexto')?.textContent.trim() || CHAVE_PIX_JACOB;
        try {
            await navigator.clipboard.writeText(chave);
            alert('Chave Pix copiada!');
        } catch {
            alert('Copie a chave manualmente: ' + chave);
        }
    });

    function popularSelectBairros() {
        if (!inputBairro || inputBairro.tagName !== 'SELECT') return;
        const valorAtual = inputBairro.value;

        inputBairro.innerHTML = `<option value="" disabled selected>Selecione o bairro...</option>`;

        const chavesUnicas = new Map();
        Object.entries(tabelaTaxasEntrega).forEach(([chave, taxa]) => {
            const rotulo = formatarNomeBairro(chave);
            if (!chavesUnicas.has(rotulo)) {
                chavesUnicas.set(rotulo, { chave, taxa, rotulo });
            }
        });

        Array.from(chavesUnicas.values())
            .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
            .forEach(({ chave, taxa, rotulo }) => {
                const opt = document.createElement('option');
                opt.value = chave;
                opt.dataset.taxa = taxa;
                opt.textContent = `${rotulo} - R$ ${Number(taxa).toFixed(2).replace('.', ',')}`;
                inputBairro.appendChild(opt);
            });

        const optBalcao = document.createElement('option');
        optBalcao.value = 'Balcão';
        optBalcao.dataset.taxa = '0';
        optBalcao.textContent = 'Balcão (Retirada)';
        optBalcao.hidden = true;
        inputBairro.appendChild(optBalcao);

        if (valorAtual) inputBairro.value = valorAtual;
    }

    popularSelectBairros();

    document.querySelectorAll('input[name="tipo_pedido"]').forEach(radio => {
        radio.addEventListener('change', window.alternarTipoPedido);
    });
    window.alternarTipoPedido();

    if (selectPagamento) {
        selectPagamento.addEventListener('change', verificarPix);
        verificarPix();
    }

    window.gerarCamposDeItens = function() {
        if (!containerItens || !inputQuantidade) return;
        const qtd = parseInt(inputQuantidade.value) || 1;
        containerItens.innerHTML = '';

        let opcoesHtml = `<option value="" data-preco="0" disabled selected>Escolha um lanche ou porção...</option>`;
        catalogoItens.forEach(item => {
            opcoesHtml += `<option value="${item.nome}" data-preco="${item.preco}">${item.nome} - R$ ${parseFloat(item.preco).toFixed(2).replace('.', ',')}</option>`;
        });

        for (let i = 1; i <= qtd; i++) {
            const wrapper = document.createElement('div');
            wrapper.className = "bloco-lanche-item bg-amber-50/40 p-4 rounded-xl border border-amber-200 mb-4";
            const sufixo = qtd > 1 ? ` #${i}` : '';

            wrapper.innerHTML = `
                <div class="mb-3">
                    <label class="block text-sm font-bold text-gray-800 mb-1">Item${sufixo} *</label>
                    <select class="w-full p-2.5 border border-gray-300 rounded-xl bg-white lanche-select" required>
                        ${opcoesHtml}
                    </select>
                </div>

                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-1">Adicional${sufixo}</label>
                    <select class="w-full p-2.5 border border-gray-300 rounded-xl bg-white adicional-select">
                        <option value="Sem Adicional" data-preco="0">Sem adicional - Grátis</option>
                        <option value="Bacon Extra" data-preco="5">Bacon Extra - R$ 5,00</option>
                        <option value="Catupiry" data-preco="5">Catupiry - R$ 5,00</option>
                        <option value="Cheddar" data-preco="5">Cheddar - R$ 5,00</option>
                        <option value="Hambúrguer Extra" data-preco="10">Hambúrguer Extra - R$ 10,00</option>
                    </select>
                </div>
            `;

            wrapper.querySelector('.lanche-select').addEventListener('change', window.calcularTotalGeral);
            wrapper.querySelector('.adicional-select').addEventListener('change', window.calcularTotalGeral);
            containerItens.appendChild(wrapper);
        }

        window.calcularTotalGeral();
    };

    window.calcularTotalGeral = function() {
        let subtotalItens = 0;
        let totalAdicionais = 0;

        if (containerItens) {
            containerItens.querySelectorAll('.bloco-lanche-item').forEach(bloco => {
                const selectItem = bloco.querySelector('.lanche-select');
                const selectAdicional = bloco.querySelector('.adicional-select');

                if (selectItem && selectItem.selectedIndex > 0) {
                    subtotalItens += parseFloat(selectItem.options[selectItem.selectedIndex].getAttribute('data-preco')) || 0;
                }
                if (selectAdicional && selectAdicional.selectedIndex >= 0) {
                    totalAdicionais += parseFloat(selectAdicional.options[selectAdicional.selectedIndex].getAttribute('data-preco')) || 0;
                }
            });
        }

        let precoBebida = 0;
        if (selectBebida && selectBebida.selectedIndex > 0) {
            precoBebida = parseFloat(selectBebida.options[selectBebida.selectedIndex].getAttribute('data-preco')) || 0;
        }

        const tipoPedidoEl = document.querySelector('input[name="tipo_pedido"]:checked');
        const tipoPedido = tipoPedidoEl ? tipoPedidoEl.value : 'entrega';

        taxaEntregaAtual = 0;
        if (tipoPedido === 'entrega' && inputBairro && inputBairro.value && inputBairro.value !== 'Balcão') {
            const bairroSelecionado = normalizarTexto(inputBairro.value);
            if (tabelaTaxasEntrega.hasOwnProperty(bairroSelecionado)) {
                taxaEntregaAtual = tabelaTaxasEntrega[bairroSelecionado];
            }
        }

        valorFinalTotal = subtotalItens + totalAdicionais + precoBebida + taxaEntregaAtual;
        window.valorFinalTotal = valorFinalTotal;

        if (spanTotal) spanTotal.innerText = valorFinalTotal.toFixed(2).replace('.', ',');
        if (exibicaoPix) exibicaoPix.innerText = valorFinalTotal.toFixed(2).replace('.', ',');

        let textoTaxaHtml = '';
        let classeTaxa = 'text-xs mt-1 text-gray-500';

        if (tipoPedido === 'retirada') {
            textoTaxaHtml = `Retirada no Local: <strong>Grátis (R$ 0,00)</strong>`;
            classeTaxa = 'text-xs mt-1 text-green-600 font-semibold';
        } else if (taxaEntregaAtual > 0) {
            textoTaxaHtml = `Taxa de entrega: <strong>R$ ${taxaEntregaAtual.toFixed(2).replace('.', ',')}</strong>`;
            classeTaxa = 'text-xs mt-1 text-gray-700 font-semibold';
        } else if (inputBairro && inputBairro.value.trim() === "") {
            textoTaxaHtml = `Selecione o bairro para calcular a taxa de entrega`;
            classeTaxa = 'text-xs mt-1 text-gray-500';
        } else {
            textoTaxaHtml = `Taxa de entrega: <strong>Grátis / A combinar</strong>`;
            classeTaxa = 'text-xs mt-1 text-green-600 font-semibold';
        }

        if (spanTaxaVisual) {
            spanTaxaVisual.innerHTML = textoTaxaHtml;
            spanTaxaVisual.className = classeTaxa;
        }
        if (spanTaxaResumo) {
            spanTaxaResumo.innerHTML = textoTaxaHtml;
            spanTaxaResumo.className = `text-sm mt-1 ${classeTaxa.replace('text-xs ', '')}`;
        }
    };

    if (inputQuantidade) inputQuantidade.addEventListener('input', window.gerarCamposDeItens);
    if (selectBebida) selectBebida.addEventListener('change', window.calcularTotalGeral);
    if (inputBairro) inputBairro.addEventListener('change', window.calcularTotalGeral);

    window.gerarCamposDeItens();
    carregarCardapioDoBanco();
});

document.addEventListener("DOMContentLoaded", function() {
    const form = document.getElementById('lanchesOrderForm');
    const areaPix = document.getElementById('areaPix');
    const telaRastreio = document.getElementById('telaRastreio');
    const containerItens = document.getElementById('containerItensDinamicos');

    function abrirTelaTravaPix(dados) {
        if (form) form.style.display = 'none';
        if (areaPix) areaPix.style.display = 'none';
        if (telaRastreio) telaRastreio.style.display = 'none';

        let modal = document.getElementById('travaPixJacob');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'travaPixJacob';
            modal.className = 'max-w-md mx-auto my-6 p-6 bg-white border-2 border-amber-500 rounded-2xl shadow-xl text-center';
            document.body.appendChild(modal);
        }

        const chave = document.getElementById('chavePixTexto')?.textContent.trim() || CHAVE_PIX_JACOB;
        const linkZap = montarLinkComprovanteZap(dados.numero, dados.nome, dados.valor, dados.titular);

        modal.innerHTML = `
            <p class="text-xs font-extrabold text-amber-700 uppercase mb-1">Pedido #${dados.numero} registrado</p>
            <h3 class="text-xl font-bold text-gray-900 mb-2">Confirme o Pix para liberar o preparo</h3>
            <p class="text-sm text-gray-700 mb-4">
                Valor: <strong>R$ ${Number(dados.valor || 0).toFixed(2).replace('.', ',')}</strong><br>
                Chave: <strong>${chave}</strong>
                ${dados.titular ? `<br>Titular informado: <strong>${dados.titular}</strong>` : ''}
            </p>
            <div class="flex flex-col gap-2.5">
                <button type="button" id="btnCopiarModalPixJacob" class="py-3 rounded-xl border border-amber-600 bg-amber-100 text-amber-900 font-bold cursor-pointer">
                    📋 Copiar Chave Pix
                </button>
                <a href="${linkZap}" target="_blank" class="py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white font-extrabold no-underline">
                    📲 Enviar Comprovante no WhatsApp
                </a>
                <button type="button" id="btnLiberarRastreioPixJacob" class="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer">
                    Já enviei o comprovante → Acompanhar pedido
                </button>
            </div>
        `;

        modal.querySelector('#btnCopiarModalPixJacob').onclick = async () => {
            try {
                await navigator.clipboard.writeText(chave);
                alert('Chave Pix copiada!');
            } catch {
                alert('Copie a chave manualmente: ' + chave);
            }
        };

        modal.querySelector('#btnLiberarRastreioPixJacob').onclick = () => {
            localStorage.removeItem('pixPendenteJacobLanches');
            modal.remove();
            verificarStatusAnterior(dados.id);
        };
    }

    const pixPendenteRaw = localStorage.getItem('pixPendenteJacobLanches');
    const pedidoSalvo = localStorage.getItem('meuPedidoJacobLanches');

    if (pixPendenteRaw) {
        try {
            abrirTelaTravaPix(JSON.parse(pixPendenteRaw));
        } catch {
            localStorage.removeItem('pixPendenteJacobLanches');
            if (pedidoSalvo) verificarStatusAnterior(pedidoSalvo);
        }
    } else if (pedidoSalvo) {
        verificarStatusAnterior(pedidoSalvo);
    }

    async function verificarStatusAnterior(id) {
        const travaEl = document.getElementById('travaPixJacob');
        if (travaEl) travaEl.remove();
        if (form) form.style.display = 'none';
        if (areaPix) areaPix.style.display = 'none';
        if (telaRastreio) {
            telaRastreio.style.display = 'block';
            telaRastreio.classList.remove('hidden');
        }

        async function sincronizarStatus() {
            const { data, error } = await supabaseClient
                .from('pedidos')
                .select('status, numero_diario, cliente_nome, forma_pagamento, valor_total, observacao')
                .eq('id', id)
                .maybeSingle();

            if (error) return;

            if (data) {
                atualizarVisualRastreio(data.status);
                const spanNumCliente = document.getElementById('numeroPedidoCliente');
                if (spanNumCliente && data.numero_diario) spanNumCliente.innerText = `#` + data.numero_diario;

                if (data.status === 'concluido') {
                    localStorage.removeItem('meuPedidoJacobLanches');
                    localStorage.removeItem('pixPendenteJacobLanches');
                    if (window.__timerRastreioJacob) clearInterval(window.__timerRastreioJacob);
                    exibirBotaoNovoPedido(telaRastreio);
                }
            } else {
                localStorage.removeItem('meuPedidoJacobLanches');
                localStorage.removeItem('pixPendenteJacobLanches');
                window.location.reload();
            }
        }

        await sincronizarStatus();

        supabaseClient
            .channel('rastreio-jacob-' + id)
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos', filter: 'id=eq.' + id }, payload => {
                const novoStatus = payload.new.status;
                atualizarVisualRastreio(novoStatus);
                const spanNumCliente = document.getElementById('numeroPedidoCliente');
                if (spanNumCliente && payload.new.numero_diario) spanNumCliente.innerText = `#` + payload.new.numero_diario;
                if (novoStatus === 'concluido') {
                    localStorage.removeItem('meuPedidoJacobLanches');
                    localStorage.removeItem('pixPendenteJacobLanches');
                    if (window.__timerRastreioJacob) clearInterval(window.__timerRastreioJacob);
                    exibirBotaoNovoPedido(telaRastreio);
                }
            }).subscribe();

        if (window.__timerRastreioJacob) clearInterval(window.__timerRastreioJacob);
        window.__timerRastreioJacob = setInterval(sincronizarStatus, 5000);
    }

    if (form) {
        form.addEventListener('submit', async function(event) {
            event.preventDefault();

            const formaPagamento = document.getElementById('paymentMethod').value;
            const ehPix = formaPagamento && formaPagamento.toLowerCase().includes('pix');

            if (ehPix) {
                const checkPix = document.getElementById('pixConfirmadoCliente');
                if (checkPix && !checkPix.checked) {
                    alert("Por favor, confirme que o pedido só será confirmado após o envio do comprovante.");
                    return;
                }
            }

            const tipoPedidoEl = document.querySelector('input[name="tipo_pedido"]:checked');
            const ehRetirada = tipoPedidoEl && tipoPedidoEl.value === 'retirada';

            const nomeCliente = document.getElementById('clientName').value.trim();
            const telefoneCliente = document.getElementById('clientPhone')?.value.trim() || '';
            const quantidade = document.getElementById('itemQuantity').value;
            const endereco = ehRetirada ? 'Retirada no Balcão' : document.getElementById('clientAddress').value.trim();
            const bairroBruto = document.getElementById('clientNeighborhood').value.trim();
            const bairro = ehRetirada ? 'Balcão' : formatarNomeBairro(bairroBruto);
            const taxaFinal = ehRetirada ? 0 : taxaEntregaAtual;
            const titularPix = ehPix ? (document.getElementById('pixTitular')?.value.trim() || '') : '';

            let itensArray = [];
            let adicionaisArray = [];

            if (containerItens) {
                containerItens.querySelectorAll('.bloco-lanche-item').forEach((bloco, index) => {
                    const selectItem = bloco.querySelector('.lanche-select');
                    const nomeLimpo = selectItem.options[selectItem.selectedIndex].value.split('(')[0].trim();
                    const selectAdicional = bloco.querySelector('.adicional-select');
                    const adicionalNome = selectAdicional ? selectAdicional.value : 'Sem Adicional';

                    itensArray.push(`Item ${index + 1}: ${nomeLimpo}`);
                    adicionaisArray.push(`Item ${index + 1}: ${adicionalNome}`);
                });
            }

            const saborFinal = itensArray.join(' | ');
            const bordaFinal = adicionaisArray.join(' | ');
            const bebidaEscolhida = document.getElementById('itemBebida').value;
            const obsBase = document.getElementById('itemObservacao')?.value.trim() || '';
            const obs = titularPix
                ? `Titular Pix: ${titularPix}${obsBase ? ' | ' + obsBase : ''}`
                : (obsBase || 'Nenhuma');

            const botaoEnvio = form.querySelector('.btn-checkout');
            if (botaoEnvio) {
                botaoEnvio.innerHTML = "<span>Enviando...</span>";
                botaoEnvio.disabled = true;
            }

            const dataHoje = new Date().toISOString().split('T')[0];
            const { count } = await supabaseClient
                .from('pedidos')
                .select('*', { count: 'exact', head: true })
                .gte('created_at', dataHoje + 'T00:00:00Z');
            const proximoNumero = (count || 0) + 1;

            const { data, error } = await supabaseClient.from('pedidos').insert([{
                cliente_nome: nomeCliente,
                telefone: telefoneCliente,
                quantidade: quantidade,
                sabor: saborFinal,
                borda: bordaFinal,
                bebida: bebidaEscolhida,
                observacao: obs,
                endereco: endereco,
                bairro: bairro,
                taxa_entrega: taxaFinal,
                forma_pagamento: formaPagamento,
                valor_total: valorFinalTotal,
                status: 'pendente',
                numero_diario: proximoNumero
            }]).select();

            if (error) {
                console.error(error);
                alert("Erro ao enviar pedido. Tente novamente.");
                if (botaoEnvio) {
                    botaoEnvio.innerHTML = "<span>Enviar Pedido</span>";
                    botaoEnvio.disabled = false;
                }
            } else {
                const pedidoId = data[0].id;
                localStorage.setItem('meuPedidoJacobLanches', pedidoId);

                if (ehPix) {
                    const dadosPix = {
                        id: pedidoId,
                        numero: proximoNumero,
                        nome: nomeCliente,
                        valor: valorFinalTotal,
                        titular: titularPix
                    };
                    localStorage.setItem('pixPendenteJacobLanches', JSON.stringify(dadosPix));
                    abrirTelaTravaPix(dadosPix);
                } else {
                    verificarStatusAnterior(pedidoId);
                }
            }
        });
    }

    function atualizarVisualRastreio(statusAtual) {
        const estilos = {
            'pendente': { id: 'status-pendente', border: 'border-amber-500', bg: 'bg-amber-50' },
            'preparando': { id: 'status-preparando', border: 'border-blue-500', bg: 'bg-blue-50' },
            'entrega': { id: 'status-entrega', border: 'border-purple-500', bg: 'bg-purple-50' },
            'concluido': { id: 'status-concluido', border: 'border-green-500', bg: 'bg-green-50' }
        };

        ['pendente', 'preparando', 'entrega', 'concluido'].forEach(s => {
            const el = document.getElementById('status-' + s);
            if (el) {
                el.className = "p-3 rounded-r-lg border-l-4 border-gray-300 text-gray-400";
            }
        });

        if (estilos[statusAtual]) {
            const ativo = document.getElementById(estilos[statusAtual].id);
            if (ativo) {
                ativo.className = `p-3 rounded-r-lg border-l-4 ${estilos[statusAtual].border} ${estilos[statusAtual].bg} text-gray-900 font-bold`;
            }
        }
    }
});