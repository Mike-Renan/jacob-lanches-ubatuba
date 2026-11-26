// ==========================================
// 1. TABELA DE TAXAS DE ENTREGA (UBATUBA)
// ==========================================
const tabelaTaxasEntrega = {
    "ipiranguinha": 5, "vale do sol": 5, "parque dos ministerios": 6, "morro das mocas": 7,
    "cachoeira dos macacos": 10, "figueira": 10, "colonia": 15, "emdurb": 10, "sitieto": 15,
    "cdhu": 6, "marafunda": 7, "bela vista": 7, "mato dentro": 8, "jd carolina": 7,
    "monte valerio": 13, "ressaca": 10, "centro": 10, "silop": 10, "umuarama": 10,
    "sumare": 10, "anchieta": 10, "estufa 1": 10, "estufa 2": 10, "itagua": 10,
    "pq vivamar": 10, "praia grande": 15, "tenorio": 15, "acarau": 10, "pedreira alta": 10,
    "pedreira baixa": 10, "pereque acu": 10, "taquaral": 13, "angelin": 13, "usina velha": 10, "sesmaria": 15
};

function normalizarTexto(texto) {
    return texto ? texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() : "";
}

// ==========================================
// 2. CONEXÃO SUPABASE (NOVO PROJETO JACOB LANCHES)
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
        areaPix.style.display = (metodo === 'Pix') ? 'block' : 'none';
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
                inputBairro.value = inputBairro.dataset.valorAntigo || '';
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
        if (tipoPedido === 'entrega' && inputBairro) {
            const bairroDigitado = normalizarTexto(inputBairro.value);
            if (bairroDigitado.includes("cachoeira") && bairroDigitado.includes("macacos")) {
                taxaEntregaAtual = 10;
            } else if (tabelaTaxasEntrega.hasOwnProperty(bairroDigitado)) {
                taxaEntregaAtual = tabelaTaxasEntrega[bairroDigitado];
            }
        }

        valorFinalTotal = subtotalItens + totalAdicionais + precoBebida + taxaEntregaAtual;
        window.valorFinalTotal = valorFinalTotal;

        if (spanTotal) spanTotal.innerText = valorFinalTotal.toFixed(2).replace('.', ',');
        if (exibicaoPix) exibicaoPix.innerText = valorFinalTotal.toFixed(2).replace('.', ',');

        if (spanTaxaVisual) {
            if (tipoPedido === 'retirada') {
                spanTaxaVisual.innerHTML = `Retirada no Local: <strong>Grátis (R$ 0,00)</strong>`;
                spanTaxaVisual.className = "text-xs mt-1 text-green-600 font-semibold";
            } else if (taxaEntregaAtual > 0) {
                spanTaxaVisual.innerHTML = `Taxa de entrega: <strong>R$ ${taxaEntregaAtual.toFixed(2).replace('.', ',')}</strong>`;
                spanTaxaVisual.className = "text-xs mt-1 text-gray-700 font-semibold";
            } else if (inputBairro && inputBairro.value.trim() === "") {
                spanTaxaVisual.innerHTML = `Digite o bairro para calcular a taxa de entrega`;
                spanTaxaVisual.className = "text-xs mt-1 text-gray-500";
            } else {
                spanTaxaVisual.innerHTML = `Taxa de entrega: <strong>Grátis / A combinar</strong>`;
                spanTaxaVisual.className = "text-xs mt-1 text-green-600 font-semibold";
            }
        }
    };

    if (inputQuantidade) {
        inputQuantidade.addEventListener('input', window.gerarCamposDeItens);
    }
    if (selectBebida) selectBebida.addEventListener('change', window.calcularTotalGeral);
    if (inputBairro) inputBairro.addEventListener('input', window.calcularTotalGeral);

    window.gerarCamposDeItens();
    carregarCardapioDoBanco();
});

