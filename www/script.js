// Referências DOM
const balanceTotal = document.getElementById('balance-total');
const money_plus = document.getElementById('money-plus');
const money_minus = document.getElementById('money-minus');
const list = document.getElementById('transactions-list');
const form = document.getElementById('form-transaction');
const text = document.getElementById('text');
const amount = document.getElementById('amount');
const savingsTip = document.getElementById('savings-tip');
const monthFilter = document.getElementById('month-filter');

// Navegação por Abas
const tabButtons = document.querySelectorAll('.tab-btn');
const views = document.querySelectorAll('.view');

tabButtons.forEach(button => {
    button.addEventListener('click', () => {
        // Desativa a aba ativa e o botão ativo
        document.querySelector('.tab-btn.active').classList.remove('active');
        document.querySelector('.view.active').classList.remove('active');
        
        // Ativa a aba e o botão clicado
        button.classList.add('active');
        const targetView = document.getElementById(button.dataset.tab);
        if (targetView) {
            targetView.classList.add('active');
        }
    });
});

// Funções de Gerenciamento de Dados (Offline - localStorage)
const generateID = () => Math.floor(Math.random() * 100000000);
const localStorageTransactions = JSON.parse(localStorage.getItem('transactions'));
let transactions = localStorageTransactions !== null ? localStorageTransactions : [];

// 1. ADICIONAR NOVA TRANSAÇÃO
function addTransaction(e) {
    e.preventDefault();

    if (text.value.trim() === '' || amount.value.trim() === '') {
        alert('Por favor, preencha todos os campos.');
        return;
    }

    const transaction = {
        id: generateID(),
        text: text.value,
        amount: +amount.value,
        // Adiciona a data no formato ISO
        date: new Date().toISOString() 
    };

    transactions.push(transaction);
    updateLocalStorage();
    init(); // Reinicia para atualizar lista e filtros
    
    text.value = '';
    amount.value = '';
    
    // Volta para a aba de Resumo
    document.querySelector('.tab-btn[data-tab="summary-view"]').click();
}

