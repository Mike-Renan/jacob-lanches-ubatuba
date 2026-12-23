// ==========================================
// CONFIGURAÇÃO GLOBAL DO SUPABASE (JACOB LANCHES)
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

const statusConexaoEl = document.getElementById('status-conexao');

let dataUltimoZerar = localStorage.getItem('dataUltimoZerarJacob') || '1970-01-01T00:00:00.000Z';
let historicoGlobal = [];
let somDesbloqueadoJacob = false;
let repeticoesAlarmeRestantes = 0;

// ==========================================
// HELPERS DE CONFERÊNCIA PIX
// ==========================================
function ehPedidoPix(pedido) {
    return !!(pedido.forma_pagamento && pedido.forma_pagamento.toLowerCase().includes('pix'));
}

function pixJaConfirmado(pedido) {
    return !!(pedido.observacao && pedido.observacao.includes('[PIX CONFIRMADO]'));
}

function extrairTitularPix(obs) {
    if (!obs) return '';
    const match = obs.match(/Titular Pix:\s*([^|\]]+)/i);
    return match ? match[1].trim() : '';
}

function limparObsVisual(obs) {
    if (!obs) return 'Nenhuma';
    const limpa = obs
        .replace(/\[PIX CONFIRMADO\]/gi, '')
        .replace(/Titular Pix:\s*[^|\]]+(\s*\|\s*)?/gi, '')
        .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
        .trim();
    return limpa || 'Nenhuma';
}

async function confirmarPixPedido(id, obsAtual) {
    const base = obsAtual || '';
    const novaObs = base.includes('[PIX CONFIRMADO]')
        ? base
        : (base && base !== 'Nenhuma' ? `${base} | [PIX CONFIRMADO]` : '[PIX CONFIRMADO]');

    const { error } = await supabaseClient
        .from('pedidos')
        .update({ observacao: novaObs })
        .eq('id', id);

    if (error) {
        console.error('Erro ao confirmar Pix:', error);
        alert('Erro de conexão ao tentar confirmar o Pix.');
        return;
    }

    carregarPedidosAtivos();
}

// ==========================================
// RECONTAGEM DIÁRIA E INICIALIZAÇÃO
// ==========================================
function zerarNumeracao() {
    if (confirm("Deseja fechar o expediente de hoje e reiniciar a numeração dos pedidos amanhã (começando no #1)?")) {
        dataUltimoZerar = new Date().toISOString();
        localStorage.setItem('dataUltimoZerarJacob', dataUltimoZerar);
        alert("Numeração reiniciada! Os próximos pedidos começarão no #1.");
        carregarPedidosAtivos();
    }
}

document.addEventListener("DOMContentLoaded", function() {
    document.getElementById('btn-som')?.addEventListener('click', desbloquearSom);
    document.getElementById('btn-pedidos-ativos')?.addEventListener('click', () => window.carregarPedidosAtivos());
    document.getElementById('btn-historico')?.addEventListener('click', () => window.carregarHistoricoPedidos());
    document.getElementById('btn-zerar-numeracao')?.addEventListener('click', zerarNumeracao);
    document.getElementById('btn-gerenciar-cardapio')?.addEventListener('click', () => window.carregarPainelCardapio());

    carregarPedidosAtivos();

    supabaseClient
        .channel('painel-jacob-geral')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, payload => {
            if (payload.eventType === 'INSERT') {
                tocarAlarme();
            }
            carregarPedidosAtivos();
        })
        .subscribe((status) => {
            if (statusConexaoEl) {
                if (status === 'SUBSCRIBED') {
                    statusConexaoEl.textContent = '🟢 Online (Tempo Real)';
                    statusConexaoEl.className = 'bg-green-50 text-green-800 px-4 py-2.5 rounded-lg text-sm font-medium border border-green-200 shadow-sm flex items-center gap-2';
                } else {
                    statusConexaoEl.textContent = '🟡 A Conectar...';
                    statusConexaoEl.className = 'bg-yellow-50 text-yellow-800 px-4 py-2.5 rounded-lg text-sm font-medium border border-yellow-200 shadow-sm flex items-center gap-2';
                }
            }
        });
});

