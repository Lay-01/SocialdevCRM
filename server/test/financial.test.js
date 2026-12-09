import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  pendingAmount,
  expectedProfitAmount,
  realizedProfitAmount,
  derivePaymentStatus,
  calculateProjectFinancials,
  calculateClientFinancials,
} from "../src/services/financial.service.js";

describe("Financial Calculations", () => {
  it("calculates project financials correctly for partial payment", () => {
    const fin = calculateProjectFinancials({
      finalAgreedPrice: 50000,
      payments: [{ amount: 20000 }],
      expenses: [{ amount: 5000 }],
    });

    assert.equal(fin.finalAgreedPrice, 50000);
    assert.equal(fin.totalPaid, 20000);
    assert.equal(fin.pendingAmount, 30000);
    assert.equal(fin.totalExpenses, 5000);
    assert.equal(fin.expectedProfit, 45000);
    assert.equal(fin.realizedProfit, 15000);
    assert.equal(fin.paymentStatus, "partially_paid");
  });

  it("calculates project financials correctly for full payment", () => {
    const fin = calculateProjectFinancials({
      finalAgreedPrice: 50000,
      payments: [{ amount: 20000 }, { amount: 30000 }],
      expenses: [{ amount: 5000 }],
    });

    assert.equal(fin.totalPaid, 50000);
    assert.equal(fin.pendingAmount, 0);
    assert.equal(fin.realizedProfit, 45000);
    assert.equal(fin.paymentStatus, "fully_paid");
  });

  it("derives payment status correctly", () => {
    assert.equal(derivePaymentStatus(50000, 0), "unpaid");
    assert.equal(derivePaymentStatus(50000, 20000), "partially_paid");
    assert.equal(derivePaymentStatus(50000, 50000), "fully_paid");
  });

  it("calculates aggregated client financials across multiple projects", () => {
    const clientFin = calculateClientFinancials([
      {
        approvalStatus: "approved",
        finalAgreedPrice: 50000,
        payments: [{ amount: 50000 }],
        expenses: [{ amount: 5000 }],
      },
      {
        approvalStatus: "approved",
        finalAgreedPrice: 20000,
        payments: [{ amount: 0 }],
        expenses: [{ amount: 2000 }],
      },
      {
        approvalStatus: "rejected", // Ignored in client active summary
        finalAgreedPrice: 30000,
        payments: [],
        expenses: [],
      },
    ]);

    assert.equal(clientFin.totalProjectValue, 70000);
    assert.equal(clientFin.totalAmountPaid, 50000);
    assert.equal(clientFin.totalPending, 20000);
    assert.equal(clientFin.totalExpenses, 7000);
    assert.equal(clientFin.expectedProfit, 63000);
    assert.equal(clientFin.realizedProfit, 43000);
  });
});