// 2. ADICIONAR AO DOM (Renderização)
function addTransactionDOM(transaction) {
    // Converte a data ISO para um formato amigável
    const transactionDate = new Date(transaction.date);
    const formattedDate = transactionDate.toLocaleDateString('pt-BR');
    
    const isExpense = transaction.amount < 0;
    const sign = isExpense ? '-' : '+';
    const item = document.createElement('li');

    item.classList.add(isExpense ? 'minus' : 'plus');
    
    // Formatação para R$ 0.000,00
    const formattedAmount = Math.abs(transaction.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    
    item.innerHTML = `
        <div class="transaction-details">
            <span class="transaction-text">${transaction.text}</span>
            <span class="transaction-date">${formattedDate}</span>
        </div>
        <span class="transaction-amount ${isExpense ? 'minus' : 'plus'}">
            ${sign} R$ ${formattedAmount}
        </span>
        <button class="delete-btn" onclick="removeTransaction(${transaction.id})">
            &times;
        </button>
    `;

    list.appendChild(item);
}

// 3. LÓGICA DE DICAS PARA ECONOMIZAR (MODIFICADA)
function updateSavingsTips(income, expense) {
    const balance = income - expense;
    let tip = '';

    if (transactions.length < 5) {
         tip = "Comece registrando pelo menos 5 transações para que possamos analisar seus hábitos financeiros e oferecer dicas personalizadas.";
    } 
    // CONDIÇÃO ATUALIZADA: Receita é INFERIOR ou IGUAL às Despesas (Saldo <= 0)
    else if (balance <= 0) {
        
        const expenseFormatted = expense.toLocaleString('pt-BR', { minimumFractionDigits: 2 });

        if (balance < 0) {
             tip = `ALERTA! A sua Receita é INFERIOR às Despesas (R$ ${expenseFormatted}). Para reverter o déficit, congele imediatamente compras não essenciais. Analise o Histórico e corte os 3 maiores gastos.`;
        } else { // balance is exactly 0
             tip = `Atenção! Suas Despesas (R$ ${expenseFormatted}) estão IGUAIS às Receitas. Você não está poupando. Comece a aplicar a regra 50/30/20: separe pelo menos 20% da sua receita para poupança/investimento.`;
        }
    } 
    // Se Saldo > 0 (Receita > Despesa)
    else if (balance > 0) {
        if (balance > 500) {
            tip = `Parabéns! Seu saldo está ótimo (R$ ${balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}). Considere investir 20% deste valor em uma poupança de emergência ou em um investimento de longo prazo.`;
        } else { // 0 < balance <= 500
            tip = "Seu saldo é positivo! Mantenha o controle. Identifique sua maior despesa recorrente e tente reduzir 10% desse valor no próximo mês, aumentando sua margem de lucro.";
        }
    } else {
        tip = "Continue registrando seus dados para receber dicas inteligentes e melhorar sua saúde financeira!";
    }

    savingsTip.innerText = tip;
}


// 4. ATUALIZAR VALORES (Refatorado para incluir Dicas)
function updateValues(transactionsToCalc = transactions) {
    const amounts = transactionsToCalc.map(transaction => transaction.amount);

    const total = amounts
        .reduce((acc, item) => (acc += item), 0);

    const income = amounts
        .filter(item => item > 0)
        .reduce((acc, item) => (acc += item), 0);

    const expense = amounts
        .filter(item => item < 0)
        .reduce((acc, item) => (acc += item), 0) * -1; 

    // Atualiza a interface (Resumo sempre usa TODAS as transações)
    if (transactionsToCalc === transactions) {
        balanceTotal.innerText = `R$ ${total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        money_plus.innerText = `R$ ${income.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        money_minus.innerText = `R$ ${expense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        updateSavingsTips(income, expense);
    }
}


// 5. LÓGICA DO FILTRO POR MÊS
function populateMonthFilter() {
    // Limpa opções antigas, exceto a primeira ('Todos os Meses')
    while (monthFilter.options.length > 1) {
        monthFilter.remove(1);
    }
    
    const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

    // Obtém todos os meses únicos e os ordena
    const months = [...new Set(
        transactions.map(t => {
            const date = new Date(t.date);
            // Formato 'AAAA-MM' para garantir a ordenação correta e identificação
            return date.getFullYear() + '-' + (date.getMonth() + 1).toString().padStart(2, '0');
        })
    )].sort().reverse(); // Ordena do mais recente para o mais antigo

    months.forEach(monthKey => {
        const [year, monthIndex] = monthKey.split('-');
        const monthName = monthNames[parseInt(monthIndex) - 1];
        
        const option = document.createElement('option');
        option.value = monthKey;
        option.innerText = `${monthName} de ${year}`;
        monthFilter.appendChild(option);
    });
}

function filterTransactions() {
    const selectedMonthKey = monthFilter.value;
    list.innerHTML = '';
    
    let filteredTransactions = transactions;

    if (selectedMonthKey !== 'all') {
        filteredTransactions = transactions.filter(t => {
            const tDate = new Date(t.date);
            // Cria a chave 'AAAA-MM' para comparação
            const tMonthKey = tDate.getFullYear() + '-' + (tDate.getMonth() + 1).toString().padStart(2, '0');
            return tMonthKey === selectedMonthKey;
        });
    }

    // Garante que as transações mais recentes apareçam primeiro no histórico
    const sortedFilteredTransactions = [...filteredTransactions].reverse();
    
    if (sortedFilteredTransactions.length === 0) {
         list.innerHTML = `<li style="justify-content: center; color: #6c757d;">Nenhuma transação encontrada para este período.</li>`;
    } else {
        sortedFilteredTransactions.forEach(addTransactionDOM);
    }
}

// 6. REMOVER TRANSAÇÃO
function removeTransaction(id) {
    if (!confirm("Tem certeza que deseja remover esta transação?")) {
        return;
    }
    transactions = transactions.filter(transaction => transaction.id !== id);

    updateLocalStorage();
    init(); 
}

// 7. ATUALIZAR LOCAL STORAGE
function updateLocalStorage() {
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

// 8. INICIALIZAÇÃO
function init() {
    list.innerHTML = ''; 
    
    // Atualiza o Resumo e as Dicas
    updateValues(); 
    
    // Popula o filtro e exibe as transações
    populateMonthFilter();
    filterTransactions();  
}

// Event Listeners
form.addEventListener('submit', addTransaction);
monthFilter.addEventListener('change', filterTransactions); // Evento para filtrar

init();