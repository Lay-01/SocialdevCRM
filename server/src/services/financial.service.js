/**
 * Centralized financial calculations — single source of truth for money math.
 */

export function toNumber(value) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(parsed, 0) : 0;
}

export function pendingAmount(totalValue, received) {
  return Math.max(toNumber(totalValue) - toNumber(received), 0);
}

export function expectedProfitAmount(totalValue, expenses) {
  return toNumber(totalValue) - toNumber(expenses);
}

export function realizedProfitAmount(received, expenses) {
  return toNumber(received) - toNumber(expenses);
}

export function derivePaymentStatus(agreedPrice, totalPaid, deadline = null) {
  const price = toNumber(agreedPrice);
  const paid = toNumber(totalPaid);
  
  if (paid === 0) {
    if (deadline && new Date(deadline) < new Date() && price > 0) {
      return "overdue";
    }
    return "unpaid";
  }
  
  if (paid >= price && price > 0) {
    return "fully_paid";
  }
  
  if (deadline && new Date(deadline) < new Date() && paid < price) {
    return "overdue";
  }
  
  return "partially_paid";
}

export function calculateProjectFinancials({ finalAgreedPrice = 0, payments = [], expenses = [], deadline = null }) {
  const price = toNumber(finalAgreedPrice);
  const totalPaid = payments.reduce((sum, p) => sum + toNumber(p.amount), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + toNumber(e.amount), 0);
  const pending = Math.max(price - totalPaid, 0);
  const expectedProfit = price - totalExpenses;
  const realizedProfit = totalPaid - totalExpenses;
  const paymentStatus = derivePaymentStatus(price, totalPaid, deadline);

  return {
    finalAgreedPrice: price,
    totalPaid,
    pendingAmount: pending,
    totalExpenses,
    expectedProfit,
    realizedProfit,
    paymentStatus,
  };
}

export function calculateClientFinancials(projects = []) {
  const approvedProjects = projects.filter(p => p.approvalStatus === 'approved');
  
  const summary = approvedProjects.reduce(
    (acc, proj) => {
      const fin = proj.financials || calculateProjectFinancials(proj);
      return {
        totalProjectValue: acc.totalProjectValue + fin.finalAgreedPrice,
        totalAmountPaid: acc.totalAmountPaid + fin.totalPaid,
        totalPending: acc.totalPending + fin.pendingAmount,
        totalExpenses: acc.totalExpenses + fin.totalExpenses,
        expectedProfit: acc.expectedProfit + fin.expectedProfit,
        realizedProfit: acc.realizedProfit + fin.realizedProfit,
      };
    },
    {
      totalProjectValue: 0,
      totalAmountPaid: 0,
      totalPending: 0,
      totalExpenses: 0,
      expectedProfit: 0,
      realizedProfit: 0,
    }
  );

  return summary;
}