// ==========================================
// PEDIDOS ATIVOS E HISTÓRICO
// ==========================================
window.carregarPedidosAtivos = async function() {
    const listaPedidosEl = document.getElementById('lista-pedidos');
    if (!listaPedidosEl) return;

    listaPedidosEl.innerHTML = '<p class="text-center py-5 text-gray-500">A carregar pedidos ativos...</p>';

    const { data: pedidos, error } = await supabaseClient
        .from('pedidos')
        .select('*')
        .neq('status', 'concluido')
        .order('created_at', { ascending: true });

    if (error) {
        console.error("Erro ao carregar pedidos:", error);
        if (statusConexaoEl) {
            statusConexaoEl.textContent = '🔴 Erro de Conexão';
            statusConexaoEl.className = 'bg-red-50 text-red-800 px-4 py-2.5 rounded-lg text-sm font-medium border border-red-200 shadow-sm flex items-center gap-2';
        }
        return;
    }

    const dataLimite = new Date(dataUltimoZerar);
    const pedidosAtuais = (pedidos || []).filter(pedido => new Date(pedido.created_at) > dataLimite);
    renderizarPedidos(pedidosAtuais);
};

window.carregarHistoricoPedidos = async function() {
    const listaPedidosEl = document.getElementById('lista-pedidos');
    if (!listaPedidosEl) return;

    listaPedidosEl.innerHTML = '<p class="text-center py-5 text-gray-500">A carregar histórico...</p>';

    const { data: concluidos, error } = await supabaseClient
        .from('pedidos')
        .select('*')
        .eq('status', 'concluido')
        .order('created_at', { ascending: false })
        .limit(300);

    if (error) {
        console.error("Erro ao buscar histórico:", error);
        listaPedidosEl.innerHTML = '<p class="text-red-500 text-center">Erro ao carregar o histórico.</p>';
        return;
    }

    if (!concluidos || concluidos.length === 0) {
        listaPedidosEl.innerHTML = '<p class="text-gray-500 text-center py-10 bg-white rounded-xl shadow">Nenhum pedido concluído no histórico.</p>';
        return;
    }

    historicoGlobal = concluidos;

    listaPedidosEl.innerHTML = `
        <div class="flex flex-col sm:flex-row justify-between items-center mb-6 gap-3 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <h3 class="text-lg font-bold text-gray-800 m-0">📜 Fechamento de Caixa — Jacob Lanches</h3>
            <div class="relative w-full sm:w-72">
                <input type="text" id="inputBuscaHistorico"
                    placeholder="🔍 Buscar cliente, bairro ou ID..."
                    class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm">
            </div>
        </div>
        <div id="container-cards-historico"></div>
    `;

    document.getElementById('inputBuscaHistorico')?.addEventListener('input', (e) => {
        window.filtrarHistorico(e.target.value);
    });

    renderizarHistoricoAgrupado(historicoGlobal);
};

window.filtrarHistorico = function(termo) {
    const termoMinusculo = termo.toLowerCase().trim();
    const filtrados = historicoGlobal.filter(p => {
        const nomeMatch = p.cliente_nome && p.cliente_nome.toLowerCase().includes(termoMinusculo);
        const bairroMatch = p.bairro && p.bairro.toLowerCase().includes(termoMinusculo);
        const idMatch = p.id && p.id.toString().includes(termoMinusculo);
        return nomeMatch || bairroMatch || idMatch;
    });
    renderizarHistoricoAgrupado(filtrados);
};

