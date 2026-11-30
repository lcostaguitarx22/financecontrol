import React, { useState, useMemo } from 'react';
import { useAppData } from '../hooks/useAppData';
import { formatCurrency, getMonthKeyFromDueDate, getDayFromDueDate } from '../utils/formatters';
import { Plus, Trash2, Edit3, TrendingUp, Save, Calendar, Wallet, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { FixedBill } from '../types';

export const FinanceBudget: React.FC = () => {
  const { data, setData } = useAppData();

  // Salário do mês atual
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const currentSalary = data.monthlySalaries?.[selectedMonth] ?? (data.salary || 0);
  const [isEditingSalary, setIsEditingSalary] = useState(false);
  const [tempSalary, setTempSalary] = useState(currentSalary.toString());
  
  const currentSalaryDate = data.monthlySalaryDates?.[selectedMonth] || '';
  const [tempSalaryDate, setTempSalaryDate] = useState(currentSalaryDate);

  const currentExtra = data.monthlyExtras?.[selectedMonth] ?? 0;
  const [isEditingExtra, setIsEditingExtra] = useState(false);
  const [tempExtra, setTempExtra] = useState(currentExtra.toString());

  const categories = data.settings.categories || [
    'Água', 'Assinaturas', 'Dízimo', 'Energia', 'Internet',
    'IPTU', 'IPVA', 'Streaming', 'Telefonia', 'Parcela de Carro',
    'Parcela Terreno', 'Outros'
  ];
  const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [showNewBillForm, setShowNewBillForm] = useState(false);
  const [editingBillId, setEditingBillId] = useState<string | null>(null);

  const [newBill, setNewBill] = useState<Partial<FixedBill>>({
    name: '',
    amount: 0,
    category: 'Moradia',
    dueDate: '',
    paymentSource: '',
    recurrence: 'mensal'
  });

  // Atualizar tempSalary quando mudar de mês
  const getStatusBadge = (status: string) => {
    if (status === 'pago') {
      return (
        <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-950/80 dark:text-emerald-300 px-1.5 py-0.5 rounded-md">
          PAGO
        </span>
      );
    }
    if (status === 'atrasado') {
      return (
        <span className="text-[9px] font-bold text-rose-700 bg-rose-100 dark:bg-rose-950/80 dark:text-rose-300 px-1.5 py-0.5 rounded-md">
          ATRASADO
        </span>
      );
    }
    return (
      <span className="text-[9px] font-bold text-rose-700 bg-rose-100 dark:bg-rose-950/80 dark:text-rose-300 px-1.5 py-0.5 rounded-md">
        PENDENTE
      </span>
    );
  };

  const handleMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value; // YYYY-MM
    setSelectedMonth(val);
    const sal = data.monthlySalaries?.[val] ?? (data.salary || 0);
    const extr = data.monthlyExtras?.[val] ?? 0;
    const salDate = data.monthlySalaryDates?.[val] || '';
    setTempSalary(sal.toString());
    setTempSalaryDate(salDate);
    setTempExtra(extr.toString());
    setIsEditingSalary(false);
    setIsEditingExtra(false);
  };

  const handleSaveSalary = () => {
    const val = parseFloat(tempSalary);
    if (!isNaN(val)) {
      setData((prev) => ({
        ...prev,
        monthlySalaries: {
          ...(prev.monthlySalaries || {}),
          [selectedMonth]: val
        },
        monthlySalaryDates: {
          ...(prev.monthlySalaryDates || {}),
          [selectedMonth]: tempSalaryDate
        }
      }));
    }
    setIsEditingSalary(false);
  };

  const handleSaveExtra = () => {
    const val = parseFloat(tempExtra);
    if (!isNaN(val)) {
      setData((prev) => ({
        ...prev,
        monthlyExtras: {
          ...(prev.monthlyExtras || {}),
          [selectedMonth]: val
        }
      }));
    }
    setIsEditingExtra(false);
  };

  const handleEditBill = (bill: FixedBill) => {
    setEditingBillId(bill.id);
    setNewBill({
      name: bill.name,
      amount: bill.amount,
      category: bill.category,
      dueDate: bill.dueDate || '',
      paymentSource: bill.paymentSource || '',
      recurrence: bill.recurrence || 'mensal'
    });
    setShowNewBillForm(true);
    window.scrollTo({ top: document.getElementById('fixed-bills-section')?.offsetTop, behavior: 'smooth' });
  };

  const handleSaveBill = () => {
    if (newBill.name && newBill.amount && newBill.amount > 0) {
      const bill: FixedBill = {
        id: editingBillId || `fb-${Date.now()}`,
        name: newBill.name,
        amount: Number(newBill.amount),
        category: newBill.category || 'Outros',
        dueDate: newBill.dueDate || '',
        paymentSource: newBill.paymentSource,
        recurrence: newBill.recurrence || 'mensal'
      };

      setData((prev) => {
        const fixedBillsList = prev.fixedBills || [];
        if (editingBillId) {
          const newFixedBills = fixedBillsList.map(b => b.id === editingBillId ? bill : b);
          let updatedTransactions = [...(prev.transactions || [])];
          
          const updatedBills = (prev.bills || []).map(realBill => {
            if (realBill.fixedBillId === editingBillId) {
               const isTargetMonth = selectedMonth ? realBill.dueDate.startsWith(selectedMonth) : true;
               if (realBill.status === 'pendente' || isTargetMonth) {
                  let newDueDate = realBill.dueDate;
                  const day = getDayFromDueDate(bill.dueDate);
                  const yyyymm = getMonthKeyFromDueDate(realBill.dueDate);
                  if (day && yyyymm) {
                    newDueDate = `${yyyymm}-${day}`;
                  }

                  if (realBill.status === 'pago' && realBill.transactionId) {
                    updatedTransactions = updatedTransactions.map(tx => {
                      if (tx.id === realBill.transactionId) {
                        return {
                          ...tx,
                          amount: bill.amount,
                          description: `Pgto Manual: ${bill.name}`
                        };
                      }
                      return tx;
                    });
                  }

                  return {
                     ...realBill,
                     title: bill.name,
                     amount: bill.amount,
                     category: bill.category,
                     dueDate: newDueDate,
                     paymentMethod: bill.paymentSource === 'Cartão de Crédito' ? 'cartao' : (bill.paymentSource === 'Pix' ? 'pix' : 'saldo'),
                     iconName: bill.paymentSource === 'Cartão de Crédito' ? 'CreditCard' : 'FileText',
                  };
               }
            }
            return realBill;
          });

          return { ...prev, fixedBills: newFixedBills, bills: updatedBills, transactions: updatedTransactions };
        } else {
          return { ...prev, fixedBills: [...fixedBillsList, bill] };
        }
      });

      setNewBill({ name: '', amount: 0, category: 'Moradia', dueDate: '', paymentSource: '', recurrence: 'mensal' });
      setShowNewBillForm(false);
      setEditingBillId(null);
      setIsAddingNewCategory(false);
      setNewCategoryName('');
    }
  };

  const isSalaryReceived = useMemo(() => {
    return data.transactions.some(t => t.source === 'salario' && t.date.startsWith(selectedMonth));
  }, [data.transactions, selectedMonth]);

  const handleReceiveSalary = () => {
    if (currentSalary <= 0) return;
    
    let dateStr = currentSalaryDate;
    if (!dateStr) {
      const today = new Date();
      const currentYyyyMm = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
      dateStr = today.toISOString().split('T')[0];
      if (selectedMonth !== currentYyyyMm) {
        // Se estiver recebendo num mês passado/futuro, coloca no dia 1 daquele mês para constar lá
        dateStr = `${selectedMonth}-01`;
      }
    }

    const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const monthIndex = parseInt(selectedMonth.split('-')[1], 10) - 1;
    const monthName = monthNames[monthIndex];

    const newTx = {
      id: `tx-${Date.now()}`,
      description: `SALÁRIO MENSAL ${monthName.toUpperCase()}`,
      amount: currentSalary,
      type: 'receita' as const,
      category: 'Salário',
      date: dateStr,
      source: 'salario'
    };

    setData(prev => ({
      ...prev,
      transactions: [newTx, ...(prev.transactions || [])]
    }));
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) return;
    const currentCats = [...categories];
    if (!currentCats.includes(newCategoryName)) {
      currentCats.push(newCategoryName);
      setData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          categories: currentCats
        }
      }));
    }
    setNewBill({ ...newBill, category: newCategoryName });
    setIsAddingNewCategory(false);
    setNewCategoryName('');
  };

  const handleDeleteBill = (id: string) => {
    setData((prev) => ({
      ...prev,
      fixedBills: (prev.fixedBills || []).filter((b) => b.id !== id),
      bills: (prev.bills || []).filter((b) => !(b.fixedBillId === id && b.status === 'pendente'))
    }));
  };

  const handleCancelForm = () => {
    setShowNewBillForm(false);
    setEditingBillId(null);
    setNewBill({ name: '', amount: 0, category: 'Moradia', dueDate: '', paymentSource: '', recurrence: 'mensal' });
  };

  // Mês atual real do calendário
  const today = useMemo(() => new Date(), []);
  const realCurrentYyyyMm = useMemo(() => {
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  }, [today]);

  const isCurrentMonth = selectedMonth === realCurrentYyyyMm;
  const isFutureMonth = selectedMonth > realCurrentYyyyMm;

  const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const [selYearStr, selMonthStr] = selectedMonth.split('-');
  const selMonthIndex = parseInt(selMonthStr, 10) - 1;
  const selectedMonthFriendly = `${monthNames[selMonthIndex] || ''} de ${selYearStr}`;

  const knownSalaries = useMemo(() => {
    return Object.entries(data.monthlySalaries || {})
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(e => e[1]);
  }, [data.monthlySalaries]);
  const lastKnownSalary = knownSalaries.length > 0 ? knownSalaries[knownSalaries.length - 1] : (data.salary || 0);

  // Calcula projeção para os próximos 6 meses
  const generateProjection = (paidWithBalanceInCurrentMonth: number) => {
    const monthsNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const currentD = new Date();

    // We need to filter fixed bills for each target month in projection
    const allFixedBills = data.fixedBills || [];

    const projection = [];
    for (let i = 0; i < 6; i++) {
      const targetDate = new Date(currentD.getFullYear(), currentD.getMonth() + i, 1);
      const targetYyyyMm = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, '0')}`;

      // Salário do mês alvo, se não existir pega o último conhecido
      const monthSalary = data.monthlySalaries?.[targetYyyyMm] ?? lastKnownSalary;
      const monthExtra = data.monthlyExtras?.[targetYyyyMm] ?? 0;

      // Calculate total bills for this specific month
      const monthTotalBills = allFixedBills.reduce((acc, bill) => {
        const bRecurrence = bill.recurrence || 'mensal';
        const bMonthKey = getMonthKeyFromDueDate(bill.dueDate);
        if (!bMonthKey) return acc + bill.amount;

        if (bRecurrence === 'unico') {
          return bMonthKey === targetYyyyMm ? acc + bill.amount : acc;
        } else {
          // mensal: só projeta se o mês de criação for <= mês alvo
          return bMonthKey <= targetYyyyMm ? acc + bill.amount : acc;
        }
      }, 0);

      // Se for o mês atual real e houver contas pagas com saldo em conta, deduz apenas o que resta pagar do salário
      let effectiveMonthBills = monthTotalBills;
      if (targetYyyyMm === realCurrentYyyyMm && paidWithBalanceInCurrentMonth > 0) {
        effectiveMonthBills = Math.max(0, monthTotalBills - paidWithBalanceInCurrentMonth);
      }

      const totalReceitas = monthSalary + monthExtra;
      const monthlyBalance = totalReceitas - effectiveMonthBills;

      projection.push({
        name: monthsNames[targetDate.getMonth()],
        Receitas: totalReceitas,
        Despesas: effectiveMonthBills,
        Saldo: monthlyBalance
      });
    }
    return projection;
  };

  const filteredFixedBills = useMemo(() => {
    return (data.fixedBills || []).filter(bill => {
      const bRecurrence = bill.recurrence || 'mensal';
      const bMonthKey = getMonthKeyFromDueDate(bill.dueDate);
      if (!bMonthKey) return true;
      if (bRecurrence === 'unico') {
        return bMonthKey === selectedMonth;
      }
      return bMonthKey <= selectedMonth;
    });
  }, [data.fixedBills, selectedMonth]);

  const { totalFixedBills, paidFixedBills, pendingFixedBills } = useMemo(() => {
    let total = 0;
    let paid = 0;
    let pending = 0;

    filteredFixedBills.forEach(bill => {
      total += bill.amount;
      const cleanBillName = bill.name.trim().toLowerCase();

      // Verifica se a conta foi paga:
      // 1. Procurando em data.bills por fixedBillId ou nome idêntico no mês selecionado
      const generatedBill = (data.bills || []).find(b => 
        (b.fixedBillId === bill.id || (b.title && b.title.trim().toLowerCase() === cleanBillName)) &&
        b.dueDate && b.dueDate.startsWith(selectedMonth)
      );

      // 2. Ou verificando se há transação de pagamento correspondente no mês
      const hasPaymentTx = (data.transactions || []).some(t => 
        t.type === 'despesa' && 
        t.date && t.date.startsWith(selectedMonth) &&
        (
          (generatedBill && generatedBill.transactionId === t.id) ||
          t.description.toLowerCase().includes(cleanBillName)
        )
      );

      const isPaid = (generatedBill && generatedBill.status === 'pago') || hasPaymentTx;

      if (isPaid) {
        paid += bill.amount;
      } else {
        pending += bill.amount;
      }
    });

    return {
      totalFixedBills: total,
      paidFixedBills: paid,
      pendingFixedBills: pending
    };
  }, [filteredFixedBills, data.bills, data.transactions, selectedMonth]);

  // Saldo real em conta corrente (atualizado com todas as transações e rendimentos)
  const totalRendimentos = useMemo(() => {
    return (data.rendimentos || []).reduce((acc, r) => acc + r.amount, 0);
  }, [data.rendimentos]);

  const saldoCorrente = useMemo(() => {
    return (data.transactions || []).reduce((acc, t) => {
      return t.type === 'receita' ? acc + t.amount : acc - t.amount;
    }, 0) + totalRendimentos;
  }, [data.transactions, totalRendimentos]);

  const totalReceitasAtuais = currentSalary + currentExtra;

  const salarioRecebidoNoMes = useMemo(() => {
    return (data.transactions || [])
      .filter(t => t.type === 'receita' && (t.source === 'salario' || t.category === 'Salário') && t.date.startsWith(selectedMonth))
      .reduce((acc, t) => acc + t.amount, 0);
  }, [data.transactions, selectedMonth]);

  // Se o salário já foi recebido no mês (isSalaryReceived), o valor já está somado ao saldoCorrente!
  // Se ainda não foi recebido, o que falta entrar na conta é totalReceitasAtuais - salarioRecebidoNoMes
  const faltaReceberSalario = isSalaryReceived 
    ? 0 
    : Math.max(0, totalReceitasAtuais - salarioRecebidoNoMes);

  // Saldo da conta com o salário previsto (para o mês selecionado direto):
  const saldoContaComSalario = saldoCorrente + faltaReceberSalario;
  const saldoAposContasFixas = saldoContaComSalario - pendingFixedBills;
  const saldoPrevisto = totalReceitasAtuais - pendingFixedBills;

  // --- CÁLCULO DE PROJEÇÃO MULTI-MESES ACUMULADA A PARTIR DO MÊS ATUAL REAL ---
  const isSalaryReceivedCurrent = useMemo(() => {
    return (data.transactions || []).some(
      t => t.type === 'receita' && (t.source === 'salario' || t.category === 'Salário') && t.date.startsWith(realCurrentYyyyMm)
    );
  }, [data.transactions, realCurrentYyyyMm]);

  const salarioRecebidoCurrent = useMemo(() => {
    return (data.transactions || [])
      .filter(t => t.type === 'receita' && (t.source === 'salario' || t.category === 'Salário') && t.date.startsWith(realCurrentYyyyMm))
      .reduce((acc, t) => acc + t.amount, 0);
  }, [data.transactions, realCurrentYyyyMm]);

  const totalReceitasCurrent = (data.monthlySalaries?.[realCurrentYyyyMm] ?? lastKnownSalary) + (data.monthlyExtras?.[realCurrentYyyyMm] ?? 0);
  const faltaReceberCurrent = isSalaryReceivedCurrent ? 0 : Math.max(0, totalReceitasCurrent - salarioRecebidoCurrent);

  const pendingBillsCurrent = useMemo(() => {
    let pending = 0;
    (data.fixedBills || []).forEach(bill => {
      const bRecurrence = bill.recurrence || 'mensal';
      const bMonthKey = getMonthKeyFromDueDate(bill.dueDate);
      const shouldInclude = bRecurrence === 'unico' ? bMonthKey === realCurrentYyyyMm : (!bMonthKey || bMonthKey <= realCurrentYyyyMm);
      if (!shouldInclude) return;

      const cleanBillName = bill.name.trim().toLowerCase();
      const generatedBill = (data.bills || []).find(b => 
        (b.fixedBillId === bill.id || (b.title && b.title.trim().toLowerCase() === cleanBillName)) &&
        b.dueDate && b.dueDate.startsWith(realCurrentYyyyMm)
      );
      const hasPaymentTx = (data.transactions || []).some(t => 
        t.type === 'despesa' && 
        t.date && t.date.startsWith(realCurrentYyyyMm) &&
        (
          (generatedBill && generatedBill.transactionId === t.id) ||
          t.description.toLowerCase().includes(cleanBillName)
        )
      );
      const isPaid = (generatedBill && generatedBill.status === 'pago') || hasPaymentTx;
      if (!isPaid) {
        pending += bill.amount;
      }
    });

    const normalUnpaid = (data.bills || [])
      .filter(b => !b.fixedBillId && b.dueDate && b.dueDate.startsWith(realCurrentYyyyMm) && b.status !== 'pago')
      .reduce((acc, b) => acc + b.amount, 0);

    return pending + normalUnpaid;
  }, [data.fixedBills, data.bills, data.transactions, realCurrentYyyyMm]);

  const paidBillsCurrent = useMemo(() => {
    let paid = 0;
    (data.fixedBills || []).forEach(bill => {
      const bRecurrence = bill.recurrence || 'mensal';
      const bMonthKey = getMonthKeyFromDueDate(bill.dueDate);
      const shouldInclude = bRecurrence === 'unico' ? bMonthKey === realCurrentYyyyMm : (!bMonthKey || bMonthKey <= realCurrentYyyyMm);
      if (!shouldInclude) return;

      const cleanBillName = bill.name.trim().toLowerCase();
      const generatedBill = (data.bills || []).find(b => 
        (b.fixedBillId === bill.id || (b.title && b.title.trim().toLowerCase() === cleanBillName)) &&
        b.dueDate && b.dueDate.startsWith(realCurrentYyyyMm)
      );
      const hasPaymentTx = (data.transactions || []).some(t => 
        t.type === 'despesa' && 
        t.date && t.date.startsWith(realCurrentYyyyMm) &&
        (
          (generatedBill && generatedBill.transactionId === t.id) ||
          t.description.toLowerCase().includes(cleanBillName)
        )
      );
      const isPaid = (generatedBill && generatedBill.status === 'pago') || hasPaymentTx;
      if (isPaid) {
        paid += bill.amount;
      }
    });
    return paid;
  }, [data.fixedBills, data.bills, data.transactions, realCurrentYyyyMm]);

  // Saldo final projetado ao término do mês atual real:
  const endingBalanceCurrent = (saldoCorrente + faltaReceberCurrent) - pendingBillsCurrent;

  // Projeção mês a mês para meses futuros
  const futureProjection = useMemo(() => {
    if (!isFutureMonth) return null;

    let runningBalance = endingBalanceCurrent;
    let cursor = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const [targetYear, targetMonth] = selectedMonth.split('-').map(Number);
    const targetDate = new Date(targetYear, targetMonth - 1, 1);

    let projectedStartBalance = runningBalance;
    let projectedWithSalary = runningBalance;
    let projectedAfterBills = runningBalance;
    let targetMonthBills = 0;
    let targetMonthIncome = 0;

    while (cursor <= targetDate) {
      const yyyyMm = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
      const mSalary = data.monthlySalaries?.[yyyyMm] ?? lastKnownSalary;
      const mExtra = data.monthlyExtras?.[yyyyMm] ?? 0;
      const mIncome = mSalary + mExtra;

      const mFixedBills = (data.fixedBills || []).reduce((acc, bill) => {
        const bRecurrence = bill.recurrence || 'mensal';
        const bMonthKey = getMonthKeyFromDueDate(bill.dueDate);
        if (!bMonthKey) return acc + bill.amount;
        if (bRecurrence === 'unico') {
          return bMonthKey === yyyyMm ? acc + bill.amount : acc;
        }
        return bMonthKey <= yyyyMm ? acc + bill.amount : acc;
      }, 0);

      const mNormalBills = (data.bills || [])
        .filter(b => !b.fixedBillId && b.dueDate && b.dueDate.startsWith(yyyyMm) && b.status !== 'pago')
        .reduce((acc, b) => acc + b.amount, 0);

      const mTotalBills = mFixedBills + mNormalBills;

      projectedStartBalance = runningBalance;
      projectedWithSalary = runningBalance + mIncome;
      projectedAfterBills = projectedWithSalary - mTotalBills;
      targetMonthBills = mTotalBills;
      targetMonthIncome = mIncome;

      runningBalance = projectedAfterBills;
      cursor.setMonth(cursor.getMonth() + 1);
    }

    return {
      projectedStartBalance,
      projectedWithSalary,
      projectedAfterBills,
      targetMonthBills,
      targetMonthIncome
    };
  }, [isFutureMonth, endingBalanceCurrent, today, selectedMonth, data.monthlySalaries, data.monthlyExtras, lastKnownSalary, data.fixedBills, data.bills]);

  // Valores unificados para os Cards
  const cardStartBalance = isCurrentMonth
    ? saldoCorrente
    : (isFutureMonth && futureProjection ? futureProjection.projectedStartBalance : saldoCorrente);

  const cardWithSalary = isCurrentMonth
    ? saldoContaComSalario
    : (isFutureMonth && futureProjection ? futureProjection.projectedWithSalary : saldoContaComSalario);

  const cardAfterBills = isCurrentMonth
    ? saldoAposContasFixas
    : (isFutureMonth && futureProjection ? futureProjection.projectedAfterBills : saldoAposContasFixas);

  const cardMonthBills = isCurrentMonth
    ? pendingFixedBills
    : (isFutureMonth && futureProjection ? futureProjection.targetMonthBills : totalFixedBills);

  const cardMonthBalance = isCurrentMonth
    ? saldoPrevisto
    : (totalReceitasAtuais - cardMonthBills);

  const projectionData = useMemo(
    () => generateProjection(paidBillsCurrent),
    [data.monthlySalaries, data.monthlyExtras, data.fixedBills, data.salary, paidBillsCurrent, realCurrentYyyyMm, lastKnownSalary]
  );

  return (
    <div className="space-y-6 pb-24 animate-in fade-in duration-300">
      {/* Resumo Rápido */}
      <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-5 shadow-lg shadow-indigo-200/50 dark:shadow-none text-white flex flex-col gap-4 relative overflow-hidden">
        {/* Decorativo */}
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-white opacity-5 rounded-full blur-2xl"></div>

        <div className="relative z-10 flex flex-col gap-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-indigo-100 text-xs font-bold uppercase tracking-wider">
              Salário Previsto
            </p>
            <input
              type="month"
              value={selectedMonth}
              onChange={handleMonthChange}
              className="bg-white/10 text-xs text-white border border-white/20 rounded-lg px-2 py-1 outline-none"
            />
          </div>

          {isEditingSalary ? (
            <div className="flex items-center gap-2 mt-1">
              <input
                type="number"
                value={tempSalary}
                onChange={(e) => setTempSalary(e.target.value)}
                className="bg-white/20 border border-white/30 rounded-xl px-3 py-1.5 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-white/50 w-28 font-bold text-xs"
                placeholder="Valor"
                autoFocus
              />
              <input
                type="date"
                value={tempSalaryDate}
                onChange={(e) => setTempSalaryDate(e.target.value)}
                className="bg-white/20 border border-white/30 rounded-xl px-2 py-1.5 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-white/50 text-xs font-bold [&::-webkit-calendar-picker-indicator]:invert"
                title="Data Prevista"
              />
              <button
                onClick={handleSaveSalary}
                className="p-1.5 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
              >
                <Save className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {formatCurrency(currentSalary, data.settings.currency)}
              </p>
              {currentSalaryDate && (
                <span className="text-[10px] bg-white/10 border border-white/20 text-indigo-100 px-2 py-0.5 rounded-lg flex items-center gap-1 font-semibold">
                  Previsto: {currentSalaryDate.split('-').reverse().join('/')}
                </span>
              )}
              <button
                onClick={() => {
                  setTempSalary(currentSalary.toString());
                  setTempSalaryDate(currentSalaryDate);
                  setIsEditingSalary(true);
                }}
                className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                title="Editar previsão de salário e data"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              
              {isSalaryReceived ? (
                <span className="px-2 py-1 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold rounded-md border border-emerald-500/30">
                  RECEBIDO
                </span>
              ) : (
                <button
                  onClick={handleReceiveSalary}
                  className="px-2.5 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold rounded-md transition-colors shadow-sm"
                >
                  Receber
                </button>
              )}
            </div>
          )}

          <div className="mt-2">
            <p className="text-indigo-100 text-[10px] font-bold uppercase tracking-wider mb-1">
              Serviços Extras (Mês)
            </p>
            {isEditingExtra ? (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={tempExtra}
                  onChange={(e) => setTempExtra(e.target.value)}
                  className="bg-white/20 border border-white/30 rounded-xl px-3 py-1.5 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-white/50 w-28 font-bold"
                  placeholder="Valor Extra"
                  autoFocus
                />
                <button
                  onClick={handleSaveExtra}
                  className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
                >
                  <Save className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <p className="text-lg font-bold">
                  {formatCurrency(currentExtra, data.settings.currency)}
                </p>
                <button
                  onClick={() => {
                    setTempExtra(currentExtra.toString());
                    setIsEditingExtra(true);
                  }}
                  className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-white/20 relative z-10 space-y-3">
          {/* Métricas de Saldo em Conta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-black/20 p-3.5 rounded-2xl border border-white/10">
            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <Wallet className="w-3.5 h-3.5 text-indigo-200 shrink-0" />
                <p className="text-indigo-100 text-[10px] font-bold uppercase tracking-wider">
                  {isCurrentMonth ? 'Saldo da Conta Atual' : 'Saldo Inicial do Mês'}
                </p>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                {formatCurrency(cardStartBalance, data.settings.currency)}
              </p>
              <p className="text-[10px] text-indigo-200/80 mt-0.5">
                {isCurrentMonth ? 'Saldo real disponível agora' : `Projeção acumulada até ${selectedMonthFriendly}`}
              </p>
            </div>

            <div>
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <p className="text-indigo-100 text-[10px] font-bold uppercase tracking-wider">
                  Saldo c/ Salário Previsto
                </p>
              </div>
              <p className="text-lg sm:text-xl font-extrabold text-emerald-300 tracking-tight">
                {formatCurrency(cardWithSalary, data.settings.currency)}
              </p>
              <p className="text-[10px] text-indigo-200/80 mt-0.5">
                {isCurrentMonth
                  ? (isSalaryReceived
                    ? 'Salário do mês já creditado na conta'
                    : `Saldo atual + ${formatCurrency(faltaReceberSalario, data.settings.currency)} a receber`)
                  : `Saldo projetado + ${formatCurrency(totalReceitasAtuais, data.settings.currency)} a receber`}
              </p>
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-1.5 mb-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-purple-200 shrink-0" />
                <p className="text-indigo-100 text-[10px] font-bold uppercase tracking-wider">
                  Saldo c/ Contas Descontadas
                </p>
              </div>
              <p className={`text-lg sm:text-xl font-extrabold tracking-tight ${cardAfterBills >= 0 ? 'text-white' : 'text-rose-300'}`}>
                {formatCurrency(cardAfterBills, data.settings.currency)}
              </p>
              <p className="text-[10px] text-indigo-200/80 mt-0.5">
                {isCurrentMonth
                  ? (pendingFixedBills > 0
                    ? `Após deduzir ${formatCurrency(pendingFixedBills, data.settings.currency)} pendentes`
                    : 'Todas as contas fixas já pagas')
                  : `Após deduzir ${formatCurrency(cardMonthBills, data.settings.currency)} em contas`}
              </p>
            </div>
          </div>

          {/* Métricas de Orçamento / Salário do Mês */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <p className="text-indigo-100 text-[10px] font-semibold mb-0.5 uppercase tracking-wider">
                Receitas Totais
              </p>
              <p className="text-sm font-bold truncate">
                {formatCurrency(totalReceitasAtuais, data.settings.currency)}
              </p>
            </div>
            <div>
              <p className="text-indigo-100 text-[10px] font-semibold mb-0.5 uppercase tracking-wider">
                {isCurrentMonth ? (paidFixedBills > 0 ? 'Contas Pendentes' : 'Total Contas Fixas') : 'Total Contas Fixas'}
              </p>
              <p className="text-sm font-bold truncate">
                {formatCurrency(cardMonthBills, data.settings.currency)}
              </p>
              {isCurrentMonth && paidFixedBills > 0 && (
                <p
                  className="text-[9px] text-emerald-300 font-medium truncate"
                  title={`${formatCurrency(paidFixedBills, data.settings.currency)} já pagas com o saldo em conta anterior. Total cadastrado: ${formatCurrency(totalFixedBills, data.settings.currency)}`}
                >
                  {formatCurrency(paidFixedBills, data.settings.currency)} pagas c/ saldo
                </p>
              )}
            </div>
            <div className="col-span-2 sm:col-span-1 sm:text-right">
              <p className="text-indigo-100 text-[10px] font-semibold mb-0.5 uppercase tracking-wider">
                Saldo no Mês
              </p>
              <p className={`text-sm font-bold truncate ${cardMonthBalance >= 0 ? 'text-white' : 'text-rose-300'}`}>
                {formatCurrency(cardMonthBalance, data.settings.currency)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Gráfico de Projeção */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">Projeção (6 Meses)</h3>
        </div>
        <div className="h-56 -ml-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={projectionData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorSaldo" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} width={45} />
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                labelStyle={{ fontWeight: 'bold', color: '#1e293b' }}
                formatter={(value: number) => formatCurrency(value, data.settings.currency)}
              />
              <Area type="monotone" dataKey="Saldo" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorSaldo)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="text-center text-[11px] text-slate-500 mt-2 font-medium">Leva em conta salários futuros e total das contas fixas.</p>
      </div>

      {/* Lista de Contas Fixas */}
      <div id="fixed-bills-section" className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-indigo-100/80 dark:border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm">Contas Fixas</h3>
          {!showNewBillForm && (
            <button
              onClick={() => setShowNewBillForm(true)}
              className="p-1.5 bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 rounded-lg hover:bg-indigo-100 transition-colors"
            >
              <Plus className="w-6 h-6" />
            </button>
          )}
        </div>

        {showNewBillForm && (
          <div className="mb-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl space-y-3 border border-slate-200 dark:border-slate-700">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              {editingBillId ? 'Editar Conta' : 'Nova Conta'}
            </h4>

            <input
              type="text"
              placeholder="Nome da Conta"
              value={newBill.name}
              onChange={(e) => setNewBill({ ...newBill, name: e.target.value })}
              className="w-full text-sm p-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block">Valor</label>
                <input
                  type="number"
                  placeholder="Valor"
                  value={newBill.amount || ''}
                  onChange={(e) => setNewBill({ ...newBill, amount: Number(e.target.value) })}
                  className="w-full text-sm p-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block">Categoria</label>
                <select
                  value={isAddingNewCategory ? '__NEW__' : newBill.category}
                  onChange={(e) => {
                    if (e.target.value === '__NEW__') {
                      setIsAddingNewCategory(true);
                      setNewBill({ ...newBill, category: '' });
                    } else {
                      setIsAddingNewCategory(false);
                      setNewBill({ ...newBill, category: e.target.value });
                    }
                  }}
                  className="w-full text-sm p-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="__NEW__">➕ Nova Categoria...</option>
                </select>

                {isAddingNewCategory && (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      placeholder="Nome da categoria"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      className="flex-1 text-sm p-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors"
                    >
                      Adicionar
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block">Dia do Vencimento</label>
                <input
                  type="date"
                  value={newBill.dueDate || ''}
                  onChange={(e) => setNewBill({ ...newBill, dueDate: e.target.value })}
                  className="w-full text-sm p-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block">Débito / Cartão</label>
                <select
                  value={newBill.paymentSource}
                  onChange={(e) => setNewBill({ ...newBill, paymentSource: e.target.value })}
                  className="w-full text-sm p-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="">Não especificado</option>
                  <option value="Saldo em conta">Saldo em conta</option>
                  <option value="Pix">Pix</option>
                  {(data.creditCards || []).map(c => (
                    <option key={c.id} value={`cc:${c.id}`}>Cartão: {c.name}</option>
                  ))}
                  <option value="Cartão de Crédito">Cartão (Antigo / Genérico)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1">
              <div>
                <label className="text-[10px] font-bold text-slate-500 ml-1 mb-1 block">Recorrência</label>
                <select
                  value={newBill.recurrence || 'mensal'}
                  onChange={(e) => setNewBill({ ...newBill, recurrence: e.target.value as 'mensal' | 'unico' })}
                  className="w-full text-sm p-2.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="mensal">Fixo (Todos os meses)</option>
                  <option value="unico">Único (Apenas neste mês)</option>
                </select>
                <p className="text-[10px] text-slate-400 mt-1 ml-1">
                  Se "Único", a conta só aparecerá no mês da data de vencimento. Se "Fixo", aparecerá do mês de vencimento em diante.
                </p>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleCancelForm}
                className="flex-1 py-2.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveBill}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors"
              >
                Salvar Conta
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {filteredFixedBills.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-4 font-medium">
              Nenhuma conta fixa cadastrada para este mês.
            </p>
          ) : (
            filteredFixedBills.map((bill) => {
              // Extrair o dia e mês se dueDate estiver preenchido (ex: "2026-08-05" -> "05/08")
              let formattedDate = bill.dueDate ? bill.dueDate : '';
              if (bill.dueDate) {
                if (bill.dueDate.includes('-')) {
                  const parts = bill.dueDate.split('-');
                  if (parts.length === 3) {
                    formattedDate = `${parts[2]}/${parts[1]}`;
                  }
                } else if (bill.dueDate.includes('/')) {
                  const parts = bill.dueDate.split('/');
                  if (parts.length >= 2) {
                    formattedDate = `${parts[0]}/${parts[1]}`;
                  }
                }
              }

              const cleanBillName = bill.name.trim().toLowerCase();
              const generatedBill = (data.bills || []).find(b => 
                (b.fixedBillId === bill.id || (b.title && b.title.trim().toLowerCase() === cleanBillName)) && 
                b.dueDate && b.dueDate.startsWith(selectedMonth)
              );
              const hasPaymentTx = (data.transactions || []).some(t => 
                t.type === 'despesa' && 
                t.date && t.date.startsWith(selectedMonth) &&
                (
                  (generatedBill && generatedBill.transactionId === t.id) ||
                  t.description.toLowerCase().includes(cleanBillName)
                )
              );
              const isPaid = (generatedBill?.status === 'pago') || hasPaymentTx;

              return (
                <div
                  key={bill.id}
                  className="flex flex-col p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 hover:border-indigo-200 transition-colors"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">{bill.name}</p>
                        {isPaid ? (
                          <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-950/80 dark:text-emerald-300 px-1.5 py-0.5 rounded-md">
                            PAGO
                          </span>
                        ) : (
                          generatedBill && getStatusBadge(generatedBill.status)
                        )}
                        {isPaid && (
                          <span
                            className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300 px-1.5 py-0.5 rounded-md border border-emerald-300/40"
                            title="Conta já paga com saldo em conta. Não é descontada do salário previsto."
                          >
                            Saldo em conta
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium mt-0.5">{bill.category}</p>
                    </div>
                    <span className="text-sm font-extrabold text-pink-600 dark:text-pink-400 whitespace-nowrap">
                      - {formatCurrency(bill.amount, data.settings.currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-2 mt-1">
                    <div className="flex items-center gap-3">
                      {formattedDate && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                          <Calendar className="w-3 h-3" /> {formattedDate}
                        </div>
                      )}
                      {bill.paymentSource && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-500 font-semibold">
                          <Wallet className="w-3 h-3" /> {bill.paymentSource}
                        </div>
                      )}
                    </div>

                    {/* Botões sempre visíveis mas discretos, sem depender de hover de grupo */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleEditBill(bill)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-all"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteBill(bill.id)}
                        className="p-1.5 text-slate-400 hover:text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-900/30 rounded-lg transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
