/**
 * @file FinancePage.tsx
 * @description Tela Extrato Financeiro com histórico de movimentações, exportação CSV, despesas por categoria e alertas de orçamento dinâmicos.
 */

import React, { useState } from 'react';
import {
  Download,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  AlertTriangle,
  Utensils,
  Briefcase,
  Car,
  ShoppingBag,
  TrendingUp,
  Trash2,
  Pencil,
  FileSpreadsheet,
  ArrowRightLeft,
  Calendar,
  X
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useAppData } from '../hooks/useAppData';
import { formatCurrency, formatDateBr, getMonthKeyFromDueDate } from '../utils/formatters';
import { deleteTransaction } from '../services/storage';
import { NewTransactionModal } from '../components/modals/NewTransactionModal';
import { BudgetLimitsModal } from '../components/modals/BudgetLimitsModal';
import { OpenFinanceModal } from '../components/modals/OpenFinanceModal';
import { FinanceBudget } from '../components/FinanceBudget';

interface FinancePageProps {
  onOpenReport: () => void;
  onOpenRendimento?: () => void;
}

export const FinancePage: React.FC<FinancePageProps> = ({ onOpenReport, onOpenRendimento }) => {
  const { data, livePrices, reloadData } = useAppData();
  const [activeTab, setActiveTab] = useState<'extrato' | 'orcamento'>('extrato');
  const [showNewTxModal, setShowNewTxModal] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showOpenFinanceModal, setShowOpenFinanceModal] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('todas');
  const [filterMonth, setFilterMonth] = useState<string>('');
  const today = new Date();
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [categoryChartMonth, setCategoryChartMonth] = useState<string>(currentMonthKey);
  const [currYear, currMonth] = currentMonthKey.split('-').map(Number);

  const totalReceitas = data.transactions
    .filter((t) => t.type === 'receita' && t.date.startsWith(currentMonthKey))
    .reduce((acc, t) => acc + t.amount, 0);

  const totalDespesas = data.transactions
    .filter((t) => t.type === 'despesa' && t.date.startsWith(currentMonthKey))
    .reduce((acc, t) => acc + t.amount, 0);

  const saldoMes = totalReceitas - totalDespesas;

  // Cálculos de Saldo Geral e Fluxo de Caixa
  const totalRendimentos = (data.rendimentos || []).reduce((acc, r) => acc + r.amount, 0);

  const saldoCorrente = data.transactions.reduce((acc, t) => {
    return t.type === 'receita' ? acc + t.amount : acc - t.amount;
  }, 0) + totalRendimentos;

  const saldoCripto = (data.cryptos || []).reduce((acc, c) => {
    const livePrice = livePrices?.cryptos[c.symbol.toUpperCase()]?.brl || c.unitPriceBrl;
    return acc + (c.amount * livePrice);
  }, 0);

  const saldoGeral = saldoCorrente + saldoCripto;

  const cashFlowData = (totalReceitas === 0 && totalDespesas === 0)
    ? [{ name: 'Vazio', value: 1, color: '#e2e8f0' }]
    : [
        { name: 'Receitas', value: totalReceitas, color: '#6366f1' },
        { name: 'Despesas', value: totalDespesas, color: '#ec4899' },
      ];

  const knownSalaries = Object.entries(data.monthlySalaries || {})
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(e => e[1]);
  const lastKnownSalary = knownSalaries.length > 0 ? knownSalaries[knownSalaries.length - 1] : (data.salary || 0);
  const monthsNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  // Cálculo de Previsão Mês Atual
  const currentMonthSalary = data.monthlySalaries?.[currentMonthKey] ?? lastKnownSalary;
  const currentMonthExtra = data.monthlyExtras?.[currentMonthKey] ?? 0;
  const previsaoReceitasAtual = currentMonthSalary + currentMonthExtra;
  
  const previsaoDespesasAtual = (data.fixedBills || []).reduce((acc, b) => {
    const bRecurrence = b.recurrence || 'mensal';
    const bMonthKey = getMonthKeyFromDueDate(b.dueDate);
    if (!bMonthKey) return acc + b.amount;
    if (bRecurrence === 'unico') {
      return bMonthKey === currentMonthKey ? acc + b.amount : acc;
    }
    return bMonthKey <= currentMonthKey ? acc + b.amount : acc;
  }, 0);

  const paidFixedBillsCurrent = data.bills
    .filter(b => b.fixedBillId && b.dueDate.startsWith(currentMonthKey) && b.status === 'pago')
    .reduce((acc, b) => acc + b.amount, 0);

  const unpaidNormalBillsCurrent = data.bills
    .filter(b => !b.fixedBillId && b.dueDate.startsWith(currentMonthKey) && b.status !== 'pago')
    .reduce((acc, b) => acc + b.amount, 0);

  const contasPendentesAtual = Math.max(0, previsaoDespesasAtual - paidFixedBillsCurrent) + unpaidNormalBillsCurrent;

  const currentMonthName = monthsNames[currMonth - 1];

  // Cálculo de Previsão Próximo Mês
  const nextMonthD = new Date();
  nextMonthD.setMonth(nextMonthD.getMonth() + 1);
  const nextMonthKey = `${nextMonthD.getFullYear()}-${String(nextMonthD.getMonth() + 1).padStart(2, '0')}`;

  const nextMonthSalary = data.monthlySalaries?.[nextMonthKey] ?? lastKnownSalary;
  const nextMonthExtra = data.monthlyExtras?.[nextMonthKey] ?? 0;

  const previsaoReceitas = nextMonthSalary + nextMonthExtra;
  const previsaoDespesas = (data.fixedBills || []).reduce((acc, b) => {
    const bRecurrence = b.recurrence || 'mensal';
    const bMonthKey = getMonthKeyFromDueDate(b.dueDate);
    if (!bMonthKey) return acc + b.amount;
    
    if (bRecurrence === 'unico') {
      return bMonthKey === nextMonthKey ? acc + b.amount : acc;
    }
    return bMonthKey <= nextMonthKey ? acc + b.amount : acc;
  }, 0);

  const nextMonthNormalBills = data.bills
    .filter(b => !b.fixedBillId && b.dueDate.startsWith(nextMonthKey) && b.status !== 'pago')
    .reduce((acc, b) => acc + b.amount, 0);

  const contasPendentesProx = previsaoDespesas + nextMonthNormalBills;

  const nextMonthName = monthsNames[nextMonthD.getMonth()];

  // Novos Cálculos de Projeção
  const isSalaryReceived_M1 = data.transactions.some(
    t => t.type === 'receita' && (t.source === 'salario' || t.category === 'Salário') && t.date.startsWith(currentMonthKey)
  );

  const salarioRecebido_M1 = data.transactions
    .filter(t => t.type === 'receita' && (t.source === 'salario' || t.category === 'Salário') && t.date.startsWith(currentMonthKey))
    .reduce((acc, t) => acc + t.amount, 0);

  const faltaReceber_M1 = isSalaryReceived_M1 ? 0 : Math.max(0, previsaoReceitasAtual - salarioRecebido_M1);
  const salarioAcumulado_M1 = saldoCorrente + faltaReceber_M1;
  const salarioAcumDesconto_M1 = salarioAcumulado_M1 - contasPendentesAtual;
  
  const salarioAcumulado_M2 = salarioAcumDesconto_M1 + previsaoReceitas;
  const salarioAcumDesconto_M2 = salarioAcumulado_M2 - contasPendentesProx;

  // Filtrar transações por categoria e por mês
  const filteredTransactions = data.transactions
    .filter((t) => {
      const matchesCategory = filterCategory === 'todas' || t.category.toLowerCase() === filterCategory.toLowerCase();
      const matchesMonth = !filterMonth || (t.date && t.date.startsWith(filterMonth));
      return matchesCategory && matchesMonth;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const colors = ['#ec4899', '#6366f1', '#f97316', '#10b981', '#8b5cf6', '#06b6d4', '#eab308', '#f43f5e', '#3b82f6', '#14b8a6'];

  // 1. Despesas por Categoria no Mês Selecionado
  const monthExpenses = data.transactions.filter(
    (t) => t.type === 'despesa' && t.date.startsWith(categoryChartMonth)
  );
  const monthExpensesByCategory = monthExpenses.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {} as Record<string, number>);

  const monthCategoryExpenses = Object.entries(monthExpensesByCategory)
    .map(([name, value], index) => ({
      name,
      value: Number(value),
      color: colors[index % colors.length]
    }))
    .sort((a, b) => b.value - a.value);

  const totalMonthCategoryExpenses = monthCategoryExpenses.reduce((acc, c) => acc + c.value, 0);
  const hasMonthExpenses = monthCategoryExpenses.length > 0 && totalMonthCategoryExpenses > 0;
  const pieDataMonth = hasMonthExpenses ? monthCategoryExpenses : [{ name: 'Vazio', value: 1, color: '#e2e8f0' }];

  // 2. Total Geral de Gastos por Categoria (Todo o histórico)
  const allTimeExpenses = data.transactions.filter((t) => t.type === 'despesa');
  const allTimeExpensesByCategory = allTimeExpenses.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {} as Record<string, number>);

  const allTimeCategoryExpenses = Object.entries(allTimeExpensesByCategory)
    .map(([name, value], index) => ({
      name,
      value: Number(value),
      color: colors[index % colors.length]
    }))
    .sort((a, b) => b.value - a.value);

  const totalAllTimeCategoryExpenses = allTimeCategoryExpenses.reduce((acc, c) => acc + c.value, 0);
  const hasAllTimeExpenses = allTimeCategoryExpenses.length > 0 && totalAllTimeCategoryExpenses > 0;
  const pieDataAllTime = hasAllTimeExpenses ? allTimeCategoryExpenses : [{ name: 'Vazio', value: 1, color: '#e2e8f0' }];

  // Verificar orçamento (budget) - pega o primeiro que excedeu ou tem alto uso
  let highestBudgetAlert = null;
  if (data.budgets && data.budgets.length > 0) {
    const highest = [...data.budgets].sort((a, b) => b.usedPercentage - a.usedPercentage)[0];
    if (highest.usedPercentage >= 80) {
      highestBudgetAlert = highest;
    }
  }

  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'alimentação':
        return <Utensils className="w-4 h-4 text-pink-600" />;
      case 'renda':
        return <Briefcase className="w-4 h-4 text-indigo-600" />;
      case 'transporte':
        return <Car className="w-4 h-4 text-orange-600" />;
      case 'compras':
        return <ShoppingBag className="w-4 h-4 text-purple-600" />;
      default:
        return <TrendingUp className="w-4 h-4 text-indigo-600" />;
    }
  };

  return (
    <div className="space-y-5 pb-24 animate-in fade-in duration-300">
      {/* Título e Sub-Navegação */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Financeiro
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gestão e Orçamento
          </p>
        </div>

        {/* Toggle Extrato / Orçamento */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('extrato')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${activeTab === 'extrato'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
          >
            Extrato
          </button>
          <button
            onClick={() => setActiveTab('orcamento')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${activeTab === 'orcamento'
              ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
          >
            Previsão
          </button>
        </div>
      </div>

      {activeTab === 'orcamento' ? (
        <FinanceBudget />
      ) : (
        <>
          {/* Saldo Consolidado & Fluxo de Caixa */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card: Saldo Geral Consolidado */}
            <div
              onClick={onOpenRendimento}
              className={`relative overflow-hidden rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-indigo-900 text-white p-6 shadow-xl shadow-indigo-200/60 dark:shadow-none border border-indigo-500/30 ${onOpenRendimento ? 'cursor-pointer group transition-transform active:scale-[0.99]' : ''}`}
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />
              <div className="flex justify-between items-start mb-1">
                <span className="text-[11px] font-bold tracking-wider text-indigo-200 uppercase">
                  Saldo Consolidado
                </span>
                <span className="text-[10px] text-pink-100 bg-pink-500/30 border border-pink-400/40 px-2.5 py-0.5 rounded-full flex items-center gap-1 font-semibold">
                  <TrendingUp className="w-3 h-3" /> Atualizado
                </span>
              </div>
              <div className="text-2xl font-extrabold text-white my-3 tracking-tight">
                {formatCurrency(saldoGeral, data.settings.currency)}
              </div>
              <div className="pt-3 border-t border-indigo-500/40 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-indigo-200 font-medium">Conta Corrente</p>
                  <p className="text-xs font-bold text-white mt-0.5">{formatCurrency(saldoCorrente, data.settings.currency)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-indigo-200 font-medium">Cripto</p>
                  <p className="text-xs font-bold text-white mt-0.5">{formatCurrency(saldoCripto, data.settings.currency)}</p>
                </div>
              </div>
            </div>

            {/* Card: Fluxo de Caixa (Mês) */}
            <div className="bg-white dark:bg-slate-900 rounded-xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800 flex items-center gap-4">
              <div className="w-20 h-20 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={cashFlowData}
                      cx="50%"
                      cy="50%"
                      innerRadius={24}
                      outerRadius={36}
                      paddingAngle={3}
                      dataKey="value"
                      isAnimationActive={false}
                    >
                      {cashFlowData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3 flex-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Receitas</span>
                  </div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{formatCurrency(totalReceitas, data.settings.currency)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Despesas</span>
                  </div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{formatCurrency(totalDespesas, data.settings.currency)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Saldo do Mês */}
          <div className="bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-950 text-white rounded-3xl p-5 shadow-xl shadow-indigo-200/50 dark:shadow-none border border-indigo-800/50 flex items-center justify-between">
            <div>
              <p className="text-xs text-indigo-200 font-bold uppercase tracking-wider mb-1">Saldo do Mês</p>
              <p className="text-2xl font-extrabold text-white tracking-tight">
                {formatCurrency(saldoMes, data.settings.currency)}
              </p>
            </div>
            <div className="p-3 bg-indigo-600/40 rounded-2xl text-indigo-200 border border-indigo-400/30">
              <Wallet className="w-5 h-5" />
            </div>
          </div>

          {/* Botões de Ação Superior */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShowOpenFinanceModal(true)}
              className="col-span-2 py-3 px-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 hover:opacity-90 shadow-md transition-opacity"
            >
              <ArrowRightLeft className="w-4 h-4" /> Conectar Banco (Simulação)
            </button>
            <button
              onClick={onOpenReport}
              id="finance-report-btn"
              className="py-2.5 px-3 bg-white dark:bg-slate-800 border border-emerald-100 dark:border-emerald-900/30 text-emerald-700 dark:text-emerald-400 font-bold rounded-2xl text-[11px] flex items-center justify-center gap-2 hover:bg-emerald-50/50 dark:hover:bg-emerald-900/10 shadow-xs transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" /> Relatórios Avançados
            </button>
            <button
              onClick={() => setShowNewTxModal(true)}
              id="finance-new-tx-btn"
              className="py-2.5 px-3 bg-indigo-600 dark:bg-indigo-600 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 hover:bg-indigo-700 shadow-md shadow-indigo-200 dark:shadow-none transition-all"
            >
              <Plus className="w-4 h-4" /> Nova Transação
            </button>
          </div>

          {/* Cards de Métricas */}
          <div className="space-y-3">
            {/* Receitas */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm border border-indigo-100/80 dark:border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider mb-1">
                  Receitas
                </p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {formatCurrency(totalReceitas, data.settings.currency)}
                </p>
              </div>
              <div className="p-3 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 rounded-2xl">
                <ArrowUpRight className="w-5 h-5 stroke-[2.5px]" />
              </div>
            </div>

            {/* Despesas */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 shadow-sm border border-indigo-100/80 dark:border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs text-pink-600 dark:text-pink-400 font-bold uppercase tracking-wider mb-1">
                  Despesas
                </p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {formatCurrency(totalDespesas, data.settings.currency)}
                </p>
              </div>
              <div className="p-3 bg-pink-50 dark:bg-pink-950/60 text-pink-600 rounded-2xl">
                <ArrowDownRight className="w-5 h-5 stroke-[2.5px]" />
              </div>
            </div>
            {/* Previsão Mês Atual e Próximo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Previsão Mês Atual */}
              <div className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-4 shadow-sm border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-3">
                  Orçamento Previsto ({currentMonthName})
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] text-slate-400 font-semibold mb-1">SALÁRIO PREVISTO</p>
                    <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(previsaoReceitasAtual, data.settings.currency)}
                    </p>

                    <p className="text-[10px] text-slate-400 font-semibold mt-3 mb-1">SALÁRIO ACUMULADO</p>
                    <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(salarioAcumulado_M1, data.settings.currency)}
                    </p>
                    <p className="text-[10px] text-slate-400 font-semibold mt-3 mb-1">SALÁRIO ACUM. COM DESCONTO</p>
                    <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(salarioAcumDesconto_M1, data.settings.currency)}
                    </p>

                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-semibold mb-1">DESPESAS FIXAS</p>
                    <p className="text-sm font-extrabold text-pink-600 dark:text-pink-400">
                      {formatCurrency(previsaoDespesasAtual, data.settings.currency)}
                    </p>
                    <p className="text-[10px] text-slate-400 font-semibold mt-3 mb-1">DESPESAS PENDENTES</p>
                    <p className="text-sm font-extrabold text-pink-500 dark:text-pink-300">
                      {formatCurrency(contasPendentesAtual, data.settings.currency)}
                    </p>                    
                  </div>
                </div>
              </div>

              {/* Previsão Próximo Mês */}
              <div className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl p-4 shadow-sm border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-3">
                  Orçamento Previsto ({nextMonthName})
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] text-slate-400 font-semibold mb-1">SALÁRIO PREVISTO</p>
                    <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(previsaoReceitas, data.settings.currency)}
                    </p>

                    <p className="text-[10px] text-slate-400 font-semibold mt-3 mb-1">SALÁRIO ACUMULADO</p>
                    <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(salarioAcumulado_M2, data.settings.currency)}
                    </p>
                    <p className="text-[10px] text-slate-400 font-semibold mt-3 mb-1">SALÁRIO ACUM. COM DESCONTO</p>
                    <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                      {formatCurrency(salarioAcumDesconto_M2, data.settings.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-semibold mb-1">DESPESAS FIXAS</p>
                    <p className="text-sm font-extrabold text-pink-600 dark:text-pink-400">
                      {formatCurrency(previsaoDespesas, data.settings.currency)}
                    </p>
                    <p className="text-[10px] text-slate-400 font-semibold mt-3 mb-1">DESPESAS PENDENTES</p>
                    <p className="text-sm font-extrabold text-pink-500 dark:text-pink-300">
                      {formatCurrency(contasPendentesProx, data.settings.currency)}
                    </p>
                    
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card: Transações Recentes */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                Transações Recentes
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                {/* Filtro por Mês (Input nativo de calendário/mês) */}
                <div className="flex items-center gap-1.5 bg-indigo-50 dark:bg-slate-800 px-3 py-1 rounded-full border border-transparent focus-within:border-indigo-300 dark:focus-within:border-indigo-600">
                  <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <input
                    type="month"
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-transparent border-none focus:outline-none cursor-pointer dark:[&::-webkit-calendar-picker-indicator]:invert"
                    title="Filtrar por mês"
                  />
                  {filterMonth && (
                    <button
                      onClick={() => setFilterMonth('')}
                      className="text-xs font-bold text-slate-400 hover:text-rose-500 ml-0.5 transition-colors"
                      title="Limpar filtro de mês (ver todos)"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Filtro por Categoria */}
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-slate-800 px-3 py-1 rounded-full border-none focus:outline-none cursor-pointer"
                >
                  <option value="todas">Ver todas</option>
                  {(data.settings.categories || []).map(cat => (
                    <option key={cat} value={cat.toLowerCase()}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {filteredTransactions.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-6 font-medium">
                  Nenhuma transação encontrada com os filtros selecionados.
                </p>
              ) : (
                filteredTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-indigo-50/40 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 shadow-xs flex items-center justify-center">
                        {getCategoryIcon(tx.category)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {tx.description}
                        </p>
                        <p className="text-[11px] text-slate-400 font-medium">
                          {formatDateBr(tx.date)} • {tx.category}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-extrabold ${tx.type === 'receita'
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-pink-600 dark:text-pink-400'
                          }`}
                      >
                        {tx.type === 'receita' ? '+' : '-'} {formatCurrency(tx.amount, data.settings.currency)}
                      </span>
                      <button
                        onClick={() => {
                          (window as any).currentEditTransaction = tx;
                          setShowNewTxModal(true);
                        }}
                        className="opacity-100 group-hover:opacity-100 p-1 text-slate-400 hover:text-indigo-600 transition-opacity"
                        title="Editar"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm('Tem certeza que deseja excluir esta transação?')) {
                            deleteTransaction(tx.id).then(() => reloadData());
                          }
                        }}
                        className="opacity-100 group-hover:opacity-100 p-1 text-slate-400 hover:text-pink-600 transition-opacity"
                        title="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Grid: 2 Gráficos de Gastos por Categoria (Mês e Total Geral) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card 1: Gastos por Categoria (Mês) */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                      Gastos por Categoria (Mês)
                    </h3>
                    <p className="text-[10px] text-slate-400 font-medium">Distribuição do mês selecionado</p>
                  </div>
                  <div className="flex items-center gap-1.5 bg-indigo-50 dark:bg-slate-800 px-2.5 py-1 rounded-full border border-transparent focus-within:border-indigo-300 dark:focus-within:border-indigo-600">
                    <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <input
                      type="month"
                      value={categoryChartMonth}
                      onChange={(e) => setCategoryChartMonth(e.target.value || currentMonthKey)}
                      className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-transparent border-none focus:outline-none cursor-pointer dark:[&::-webkit-calendar-picker-indicator]:invert"
                      title="Selecionar mês"
                    />
                  </div>
                </div>

                <div className="relative flex justify-center my-2">
                  <div className="w-36 h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieDataMonth}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={65}
                          paddingAngle={3}
                          dataKey="value"
                          isAnimationActive={false}
                        >
                          {pieDataMonth.map((entry, index) => (
                            <Cell key={`cell-month-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  {/* Label central no Donut */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total</span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(totalMonthCategoryExpenses, data.settings.currency)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 mt-4 pt-3 border-t border-indigo-100 dark:border-slate-800">
                {!hasMonthExpenses ? (
                  <p className="text-center text-xs text-slate-400 py-4">Nenhuma despesa neste mês.</p>
                ) : (
                  monthCategoryExpenses.map((item) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 truncate pr-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-400 font-medium">
                          {formatCurrency(item.value, data.settings.currency)}
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-white min-w-[36px] text-right">
                          {totalMonthCategoryExpenses > 0
                            ? Math.min(100, Math.max(0, (item.value / totalMonthCategoryExpenses) * 100)).toFixed(0)
                            : 0}%
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Card 2: Total Geral de Gastos por Categoria (Todo o histórico) */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                      Total Geral por Categoria
                    </h3>
                    <p className="text-[10px] text-slate-400 font-medium">Todo o histórico acumulado</p>
                  </div>
                  <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-slate-800 px-2.5 py-1 rounded-full">
                    Geral
                  </span>
                </div>

                <div className="relative flex justify-center my-2">
                  <div className="w-36 h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieDataAllTime}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={65}
                          paddingAngle={3}
                          dataKey="value"
                          isAnimationActive={false}
                        >
                          {pieDataAllTime.map((entry, index) => (
                            <Cell key={`cell-alltime-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  {/* Label central no Donut */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total</span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {formatCurrency(totalAllTimeCategoryExpenses, data.settings.currency)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 mt-4 pt-3 border-t border-indigo-100 dark:border-slate-800">
                {!hasAllTimeExpenses ? (
                  <p className="text-center text-xs text-slate-400 py-4">Nenhuma despesa registrada.</p>
                ) : (
                  allTimeCategoryExpenses.map((item) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 truncate pr-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-slate-400 font-medium">
                          {formatCurrency(item.value, data.settings.currency)}
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-white min-w-[36px] text-right">
                          {totalAllTimeCategoryExpenses > 0
                            ? Math.min(100, Math.max(0, (item.value / totalAllTimeCategoryExpenses) * 100)).toFixed(0)
                            : 0}%
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Card: Alerta de Orçamento */}
          {highestBudgetAlert && (
            <div className="bg-pink-50/90 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-900/40 rounded-3xl p-5 relative overflow-hidden shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-pink-100 dark:bg-pink-900/50 rounded-2xl text-pink-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-pink-900 dark:text-pink-200 text-xs mb-1">
                    Alerta de Orçamento
                  </h4>
                  <p className="text-xs text-pink-700 dark:text-pink-300 leading-relaxed font-medium">
                    Você já atingiu {highestBudgetAlert.usedPercentage}% do seu orçamento planejado para {highestBudgetAlert.name} neste mês.
                  </p>
                  <button
                    onClick={() => setShowBudgetModal(true)}
                    id="finance-adjust-limits-btn"
                    className="mt-2 text-xs font-bold text-pink-700 dark:text-pink-300 underline hover:text-pink-900 block"
                  >
                    Ajustar Limites
                  </button>
                </div>
              </div>
            </div>
          )}

          {showNewTxModal && <NewTransactionModal onClose={() => setShowNewTxModal(false)} />}
          {showBudgetModal && <BudgetLimitsModal onClose={() => setShowBudgetModal(false)} />}
          {showOpenFinanceModal && <OpenFinanceModal onClose={() => setShowOpenFinanceModal(false)} />}
        </>
      )}
    </div>
  );
};