window.renderizarHistoricoAgrupado = function(pedidos) {
    const container = document.getElementById('container-cards-historico');
    if (!container) return;
    container.innerHTML = '';

    if (pedidos.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-center py-5">Nenhum pedido encontrado na busca.</p>';
        return;
    }

    const gruposPorData = {};
    pedidos.forEach(pedido => {
        const dataFormatada = new Date(pedido.created_at).toLocaleDateString('pt-BR');
        if (!gruposPorData[dataFormatada]) {
            gruposPorData[dataFormatada] = { pedidos: [], totalFaturado: 0 };
        }
        gruposPorData[dataFormatada].pedidos.push(pedido);
        gruposPorData[dataFormatada].totalFaturado += parseFloat(pedido.valor_total || 0);
    });

    for (const [data, grupo] of Object.entries(gruposPorData)) {
        const totalFormatado = grupo.totalFaturado.toFixed(2).replace('.', ',');
        const diaBloco = document.createElement('div');
        diaBloco.className = 'mb-8';
        diaBloco.innerHTML = `
            <div class="bg-gray-800 text-white px-4 py-3 rounded-t-lg flex flex-col sm:flex-row justify-between items-center shadow">
                <span class="font-bold text-lg tracking-wide">📅 ${data}</span>
                <div class="text-sm font-semibold mt-2 sm:mt-0 flex gap-4">
                    <span class="bg-gray-700 px-3 py-1 rounded">📦 ${grupo.pedidos.length} Pedido(s)</span>
                    <span class="bg-green-600 px-3 py-1 rounded">💰 R$ ${totalFormatado}</span>
                </div>
            </div>
            <div class="bg-white border border-gray-200 border-t-0 rounded-b-lg p-3 shadow-sm flex flex-col gap-2"></div>
        `;

        const listaContainer = diaBloco.querySelector('div.bg-white');
        grupo.pedidos.forEach((pedido) => {
            const card = document.createElement('div');
            card.className = "bg-gray-50 p-3 rounded border border-gray-200 flex justify-between items-center";
            const valorCard = pedido.valor_total ? parseFloat(pedido.valor_total).toFixed(2).replace('.', ',') : '0,00';
            const hora = new Date(pedido.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            const numeroComanda = pedido.numero_diario || pedido.id;

            card.innerHTML = `
                <div class="w-[75%]">
                    <span class="font-bold text-gray-700">Comanda #${numeroComanda}</span>
                    <span class="text-xs text-gray-500 ml-2">🕒 ${hora}</span>
                    <p class="text-sm text-gray-800 mt-1 truncate">👤 <strong>${pedido.cliente_nome || 'N/D'}</strong> | 📍 ${pedido.bairro || 'N/D'}</p>
                    <p class="text-sm text-gray-700 mt-1">📞 Telefone: <strong>${pedido.telefone || 'Não informado'}</strong></p>
                    <p class="text-xs text-gray-600 mt-1 truncate">🍔 ${pedido.sabor}</p>
                </div>
                <div class="text-right w-[25%]">
                    <p class="text-sm font-bold text-green-700">R$ ${valorCard}</p>
                    <p class="text-xs text-gray-500 uppercase">${pedido.forma_pagamento || '-'}</p>
                </div>
            `;
            listaContainer.appendChild(card);
        });

        container.appendChild(diaBloco);
    }
};

function renderizarPedidos(pedidos) {
    const listaPedidosEl = document.getElementById('lista-pedidos');
    if (!listaPedidosEl) return;

    if (!pedidos || pedidos.length === 0) {
        listaPedidosEl.innerHTML = '<p class="text-gray-500 text-center py-10 bg-white rounded-xl shadow">Nenhum pedido em andamento...</p>';
        return;
    }

    listaPedidosEl.innerHTML = '';

    pedidos.forEach((pedido) => {
        const card = document.createElement('div');

        let corBorda = 'border-amber-500';
        if (pedido.status === 'preparando') corBorda = 'border-blue-500';
        if (pedido.status === 'entrega') corBorda = 'border-purple-500';

        const numeroComanda = pedido.numero_diario || pedido.id;
        const isPix = ehPedidoPix(pedido);
        const pixConfirmado = pixJaConfirmado(pedido);
        const titularPix = extrairTitularPix(pedido.observacao);
        const obsVisual = limparObsVisual(pedido.observacao);

        const seloPix = isPix
            ? (pixConfirmado
                ? '<span class="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">🟢 Pix Confirmado</span>'
                : '<span class="text-xs bg-yellow-100 text-yellow-900 px-2 py-0.5 rounded font-bold border border-yellow-300">🟡 Pix a conferir</span>')
            : '';

        const linhaTitularPix = isPix
            ? '<p class="text-amber-800 text-sm mt-1">🏦 Titular do Pix: <strong>' + (titularPix || 'Mesmo do pedido / Não informado') + '</strong></p>'
            : '';

        const botaoConfirmarPix = isPix && !pixConfirmado
            ? '<button type="button" class="btn-confirmar-pix bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded text-sm transition shadow">✅ Confirmar Pix</button>'
            : '';

        const adicional = pedido.borda && pedido.borda !== 'Sem Adicional' ? `<br>➕ <b>Adicional:</b> ${pedido.borda}` : '';
        const bebida = pedido.bebida && pedido.bebida !== 'Sem Bebida' ? `<br>🥤 <b>Bebida:</b> ${pedido.bebida}` : '';
        const obs = obsVisual && obsVisual !== 'Nenhuma' ? `<br>⚠️ <b>Obs:</b> ${obsVisual}` : '';
        const taxaFrete = pedido.taxa_entrega ? `<br>🛵 <b>Taxa Entrega:</b> R$ ${parseFloat(pedido.taxa_entrega).toFixed(2).replace('.', ',')}` : '';
        const valorFormatado = pedido.valor_total ? parseFloat(pedido.valor_total).toFixed(2).replace('.', ',') : '0,00';

        card.className = `bg-white p-5 rounded-xl shadow border-l-4 ${corBorda} flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4`;
        card.innerHTML =
            '<div>' +
                '<div class="flex flex-wrap items-center gap-2">' +
                    '<span class="font-bold text-lg text-gray-800">Pedido #' + numeroComanda + '</span>' +
                    '<span class="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded">' + new Date(pedido.created_at).toLocaleTimeString() + '</span>' +
                    seloPix +
                '</div>' +
                '<p class="text-gray-700 font-semibold mt-1">👤 Cliente: ' + (pedido.cliente_nome || 'Não informado') + '</p>' +
                '<p class="text-gray-700 text-sm mt-1">📞 Telefone: <strong>' + (pedido.telefone || 'Não informado') + '</strong></p>' +
                '<p class="text-gray-600 text-sm mt-1">📍 Endereço: ' + (pedido.endereco || '') + ' - Bairro: ' + (pedido.bairro || '') + '</p>' +
                '<p class="text-gray-600 text-sm mt-1">💳 Pagamento: ' + (pedido.forma_pagamento || '') + '</p>' +
                linhaTitularPix +
                '<p class="text-amber-700 font-bold mt-1">💰 Total: R$ ' + valorFormatado + '</p>' +
                '<div class="bg-gray-50 p-3 rounded mt-3 text-sm text-gray-800 border">' +
                    '<strong>Itens do Pedido:</strong><br>' +
                    (pedido.quantidade || '1') + 'x ' + (pedido.sabor || '') + adicional + bebida + taxaFrete + obs +
                '</div>' +
            '</div>' +
            '<div class="flex flex-col gap-2 w-full md:w-auto">' +
                '<select class="select-status p-2 border border-gray-300 rounded font-bold text-sm bg-gray-50 mb-2 outline-none cursor-pointer">' +
                    '<option value="pendente" ' + (pedido.status === 'pendente' ? 'selected' : '') + '>⏳ Pendente / Recebido</option>' +
                    '<option value="preparando" ' + (pedido.status === 'preparando' ? 'selected' : '') + '>🍔 Em Preparação</option>' +
                    '<option value="entrega" ' + (pedido.status === 'entrega' ? 'selected' : '') + '>🛵 Saiu para Entrega</option>' +
                '</select>' +
                botaoConfirmarPix +
                '<button type="button" class="btn-imp bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded text-sm transition shadow">🖨️ Imprimir Comanda</button>' +
                '<button type="button" class="btn-concluir bg-green-600 hover:bg-green-700 text-white font-medium px-4 py-2 rounded text-sm transition shadow">✅ Concluir / Finalizar</button>' +
            '</div>';

        card.querySelector('.select-status').addEventListener('change', (e) => atualizarStatusPedido(pedido.id, e.target.value));
        card.querySelector('.btn-confirmar-pix')?.addEventListener('click', () => confirmarPixPedido(pedido.id, pedido.observacao));
        card.querySelector('.btn-imp').addEventListener('click', () => imprimirPedido(pedido, numeroComanda));
        card.querySelector('.btn-concluir').addEventListener('click', () => concluirPedido(pedido.id));

        listaPedidosEl.appendChild(card);
    });
}

// ==========================================
// AÇÕES: STATUS, CONCLUSÃO E IMPRESSÃO
// ==========================================
async function atualizarStatusPedido(id, novoStatus) {
    const { error } = await supabaseClient
        .from('pedidos')
        .update({ status: novoStatus })
        .eq('id', id);

    if (error) {
        console.error('Erro ao mudar status:', error);
        alert('Erro de conexão ao tentar atualizar o pedido.');
    }
}

async function concluirPedido(id) {
    const { error } = await supabaseClient
        .from('pedidos')
        .update({ status: 'concluido' })
        .eq('id', id);

    if (error) {
        alert('Erro ao concluir pedido.');
    } else {
        carregarPedidosAtivos();
    }
}

function imprimirPedido(pedido, numeroDiario) {
    const janela = window.open('', '', 'width=350,height=600');
    if (!janela) {
        alert('Permita os pop-ups no navegador para conseguir imprimir.');
        return;
    }

    const valorFormatado = pedido.valor_total ? parseFloat(pedido.valor_total).toFixed(2).replace('.', ',') : '0,00';
    const isPix = ehPedidoPix(pedido);
    const pixConfirmado = pixJaConfirmado(pedido);
    const titularPix = extrairTitularPix(pedido.observacao);
    const obsVisual = limparObsVisual(pedido.observacao);

    const dividirPartes = (texto) => {
        if (!texto) return [];
        return String(texto)
            .split('|')
            .map(p => p.trim())
            .filter(Boolean);
    };

    const itensLista = dividirPartes(pedido.sabor);
    const adicionaisLista = dividirPartes(pedido.borda);

    const linhasItensHtml = (itensLista.length ? itensLista : [pedido.sabor || 'Item'])
        .map((itemStr, idx) => {
            const itemLimpo = itemStr.replace(/^Item\s*\d+\s*:\s*/i, '').trim();
            const adicionalBruto = adicionaisLista[idx] || '';
            const adicionalLimpo = adicionalBruto.replace(/^Item\s*\d+\s*:\s*/i, '').trim();
            const temAdicional = adicionalLimpo && adicionalLimpo.toLowerCase() !== 'sem adicional';

            return `
                <div class="item-linha">ITEM ${idx + 1}: ${itemLimpo.toUpperCase()}</div>
                ${temAdicional ? `<div class="item-sub">  + ADICIONAL: ${adicionalLimpo.toUpperCase()}</div>` : ''}
            `;
        })
        .join('');

    const taxaNum = pedido.taxa_entrega ? parseFloat(pedido.taxa_entrega) : 0;
    const linhaTaxaHtml = taxaNum > 0
        ? `<div class="item-taxa">TAXA ENTREGA: R$ ${taxaNum.toFixed(2).replace('.', ',')}</div>`
        : '';

    const linhaBebidaHtml = pedido.bebida && pedido.bebida !== 'Sem Bebida'
        ? `<div class="item-sub">BEBIDA: ${pedido.bebida.toUpperCase()}</div>`
        : '';

    const linhaObsHtml = obsVisual && obsVisual !== 'Nenhuma'
        ? `<div class="item-sub">OBS: ${obsVisual.toUpperCase()}</div>`
        : '';

    janela.document.write(`
        <!DOCTYPE html><html><head><meta charset='UTF-8'><style>
        body { font-family: 'Courier New', monospace; font-size: 11px; width: 280px; margin: 0; padding: 6px; line-height: 1.35; color: #000; }
        .titulo { text-align: center; font-size: 14px; font-weight: bold; letter-spacing: 1px; margin: 0; }
        .subtitulo { text-align: center; font-style: italic; font-size: 11px; margin: 2px 0 8px; }
        .dash { border-top: 1px dashed #000; margin: 7px 0; }
        .campo { margin: 2px 0; }
        .caixa-itens { border: 1px solid #000; padding: 7px 8px; margin: 9px 0; }
        .caixa-titulo { font-weight: bold; margin-bottom: 5px; }
        .item-linha { font-weight: bold; margin: 3px 0; }
        .item-sub { margin: 2px 0 4px 6px; font-size: 10.5px; }
        .item-taxa { margin-top: 6px; font-weight: bold; }
        .total { font-size: 13px; font-weight: bold; margin-top: 6px; }
        .rodape { text-align: center; font-style: italic; font-size: 10.5px; margin-top: 8px; }
        </style></head><body>
        <div class="titulo">JACOB LANCHES</div>
        <div class="subtitulo">Comanda de Produção</div>
        <div class="dash"></div>
        <div class="campo">Pedido: #${numeroDiario}</div>
        <div class="campo">Data: ${new Date().toLocaleString('pt-BR')}</div>
        <div class="dash"></div>
        <div class="campo">Cliente: ${pedido.cliente_nome || 'Balcão'}</div>
        <div class="campo">Telefone: ${pedido.telefone || 'Não informado'}</div>
        <div class="campo">Endereço: ${pedido.endereco || ''}</div>
        <div class="campo">Bairro: ${pedido.bairro || ''}</div>
        <div class="dash"></div>
        <div class="caixa-itens">
            <div class="caixa-titulo">ITENS DO PEDIDO:</div>
            ${linhasItensHtml}
            ${linhaBebidaHtml}
            ${linhaObsHtml}
            ${linhaTaxaHtml}
        </div>
        <div class="dash"></div>
        <div class="campo">Forma de Pagamento:</div>
        <div class="campo">${pedido.forma_pagamento || ''}</div>
        ${isPix ? `<div class="campo">Status Pix: ${pixConfirmado ? 'CONFIRMADO' : 'A CONFERIR'}</div>` : ''}
        ${isPix && titularPix ? `<div class="campo">Titular Pix: ${titularPix}</div>` : ''}
        <div class="total">TOTAL: R$ ${valorFormatado}</div>
        <div class="dash"></div>
        <div class="rodape">Impresso via Sistema Web</div>
        </body></html>
    `);
    janela.document.close();
    janela.focus();
    setTimeout(() => { janela.print(); janela.close(); }, 500);
}

// ==========================================
// ÁUDIO / ALARME
// ==========================================
function desbloquearSom() {
    somDesbloqueadoJacob = true;
    const som = document.getElementById('som-alarme');
    if (som) {
        som.muted = true;
        som.currentTime = 0;
        som.play().then(() => {
            som.pause();
            som.currentTime = 0;
            som.muted = false;
            som.volume = 1;
        }).catch(() => {
            som.muted = false;
            som.volume = 1;
        });
    }
    const btnSom = document.getElementById('btn-som');
    if (btnSom) {
        btnSom.innerHTML = "🔊 Som Ativado (Modo PDV)";
        btnSom.className = "bg-green-100 text-green-800 px-4 py-2.5 rounded-lg text-sm font-medium transition border border-green-300 shadow-sm flex items-center gap-2";
    }
}

function tocarAlarme() {
    if (!somDesbloqueadoJacob) return;
    const som = document.getElementById('som-alarme');
    if (!som) return;

    repeticoesAlarmeRestantes = 3;
    som.loop = false;
    som.muted = false;
    som.volume = 1;

    som.onended = () => {
        repeticoesAlarmeRestantes -= 1;
        if (repeticoesAlarmeRestantes > 0) {
            som.currentTime = 0;
            som.play().catch(() => {});
        } else {
            som.onended = null;
        }
    };

    som.currentTime = 0;
    som.play().catch(() => {});
}

// ==========================================
// GESTÃO DE CARDÁPIO E PREÇOS
// ==========================================
window.carregarPainelCardapio = async function() {
    const containerEl = document.getElementById('lista-pedidos');
    if (!containerEl) return;

    containerEl.innerHTML = '<p class="text-center py-5 text-gray-500">A carregar cardápio...</p>';

    const { data: itens, error } = await supabaseClient
        .from('cardapio')
        .select('*')
        .order('nome', { ascending: true });

    if (error) {
        containerEl.innerHTML = '<p class="text-red-500 text-center">Erro ao carregar o cardápio.</p>';
        return;
    }

    containerEl.innerHTML = `
        <div class="bg-white p-6 rounded-xl shadow border mb-6">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                <h3 class="text-xl font-bold text-gray-800">🍔 Gestão de Cardápio — Jacob Lanches</h3>
                <button id="btn-voltar-pedidos" type="button" class="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded text-sm font-medium transition">
                    ⬅️ Voltar para Pedidos Ativos
                </button>
            </div>
            <div class="flex flex-col gap-3" id="form-atualiza-precos"></div>
        </div>
    `;

    document.getElementById('btn-voltar-pedidos')?.addEventListener('click', () => window.carregarPedidosAtivos());
    const subContainer = document.getElementById('form-atualiza-precos');

    (itens || []).forEach(item => {
        const estaAtivo = item.ativo !== false;
        const linha = document.createElement('div');
        linha.className = `flex flex-col lg:flex-row justify-between items-start lg:items-center p-3 rounded border gap-3 ${estaAtivo ? 'bg-gray-50 border-gray-200' : 'bg-red-50 border-red-200 opacity-80'}`;

        linha.innerHTML = `
            <div class="w-full lg:w-1/2 flex flex-wrap items-center gap-2">
                <span class="font-medium text-gray-800">${item.nome}</span>
                <span class="text-xs px-2 py-0.5 rounded font-semibold ${estaAtivo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">${estaAtivo ? 'Ativo' : 'Desativado'}</span>
            </div>
            <div class="flex flex-wrap items-center gap-2 w-full lg:w-1/2 justify-start lg:justify-end">
                <span class="text-sm text-gray-500">R$</span>
                <input type="number" step="0.10" id="preco-${item.id}" value="${item.preco}"
                    class="w-24 p-1.5 border rounded text-right font-bold text-green-700 bg-white outline-none">
                <button type="button" class="btn-salvar-preco bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded text-sm font-medium">Salvar</button>
                <button type="button" class="btn-toggle-status ${estaAtivo ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-600 hover:bg-emerald-700'} text-white px-3 py-1.5 rounded text-sm font-medium">
                    ${estaAtivo ? '⏸️ Desativar' : '▶️ Ativar'}
                </button>
            </div>
        `;

        linha.querySelector('.btn-salvar-preco').addEventListener('click', () => window.atualizarPrecoItem(item.id));
        linha.querySelector('.btn-toggle-status').addEventListener('click', () => window.alternarStatusProduto(item.id, estaAtivo));
        subContainer.appendChild(linha);
    });
};

window.alternarStatusProduto = async function(id, statusAtual) {
    const { error } = await supabaseClient.from('cardapio').update({ ativo: !statusAtual }).eq('id', id);
    if (error) alert("Erro ao atualizar o status do produto.");
    else carregarPainelCardapio();
};

window.atualizarPrecoItem = async function(id) {
    const novoPreco = parseFloat(document.getElementById(`preco-${id}`).value);
    if (isNaN(novoPreco) || novoPreco <= 0) {
        alert("Por favor, insira um preço válido.");
        return;
    }
    const { error } = await supabaseClient.from('cardapio').update({ preco: novoPreco }).eq('id', id);
    if (error) alert("Erro ao salvar o novo preço.");
    else alert("Preço atualizado com sucesso!");
};