document.addEventListener("DOMContentLoaded", function() {
    const form = document.getElementById('lanchesOrderForm');
    const areaPix = document.getElementById('areaPix');
    const telaRastreio = document.getElementById('telaRastreio');
    const containerItens = document.getElementById('containerItensDinamicos');

    const pedidoSalvo = localStorage.getItem('meuPedidoJacobLanches');
    if (pedidoSalvo) {
        verificarStatusAnterior(pedidoSalvo);
    }

    async function verificarStatusAnterior(id) {
        if (form) form.style.display = 'none';
        if (areaPix) areaPix.style.display = 'none';
        if (telaRastreio) telaRastreio.style.display = 'block';

        const { data } = await supabaseClient.from('pedidos').select('status, numero_diario').eq('id', id).single();

        if (data) {
            atualizarVisualRastreio(data.status);
            const spanNumCliente = document.getElementById('numeroPedidoCliente');
            if (spanNumCliente && data.numero_diario) spanNumCliente.innerText = `#` + data.numero_diario;

            if (data.status === 'concluido') {
                localStorage.removeItem('meuPedidoJacobLanches');
                if (!document.getElementById('btnNovoPedido')) {
                    const blocoFinal = document.createElement('div');
                    blocoFinal.className = "text-center mt-6";
                    blocoFinal.innerHTML = `
                        <p class="text-green-600 font-bold mb-3">Seu pedido foi concluído! Bom apetite no Jacob Lanches!</p>
                        <button id="btnNovoPedido" type="button" class="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl cursor-pointer">
                            Fazer Novo Pedido
                        </button>
                    `;
                    telaRastreio.appendChild(blocoFinal);
                    blocoFinal.querySelector('#btnNovoPedido').addEventListener('click', () => {
                        localStorage.removeItem('meuPedidoJacobLanches');
                        window.location.reload();
                    });
                }
            } else {
                supabaseClient.channel('rastreio-jacob-' + id)
                    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos', filter: 'id=eq.' + id }, payload => {
                        const novoStatus = payload.new.status;
                        atualizarVisualRastreio(novoStatus);
                        if (spanNumCliente && payload.new.numero_diario) spanNumCliente.innerText = `#` + payload.new.numero_diario;

                        if (novoStatus === 'concluido') {
                            localStorage.removeItem('meuPedidoJacobLanches');
                            if (!document.getElementById('btnNovoPedido')) {
                                const blocoFinal = document.createElement('div');
                                blocoFinal.className = "text-center mt-6";
                                blocoFinal.innerHTML = `
                                    <p class="text-green-600 font-bold mb-3">Seu pedido foi concluído! Bom apetite no Jacob Lanches!</p>
                                    <button id="btnNovoPedido" type="button" class="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl cursor-pointer">
                                        Fazer Novo Pedido
                                    </button>
                                `;
                                telaRastreio.appendChild(blocoFinal);
                                blocoFinal.querySelector('#btnNovoPedido').addEventListener('click', () => {
                                    localStorage.removeItem('meuPedidoJacobLanches');
                                    window.location.reload();
                                });
                            }
                        }
                    }).subscribe();
            }
        } else {
            localStorage.removeItem('meuPedidoJacobLanches');
            window.location.reload();
        }
    }

    if (form) {
        form.addEventListener('submit', async function(event) {
            event.preventDefault();

            const tipoPedidoEl = document.querySelector('input[name="tipo_pedido"]:checked');
            const ehRetirada = tipoPedidoEl && tipoPedidoEl.value === 'retirada';

            const nomeCliente = document.getElementById('clientName').value.trim();
            const telefoneCliente = document.getElementById('clientPhone')?.value.trim() || '';
            const quantidade = document.getElementById('itemQuantity').value;
            const endereco = ehRetirada ? 'Retirada no Balcão' : document.getElementById('clientAddress').value.trim();
            const bairro = ehRetirada ? 'Balcão' : document.getElementById('clientNeighborhood').value.trim();
            const taxaFinal = ehRetirada ? 0 : taxaEntregaAtual;
            const formaPagamento = document.getElementById('paymentMethod').value;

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
            const obs = document.getElementById('itemObservacao')?.value.trim() || 'Nenhuma';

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
                verificarStatusAnterior(pedidoId);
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