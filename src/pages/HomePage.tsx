/**
 * @file HomePage.tsx
 * @description Tela Visão Geral (Home) com calendário, próximas contas, transações, orçamento previsto e cripto.
 */

import React, { useState } from 'react';
import {
  TrendingUp,
  MoreVertical,
  Calendar,
  CreditCard,
  Zap,
  ArrowUpRight,
  ChevronDown,
  Clock,
  Activity,
  Wallet,
  ArrowDownToLine,
  ArrowUpFromLine,
  Sparkles
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, AreaChart, Area } from 'recharts';
import { useAppData } from '../hooks/useAppData';
import { formatCurrency, formatDateBr, getMonthKeyFromDueDate, getDayFromDueDate } from '../utils/formatters';
import { TabType } from '../types';
import { DayDetailsModal, CalendarEvent } from '../components/modals/DayDetailsModal';
import { toggleBillPaid, addBill } from '../services/storage';
import { CryptoIcon } from '../components/CryptoIcon';

interface HomePageProps {
  onNavigateTab: (tab: TabType) => void;
  onOpenRendimento?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigateTab, onOpenRendimento }) => {
  const { data, livePrices, reloadData } = useAppData();

  const today = new Date();
  const [calendarDate, setCalendarDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const currentYear = calendarDate.getFullYear();
  const currentMonth = calendarDate.getMonth();

  // ==========================================
  // CÁLCULOS GERAIS
  // ==========================================
  const currentMonthIdx = currentMonth;
  const currentYearIdx = currentYear;

  const isThisMonth = (dateStr: string) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    return d.getMonth() === currentMonthIdx && d.getFullYear() === currentYearIdx;
  };

  const receitasMes = data.transactions
    .filter((t) => t.type === 'receita' && isThisMonth(t.date))
    .reduce((acc, t) => acc + t.amount, 0);

  const despesasMes = data.transactions
    .filter((t) => t.type === 'despesa' && isThisMonth(t.date))
    .reduce((acc, t) => acc + t.amount, 0);

  const totalRendimentos = data.rendimentos.reduce((acc, r) => acc + r.amount, 0);

  const saldoCorrente = data.transactions.reduce((acc, t) => {
    return t.type === 'receita' ? acc + t.amount : acc - t.amount;
  }, 0) + totalRendimentos;

  const saldoCripto = data.cryptos.reduce((acc, c) => {
    const livePrice = livePrices?.cryptos[c.symbol.toUpperCase()]?.brl || c.unitPriceBrl;
    return acc + (c.amount * livePrice);
  }, 0);

  const currentMonthYyyyMm = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  const getVirtualFixedBills = (yyyyMm: string) => {
    const virtualBills: any[] = [];
    (data.fixedBills || []).forEach(b => {
      const bRecurrence = b.recurrence || 'mensal';
      const bMonthKey = getMonthKeyFromDueDate(b.dueDate);
      let shouldShow = true;
      if (bMonthKey) {
        if (bRecurrence === 'unico') {
          shouldShow = bMonthKey === yyyyMm;
        } else {
          shouldShow = bMonthKey <= yyyyMm;
        }
      }
      if (shouldShow && b.dueDate) {
        const alreadyGenerated = data.bills.some(realBill => realBill.fixedBillId === b.id && realBill.dueDate.startsWith(yyyyMm));
        if (!alreadyGenerated) {
          const day = getDayFromDueDate(b.dueDate) || '01';
          const fakeDueDate = `${yyyyMm}-${day}`;
          virtualBills.push({
            id: `virtual-${b.id}-${yyyyMm}`,
            title: b.name,
            amount: b.amount,
            dueDate: fakeDueDate,
            status: 'pendente',
            iconName: b.icon || 'Home',
            fixedBillId: b.id,
            isVirtual: true,
            originalBill: b
          });
        }
      }
    });
    return virtualBills;
  };

  const nextMonthD = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
  const nextMonthKey = `${nextMonthD.getFullYear()}-${String(nextMonthD.getMonth() + 1).padStart(2, '0')}`;
  
  const allVirtuals = [...getVirtualFixedBills(currentMonthYyyyMm), ...getVirtualFixedBills(nextMonthKey)];
  const allBills = [...data.bills, ...allVirtuals];

  const isCardBill = (b: { paymentMethod?: string; iconName?: string; category?: string; title?: string; paymentSource?: string }) => {
    return (
      b.paymentMethod === 'cartao' ||
      b.iconName === 'CreditCard' ||
      b.category?.toLowerCase().includes('cartão') ||
      b.category?.toLowerCase().includes('cartao') ||
      b.title?.toLowerCase().includes('fatura') ||
      b.title?.toLowerCase().includes('cartão') ||
      b.title?.toLowerCase().includes('cartao') ||
      Boolean(b.paymentSource && b.paymentSource.startsWith('cc:')) ||
      (data.creditCards || []).some(c => c.id === b.paymentSource)
    );
  };

  const faturaCartaoProximoMes = allBills
    .filter((b) => isCardBill(b) && b.dueDate?.startsWith(nextMonthKey))
    .reduce((acc, b) => acc + Number(b.amount || 0), 0);

  const faturasCartaoAtual = allBills.filter((b) => isCardBill(b) && b.dueDate?.startsWith(currentMonthYyyyMm));
  const hasFaturaAtual = faturasCartaoAtual.length > 0;
  const isFaturaAtualPendente = hasFaturaAtual ? faturasCartaoAtual.some(b => b.status !== 'pago') : false;
  const statusFaturaAtualTexto = hasFaturaAtual ? (isFaturaAtualPendente ? '(Pendente)' : '(Pago)') : '';

  const saldoGeral = saldoCorrente + saldoCripto;

  const pendingBills = allBills.filter((b) => b.status !== 'pago');
  const billsTotal = pendingBills.reduce((acc, b) => acc + b.amount, 0);

  const cashFlowData = (receitasMes === 0 && despesasMes === 0)
    ? [{ name: 'Vazio', value: 1, color: '#e2e8f0' }]
    : [
      { name: 'Receitas', value: receitasMes, color: '#6366f1' },
      { name: 'Despesas', value: despesasMes, color: '#ec4899' },
    ];

  const savingsRate = receitasMes > 0 ? ((receitasMes - despesasMes) / receitasMes) * 100 : 0;

  const historicalCardData: Record<string, number> = {
    '01': 8326.74,
    '02': 3970.05,
    '03': 4085.83,
    '04': 5147.60,
    '05': 2301.93,
    '06': 966.27,
    '07': 2131.35
  };

  const monthsNamesShort = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const yearlyChartData = monthsNamesShort.map((monthName, index) => {
    const monthStr = String(index + 1).padStart(2, '0');
    const yyyyMm = `${currentYearIdx}-${monthStr}`;

    const virtualsForMonth = getVirtualFixedBills(yyyyMm);
    const allBillsForMonth = [...data.bills.filter(b => b.dueDate?.startsWith(yyyyMm)), ...virtualsForMonth];

    let faturaMes = allBillsForMonth
      .filter(b => isCardBill(b))
      .reduce((acc, b) => acc + Number(b.amount || 0), 0);

    // Injeta os dados históricos no gráfico para o ano de 2026
    if (currentYearIdx === 2026) {
      const hist = historicalCardData[monthStr] || 0;
      faturaMes += hist; // Soma as faturas cadastradas no app com o histórico
    }

    const gastosMes = data.transactions
      .filter(t => t.type === 'despesa' && t.date.startsWith(yyyyMm))
      .reduce((acc, t) => acc + t.amount, 0);

    return {
      name: monthName,
      Cartão: faturaMes,
      Geral: gastosMes
    };
  });

  // ==========================================
  // 1. CALENDÁRIO
  // ==========================================
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const currentYyyyMm = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  
  const customSalaryDateStr = data.monthlySalaryDates?.[currentYyyyMm];
  const paymentDay = customSalaryDateStr ? parseInt(customSalaryDateStr.split('-')[2], 10) : Math.min(30, daysInMonth);

  const monthsNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const monthName = monthsNames[currentMonth];

  const isSalaryReceived = data.transactions.some(t => t.source === 'salario' && t.date.startsWith(currentYyyyMm));

  const [selectedDay, setSelectedDay] = useState<{ date: string; events: CalendarEvent[] } | null>(null);

  const handlePrevMonth = () => setCalendarDate(new Date(currentYear, currentMonth - 1, 1));
  const handleNextMonth = () => setCalendarDate(new Date(currentYear, currentMonth + 1, 1));

  const getEventsForDay = (day: number): CalendarEvent[] => {
    const events: CalendarEvent[] = [];
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayStr = String(day).padStart(2, '0');

    // Contas a pagar
    data.bills.forEach(b => {
      if (b.dueDate === dateStr) {
        events.push({ id: b.id, title: b.title, amount: b.amount, type: 'debito', source: 'conta', status: b.status });
      }
    });

    // Contas fixas (evitando duplicação)
    (data.fixedBills || []).forEach(b => {
      const bRecurrence = b.recurrence || 'mensal';
      const bMonthKey = getMonthKeyFromDueDate(b.dueDate);

      let shouldShow = true;
      if (bMonthKey) {
        if (bRecurrence === 'unico') {
          shouldShow = bMonthKey === currentYyyyMm;
        } else {
          shouldShow = bMonthKey <= currentYyyyMm;
        }
      }

      const bDay = getDayFromDueDate(b.dueDate);
      if (shouldShow && bDay === dayStr) {
        const alreadyGenerated = data.bills.some(realBill => realBill.fixedBillId === b.id && realBill.dueDate.startsWith(currentYyyyMm));
        if (!alreadyGenerated) {
          events.push({ id: b.id, title: b.name, amount: b.amount, type: 'debito', source: 'conta_fixa' });
        }
      }
    });

    // Transações
    const billTxIds = new Set(data.bills.map(b => b.transactionId).filter(Boolean));

    data.transactions.forEach(t => {
      if (billTxIds.has(t.id)) return; // Evita duplicar o ponto no calendário se já tem uma conta paga com essa transação

      if (t.date === dateStr) {
        events.push({ id: t.id, title: t.description, amount: t.amount, type: t.type === 'receita' ? 'renda' : 'debito', source: 'transacao' });
      }
    });

    // Salário
    if (day === paymentDay && !isSalaryReceived) {
      const sal = data.monthlySalaries?.[currentYyyyMm] ?? data.salary;
      if (sal && sal > 0) {
        events.push({ id: 'salary-' + currentYyyyMm, title: 'Salário Mensal Fixo', amount: sal, type: 'renda', source: 'salario' });
      }
    }

    return events;
  };

  const handleDayClick = (day: number) => {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const events = getEventsForDay(day);
    setSelectedDay({ date: dateStr, events });
  };

  // ==========================================
  // 3. PRÓXIMAS CONTAS (Até 8)
  // ==========================================
  const upcomingBills = pendingBills
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 8);

  const todayStr = new Date().toISOString().split('T')[0];
  const twoDaysFromNow = new Date();
  twoDaysFromNow.setDate(twoDaysFromNow.getDate() + 2);
  const twoDaysStr = twoDaysFromNow.toISOString().split('T')[0];

  const urgentBills = upcomingBills.filter(b => b.dueDate <= twoDaysStr);
  const topUrgentBills = urgentBills.slice(0, 3);

  // ==========================================
  // CONTAS DO MÊS SELECIONADO NO CALENDÁRIO
  // ==========================================
  const selectedMonthBillsList: Array<{ id: string; title: string; amount: number; dueDate: string; status: string; isFixed: boolean }> = [];

  data.bills.forEach(b => {
    if (b.dueDate.startsWith(currentYyyyMm)) {
      selectedMonthBillsList.push({ id: b.id, title: b.title, amount: b.amount, dueDate: b.dueDate, status: b.status, isFixed: false });
    }
  });

  (data.fixedBills || []).forEach(b => {
    const bRecurrence = b.recurrence || 'mensal';
    const bMonthKey = getMonthKeyFromDueDate(b.dueDate);

    let shouldShow = true;
    if (bMonthKey) {
      if (bRecurrence === 'unico') {
        shouldShow = bMonthKey === currentYyyyMm;
      } else {
        shouldShow = bMonthKey <= currentYyyyMm;
      }
    }

    if (shouldShow && b.dueDate) {
      const alreadyGenerated = data.bills.some(realBill => realBill.fixedBillId === b.id && realBill.dueDate.startsWith(currentYyyyMm));
      if (!alreadyGenerated) {
        const day = getDayFromDueDate(b.dueDate) || '01';
        const fakeDueDate = `${currentYyyyMm}-${day}`;
        selectedMonthBillsList.push({ id: b.id, title: b.name, amount: b.amount, dueDate: fakeDueDate, status: 'pendente', isFixed: true });
      }
    }
  });

  selectedMonthBillsList.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // ==========================================
  // 4. ORÇAMENTO PREVISTO (MÊS ATUAL E SEGUINTE)
  // ==========================================
  const realCurrentYear = today.getFullYear();
  const realCurrentMonthIndex = today.getMonth();
  const realCurrentYyyyMm = `${realCurrentYear}-${String(realCurrentMonthIndex + 1).padStart(2, '0')}`;

  const expectedSalaryCurrentMonth = data.monthlySalaries?.[realCurrentYyyyMm] ?? data.salary ?? 0;
  const expectedExtrasCurrentMonth = data.monthlyExtras?.[realCurrentYyyyMm] ?? 0;
  const totalRendaAtual = expectedSalaryCurrentMonth + expectedExtrasCurrentMonth;

  const projectedFixedBillsCurrent = (data.fixedBills || []).reduce((acc, b) => {
    const bRecurrence = b.recurrence || 'mensal';
    const bMonthKey = getMonthKeyFromDueDate(b.dueDate);
    let shouldShow = true;
    if (bMonthKey) {
      if (bRecurrence === 'unico') {
        shouldShow = bMonthKey === realCurrentYyyyMm;
      } else {
        shouldShow = bMonthKey <= realCurrentYyyyMm;
      }
    }
    return acc + (shouldShow ? b.amount : 0);
  }, 0);

  const paidFixedBillsCurrent = data.bills
    .filter(b => b.fixedBillId && b.dueDate.startsWith(realCurrentYyyyMm) && b.status === 'pago')
    .reduce((acc, b) => acc + b.amount, 0);

  const unpaidNormalBillsCurrent = data.bills
    .filter(b => !b.fixedBillId && b.dueDate.startsWith(realCurrentYyyyMm) && b.status !== 'pago')
    .reduce((acc, b) => acc + b.amount, 0);

  const contasPendentesAtual = Math.max(0, projectedFixedBillsCurrent - paidFixedBillsCurrent) + unpaidNormalBillsCurrent;

  const isSalaryReceivedCurrent = data.transactions.some(
    t => t.type === 'receita' && (t.source === 'salario' || t.category === 'Salário') && t.date.startsWith(realCurrentYyyyMm)
  );

  const salarioRecebidoAtual = data.transactions
    .filter(t => t.type === 'receita' && (t.source === 'salario' || t.category === 'Salário') && t.date.startsWith(realCurrentYyyyMm))
    .reduce((acc, t) => acc + t.amount, 0);

  const faltaReceberAtual = isSalaryReceivedCurrent ? 0 : Math.max(0, totalRendaAtual - salarioRecebidoAtual);

  const salarioAcumuladoAtual = saldoCorrente + faltaReceberAtual;
  const budgetRestanteAtual = salarioAcumuladoAtual - contasPendentesAtual;
  const mesAtualNome = monthsNames[realCurrentMonthIndex];

  const nextMonthDate = new Date();
  nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);
  const nextMonthYear = nextMonthDate.getFullYear();
  const nextMonthIndex = nextMonthDate.getMonth();
  const nextMonthYyyyMm = `${nextMonthYear}-${String(nextMonthIndex + 1).padStart(2, '0')}`;

  const expectedSalaryNextMonth = data.monthlySalaries?.[nextMonthYyyyMm] ?? data.salary ?? 0;
  const expectedExtrasNextMonth = data.monthlyExtras?.[nextMonthYyyyMm] ?? 0;
  const totalRendaProx = expectedSalaryNextMonth + expectedExtrasNextMonth;

  const projectedFixedBills = (data.fixedBills || []).reduce((acc, b) => {
    const bRecurrence = b.recurrence || 'mensal';
    const bMonthKey = getMonthKeyFromDueDate(b.dueDate);
    let shouldShow = true;
    if (bMonthKey) {
      if (bRecurrence === 'unico') {
        shouldShow = bMonthKey === nextMonthYyyyMm;
      } else {
        shouldShow = bMonthKey <= nextMonthYyyyMm;
      }
    }
    return acc + (shouldShow ? b.amount : 0);
  }, 0);

  const nextMonthNormalBills = data.bills
    .filter(b => !b.fixedBillId && b.dueDate.startsWith(nextMonthYyyyMm) && b.status !== 'pago')
    .reduce((acc, b) => acc + b.amount, 0);

  const contasPendentesProx = projectedFixedBills + nextMonthNormalBills;

  const salarioAcumuladoProx = budgetRestanteAtual + totalRendaProx;
  const budgetRestanteProx = salarioAcumuladoProx - contasPendentesProx;
  const mesSeguinteNome = monthsNames[nextMonthIndex];

  const anotherMonthDate = new Date();
  anotherMonthDate.setMonth(today.getMonth() + 2);
  const anotherMonthYear = anotherMonthDate.getFullYear();
  const anotherMonthIndex = anotherMonthDate.getMonth();
  const anotherMonthYyyyMm = `${anotherMonthYear}-${String(anotherMonthIndex + 1).padStart(2, '0')}`;

  const expectedSalaryAnotherMonth = data.monthlySalaries?.[anotherMonthYyyyMm] ?? data.salary ?? 0;
  const expectedExtrasAnotherMonth = data.monthlyExtras?.[anotherMonthYyyyMm] ?? 0;
  const totalRendaOutro = expectedSalaryAnotherMonth + expectedExtrasAnotherMonth;

  const projectedFixedBillsAnother = (data.fixedBills || []).reduce((acc, b) => {
    const bRecurrence = b.recurrence || 'mensal';
    const bMonthKey = getMonthKeyFromDueDate(b.dueDate);
    let shouldShow = true;
    if (bMonthKey) {
      if (bRecurrence === 'unico') {
        shouldShow = bMonthKey === anotherMonthYyyyMm;
      } else {
        shouldShow = bMonthKey <= anotherMonthYyyyMm;
      }
    }
    return acc + (shouldShow ? b.amount : 0);
  }, 0);

  const anotherMonthNormalBills = data.bills
    .filter(b => !b.fixedBillId && b.dueDate.startsWith(anotherMonthYyyyMm) && b.status !== 'pago')
    .reduce((acc, b) => acc + b.amount, 0);

  const contasPendentesOutro = projectedFixedBillsAnother + anotherMonthNormalBills;

  const salarioAcumuladoOutro = budgetRestanteProx + totalRendaOutro;
  const budgetRestanteOutro = salarioAcumuladoOutro - contasPendentesOutro;
  const mesOutroNome = monthsNames[anotherMonthIndex];

  // ==========================================
  // 5. TRANSAÇÕES RECENTES (Até 8)
  // ==========================================
  const allRecentItems = [
    ...data.transactions,
    ...data.rendimentos.map(r => ({
      id: r.id,
      description: r.type ? `Rendimento (${r.type})` : 'Rendimento',
      amount: r.amount,
      date: r.date,
      type: 'receita' as const,
      category: 'Rendimento',
    }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 8);

  const recentTransactions = allRecentItems;

  // ==========================================
  // 6. VARIAÇÃO DE CRIPTO
  // ==========================================
  const getLivePriceBrl = (c: any) => livePrices?.cryptos[c.symbol.toUpperCase()]?.brl || c.unitPriceBrl;
  const sortedCryptos = [...data.cryptos].sort((a, b) => (b.amount * getLivePriceBrl(b)) - (a.amount * getLivePriceBrl(a)));


  return (
    <div className="space-y-6 pb-24 animate-in fade-in duration-300">

      {/* Header Info */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Visão Geral
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Tudo em um só lugar</p>
        </div>
        <div className="relative">
          <select
            value={monthsNames[currentMonth]}
            onChange={(e) => {
              const idx = monthsNames.indexOf(e.target.value);
              setCalendarDate(new Date(currentYear, idx, 1));
            }}
            id="home-period-select"
            className="appearance-none bg-white dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 text-xs font-bold text-indigo-900 dark:text-indigo-200 py-2 pl-3.5 pr-8 rounded-full shadow-xs focus:outline-none cursor-pointer"
          >
            {monthsNames.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-indigo-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {topUrgentBills.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-950 text-white rounded-xl p-5 shadow-xl shadow-indigo-200/50 dark:shadow-none border border-indigo-800/50 relative overflow-hidden">
          <div className="flex items-start gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-pink-400" />
            <h4 className="font-bold text-xs tracking-wider uppercase text-pink-300">
              {topUrgentBills.length > 1 ? 'Próximas Contas' : 'Próxima Conta'}
            </h4>
          </div>
          <div className="space-y-3">
            {topUrgentBills.map(bill => (
              <div key={bill.id} className="flex items-center justify-between gap-3 bg-indigo-900/30 p-3 rounded-2xl border border-indigo-500/20">
                <div className="flex-1">
                  <p className="text-xs font-bold text-white mb-0.5">{bill.title}</p>
                  {bill.dueDate === todayStr ? (
                    <span className="text-[10px] font-bold text-rose-400 bg-rose-500/20 px-2 py-0.5 rounded-md">Vence Hoje</span>
                  ) : (
                    <p className="text-[10px] font-medium text-indigo-300">Vence em: {formatDateBr(bill.dueDate)}</p>
                  )}
                </div>
                <button
                  onClick={() => {
                    if ((bill as any).isVirtual) {
                      addBill({
                        title: (bill as any).originalBill.name,
                        amount: (bill as any).originalBill.amount,
                        dueDate: bill.dueDate,
                        status: 'pendente',
                        category: (bill as any).originalBill.category || 'Outros',
                        iconName: (bill as any).originalBill.icon || 'Home',
                        fixedBillId: (bill as any).originalBill.id
                      }).then(nb => {
                        toggleBillPaid(nb.id);
                      });
                    } else {
                      toggleBillPaid(bill.id);
                    }
                  }}
                  className="px-4 py-2 bg-pink-500 hover:bg-pink-400 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-pink-500/30 whitespace-nowrap"
                >
                  Pagar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. SALDO GERAL & FLUXO DE CAIXA */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card: Saldo Geral Consolidado */}
        <div
          onClick={onOpenRendimento}
          className="relative overflow-hidden rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-indigo-900 text-white p-6 shadow-xl shadow-indigo-200/60 dark:shadow-none border border-indigo-500/30 cursor-pointer group transition-transform active:scale-[0.99]"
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
              <span className="text-xs font-bold text-slate-900 dark:text-white">{formatCurrency(receitasMes, data.settings.currency)}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Despesas</span>
              </div>
              <span className="text-xs font-bold text-slate-900 dark:text-white">{formatCurrency(despesasMes, data.settings.currency)}</span>
            </div>
          </div>
        </div>

        {/* Cards de Fatura do Cartão */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-gradient-to-br from-pink-600 to-rose-700 rounded-xl p-5 shadow-sm text-white flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-2xl shrink-0">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-pink-100">Fatura do Cartão (Próximo Mês)</p>
              <p className="text-xl font-extrabold mt-0.5">{formatCurrency(faturaCartaoProximoMes, data.settings.currency)}</p>
            </div>
          </div>

          <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-xl p-5 shadow-sm text-white flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-2xl shrink-0">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-indigo-100">Fatura Atual {statusFaturaAtualTexto}</p>
              <p className="text-xl font-extrabold mt-0.5">{formatCurrency(yearlyChartData[new Date().getMonth()]?.Cartão || 0, data.settings.currency)}</p>
            </div>
          </div>
        </div>

        {/* 4a. ORÇAMENTO PREVISTO (Mês Atual) */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl p-5 shadow-sm text-white">
          <div className="flex items-center gap-2 mb-4">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm uppercase">Orçamento Previsto ({mesAtualNome})</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Salário Previsto</p>
              <p className="text-sm font-bold text-white mt-1">{formatCurrency(totalRendaAtual, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Salário Acumulado</p>
              <p className="text-sm font-bold text-white mt-1">{formatCurrency(salarioAcumuladoAtual, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Salário Acum. com Desconto</p>
              <p className={`text-sm font-bold mt-1 ${budgetRestanteAtual >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(budgetRestanteAtual, data.settings.currency)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Despesas Fixas</p>
              <p className="text-sm font-bold text-pink-300 mt-1">{formatCurrency(projectedFixedBillsCurrent, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Despesas Pendentes</p>
              <p className="text-sm font-bold text-pink-300 mt-1">{formatCurrency(contasPendentesAtual, data.settings.currency)}</p>
            </div>
          </div>
        </div>

        {/* 4b. ORÇAMENTO PREVISTO (Próximo Mês) */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl p-5 shadow-sm text-white">
          <div className="flex items-center gap-2 mb-4">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm uppercase">Orçamento Previsto ({mesSeguinteNome})</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Salário Previsto</p>
              <p className="text-sm font-bold text-white mt-1">{formatCurrency(totalRendaProx, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Salário Acumulado</p>
              <p className="text-sm font-bold text-white mt-1">{formatCurrency(salarioAcumuladoProx, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Salário Acum. com Desconto</p>
              <p className={`text-sm font-bold mt-1 ${budgetRestanteProx >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(budgetRestanteProx, data.settings.currency)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Despesas Fixas</p>
              <p className="text-sm font-bold text-pink-300 mt-1">{formatCurrency(projectedFixedBills, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Despesas Pendentes</p>
              <p className="text-sm font-bold text-pink-300 mt-1">{formatCurrency(contasPendentesProx, data.settings.currency)}</p>
            </div>
          </div>
        </div>

        {/* 4c. ORÇAMENTO PREVISTO (Mês Subsequente) */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl p-5 shadow-sm text-white">
          <div className="flex items-center gap-2 mb-4">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm uppercase">Orçamento Previsto ({mesOutroNome})</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Salário Previsto</p>
              <p className="text-sm font-bold text-white mt-1">{formatCurrency(totalRendaOutro, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Salário Acumulado</p>
              <p className="text-sm font-bold text-white mt-1">{formatCurrency(salarioAcumuladoOutro, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Salário Acum. com Desconto</p>
              <p className={`text-sm font-bold mt-1 ${budgetRestanteOutro >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {formatCurrency(budgetRestanteOutro, data.settings.currency)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Despesas Fixas</p>
              <p className="text-sm font-bold text-pink-300 mt-1">{formatCurrency(projectedFixedBillsAnother, data.settings.currency)}</p>
              
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mt-3">Despesas Pendentes</p>
              <p className="text-sm font-bold text-pink-300 mt-1">{formatCurrency(contasPendentesOutro, data.settings.currency)}</p>
            </div>
          </div>
        </div>
      </div>

      {savingsRate > 0 && (
        <div className="bg-orange-50 border border-orange-100 dark:bg-orange-950/30 dark:border-orange-900/40 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-orange-500/10 dark:bg-orange-900/40 rounded-xl text-orange-600 dark:text-orange-400 font-bold shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <p className="text-xs text-orange-950 dark:text-orange-200 leading-snug">
              <strong>Insight:</strong> Você tem uma taxa de economia de {savingsRate.toFixed(1)}% este mês!
            </p>
          </div>
        </div>
      )}



      {/* 1. VISÃO CALENDÁRIO */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-indigo-100/80 dark:border-slate-800 shadow-sm text-xs space-y-2">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <p className="font-bold text-slate-900 dark:text-white">Calendário Financeiro</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handlePrevMonth} className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 font-bold">&lt;</button>
            <span className="font-semibold text-slate-700 dark:text-slate-300 min-w-[80px] text-center">{monthName} {currentYear}</span>
            <button onClick={handleNextMonth} className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 font-bold">&gt;</button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center font-semibold text-slate-400 text-[10px]">
          <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center font-medium">
          {Array.from({ length: firstDayOfMonth }).map((_, i) => (
            <div key={`empty-${i}`} className="py-1.5" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const isToday = day === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear();
            const events = getEventsForDay(day);
            const hasAmarelo = events.some(e => e.source === 'conta_fixa' || e.source === 'salario');
            const hasVermelho = events.some(e => e.status === 'pendente' || e.status === 'atrasado');
            const hasVerde = events.some(e => e.status === 'pago' || e.source === 'transacao');

            return (
              <div
                key={day}
                onClick={() => handleDayClick(day)}
                className={`group relative py-1.5 rounded-lg text-xs cursor-pointer flex flex-col items-center justify-center transition-all ${isToday
                  ? 'bg-indigo-600 text-white font-bold shadow-md'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
              >
                <span>{day}</span>
                <div className="flex items-center gap-0.5 mt-0.5 h-1">
                  {hasVerde && <span className={`w-1.5 h-1.5 rounded-full ${isToday ? 'bg-emerald-300' : 'bg-emerald-500'}`} />}
                  {hasAmarelo && <span className={`w-1.5 h-1.5 rounded-full ${isToday ? 'bg-amber-200' : 'bg-amber-400'}`} />}
                  {hasVermelho && <span className={`w-1.5 h-1.5 rounded-full ${isToday ? 'bg-rose-300' : 'bg-rose-500'}`} />}
                </div>

                {/* Tooltip de eventos */}
                {events.length > 0 && (
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex flex-col w-48 p-2 bg-slate-800 dark:bg-slate-900 text-white rounded-lg shadow-xl z-50 text-left pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity border border-slate-700">
                    <p className="text-[10px] font-bold text-slate-300 border-b border-slate-700 pb-1 mb-1">{day} de {monthName}</p>
                    <div className="flex flex-col gap-1 max-h-32 overflow-y-auto custom-scrollbar">
                      {events.map((e, idx) => {
                        let colorClass = 'text-slate-300';
                        if (e.source === 'conta_fixa' || e.source === 'salario') colorClass = 'text-amber-400';
                        else if (e.status === 'pendente' || e.status === 'atrasado') colorClass = 'text-rose-400';
                        else if (e.status === 'pago' || e.source === 'transacao') colorClass = 'text-emerald-400';

                        return (
                          <div key={idx} className="flex justify-between items-center text-[10px]">
                            <span className={`truncate pr-2 flex-1 ${colorClass}`}>{e.title}</span>
                            <span className={`font-bold ${colorClass}`}>
                              {e.type === 'renda' ? '+' : '-'}{formatCurrency(e.amount, data.settings.currency)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {/* Seta do tooltip */}
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-800 dark:bg-slate-900 border-b border-r border-slate-700 rotate-45" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* CONTAS DO MÊS SELECIONADO */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Contas Previstas - {monthName}</h3>
          </div>
        </div>
        <div className="space-y-2">
          {selectedMonthBillsList.length === 0 ? (
            <div className="text-center py-4 text-xs font-medium text-slate-400">Nenhuma conta prevista para este mês!</div>
          ) : (
            selectedMonthBillsList.map((bill, index) => (
              <div key={bill.id + '-' + index} onClick={() => onNavigateTab('contas')} className="flex items-center justify-between p-3 rounded-2xl bg-indigo-50/40 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-slate-800 cursor-pointer transition-colors border border-transparent hover:border-indigo-100 dark:hover:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-xl shadow-xs border ${
                    bill.status === 'pago' ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 border-emerald-200' :
                    (bill.isFixed ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-500 border-amber-100 dark:border-amber-800/50' : 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 border-rose-100 dark:border-rose-800/50')
                  }`}>
                    <CreditCard className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{bill.title}</p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {formatDateBr(bill.dueDate)}
                      {bill.status === 'pago' && <span className="ml-2 text-emerald-500 font-bold">Pago</span>}
                      {bill.status !== 'pago' && !bill.isFixed && <span className="ml-2 text-rose-500 font-bold">Pendente</span>}
                      {bill.isFixed && <span className="ml-2 text-amber-500 font-bold">Fixa</span>}
                    </p>
                  </div>
                </div>
                <span className={`text-xs font-bold ${bill.status === 'pago' ? 'text-emerald-600' : 'text-slate-900 dark:text-white'}`}>{formatCurrency(bill.amount, data.settings.currency)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 3. PRÓXIMAS CONTAS (Até 8) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-pink-600 dark:text-pink-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Próximas Contas</h3>
          </div>
          <button onClick={() => onNavigateTab('contas')} className="text-xs font-bold text-indigo-600 hover:text-pink-600 flex items-center gap-0.5">
            Ver todas <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="space-y-2">
          {upcomingBills.length === 0 ? (
            <div className="text-center py-4 text-xs font-medium text-slate-400">Nenhuma conta pendente!</div>
          ) : (
            upcomingBills.map(bill => (
              <div key={bill.id} onClick={() => onNavigateTab('contas')} className="flex items-center justify-between p-3 rounded-2xl bg-indigo-50/40 dark:bg-slate-800/60 hover:bg-indigo-50 dark:hover:bg-slate-800 cursor-pointer transition-colors border border-transparent hover:border-indigo-100 dark:hover:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-xl text-pink-500 shadow-xs border border-slate-100 dark:border-slate-800">
                    <CreditCard className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{bill.title}</p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">{formatDateBr(bill.dueDate)}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white">{formatCurrency(bill.amount, data.settings.currency)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 4.5 GRÁFICOS ANUAIS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Gráfico Fatura do Cartão */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800 flex flex-col">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-4">Fatura de Cartões ({currentYearIdx})</h3>
          <div className="h-48 -ml-4 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlyChartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#6a7077ff" opacity={0.5} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} width={45} tickFormatter={(val) => `R$${val}`} />
                <RechartsTooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  labelStyle={{ fontWeight: 'bold', color: '#1e293b' }}
                  formatter={(value: number) => formatCurrency(value, data.settings.currency)}
                  cursor={{ fill: 'transparent' }}
                />
                <Bar dataKey="Cartão" fill="#ec4899" radius={[4, 4, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico Gastos Gerais */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800 flex flex-col">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-4">Gastos Gerais ({currentYearIdx})</h3>
          <div className="h-48 -ml-4 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={yearlyChartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorGastos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} width={45} tickFormatter={(val) => `R$${val}`} />
                <RechartsTooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  labelStyle={{ fontWeight: 'bold', color: '#1e293b' }}
                  formatter={(value: number) => formatCurrency(value, data.settings.currency)}
                />
                <Area type="monotone" dataKey="Geral" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorGastos)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 5. TRANSAÇÕES RECENTES (Até 8) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Transações Recentes</h3>
          </div>
          <button onClick={() => onNavigateTab('financeiro')} className="text-xs font-bold text-indigo-600 hover:text-pink-600 flex items-center gap-0.5">
            Histórico <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="space-y-2">
          {recentTransactions.length === 0 ? (
            <div className="text-center py-4 text-xs font-medium text-slate-400">Nenhuma transação recente!</div>
          ) : (
            recentTransactions.map(tx => (
              <div key={tx.id} className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tx.type === 'receita' ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600' : 'bg-pink-100 dark:bg-pink-950/50 text-pink-600'}`}>
                    {tx.type === 'receita' ? <ArrowUpFromLine className="w-3.5 h-3.5" /> : <ArrowDownToLine className="w-3.5 h-3.5" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[150px]">{tx.description}</p>
                    <p className="text-[10px] text-slate-500">{formatDateBr(tx.date)}</p>
                  </div>
                </div>
                <span className={`text-xs font-bold ${tx.type === 'receita' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                  {tx.type === 'receita' ? '+' : '-'}{formatCurrency(tx.amount, data.settings.currency)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 6. VARIAÇÃO DE CRIPTO */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">Variações Cripto</h3>
          <button onClick={() => onNavigateTab('cripto')} className="text-xs font-bold text-indigo-600 hover:text-pink-600">
            Ir para Cripto <ArrowUpRight className="w-3.5 h-3.5 inline" />
          </button>
        </div>
        <div className="space-y-3">
          {sortedCryptos.length === 0 ? (
            <div className="text-center py-4 text-xs font-medium text-slate-400">Nenhum ativo cadastrado.</div>
          ) : (
            sortedCryptos.map(crypto => (
              <div key={crypto.id} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <CryptoIcon symbol={crypto.symbol} name={crypto.name} color={crypto.color} />
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{crypto.name}</p>
                    <p className="text-[10px] text-slate-500">Saldo: {crypto.amount} {crypto.symbol}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{formatCurrency(crypto.amount * getLivePriceBrl(crypto), data.settings.currency)}</p>
                  {(() => {
                    const liveChange = livePrices?.cryptos[crypto.symbol.toUpperCase()]?.change24h ?? crypto.change24h ?? 0;
                    return (
                      <p className={`text-[10px] font-bold ${liveChange >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        {liveChange >= 0 ? '+' : ''}{liveChange.toFixed(2)}%
                      </p>
                    );
                  })()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {selectedDay && (
        <DayDetailsModal
          date={selectedDay.date}
          events={selectedDay.events}
          currency={data.settings.currency}
          onClose={() => setSelectedDay(null)}
        />
      )}
    </div>
  );
};
