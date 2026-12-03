import { Injectable } from '@angular/core';
import { Payment } from '../models/bill.model';

@Injectable({ providedIn: 'root' })
export class ReceiptExportService {
  exportPaymentsCsv(payments: Payment[]): void {
    const headers = ['Transaction Ref', 'Biller Name', 'Amount Paid (INR)', 'Paid At', 'Payment Method', 'Status'];
    const rows = payments.map(p => [
      p.transactionRef,
      `"${(p.bill?.billerName || p.billerName || 'Bill Payment').replace(/"/g, '""')}"`,
      Number(p.amount).toFixed(2),
      `"${p.paidAt || ''}"`,
      p.paymentMethod,
      p.status
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `PayPilot_Statement_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  printTransactionReceipt(payment: Payment): void {
    const biller = payment.bill?.billerName || payment.billerName || 'Bill Payment';
    const win = window.open('', '_blank', 'width=720,height=840');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <title>PayPilot Receipt - ${payment.transactionRef}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; color: #0f172a; }
          .card { max-width: 600px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 16px; padding: 32px; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
          .brand { font-size: 24px; font-weight: 800; color: #4f46e5; }
          .badge { background: #dcfce7; color: #166534; padding: 6px 14px; border-radius: 999px; font-weight: 700; font-size: 13px; }
          .amount { font-size: 34px; font-weight: 900; margin: 24px 0 8px; }
          table { width: 100%; border-collapse: collapse; margin-top: 24px; }
          td { padding: 12px 0; border-bottom: 1px solid #f1f5f9; font-size: 14px; }
          td.label { color: #64748b; font-weight: 600; }
          td.val { text-align: right; font-weight: 700; }
          .footer { margin-top: 28px; font-size: 12px; color: #64748b; text-align: center; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <div>
              <div class="brand">PayPilot BFSI</div>
              <div style="font-size:12px;color:#64748b;">Verified Electronic Payment Receipt</div>
            </div>
            <span class="badge">${payment.status}</span>
          </div>
          <div class="amount">₹${Number(payment.amount).toFixed(2)}</div>
          <div style="font-size:14px;color:#475569;">Paid to <strong>${biller}</strong></div>
          <table>
            <tr><td class="label">Transaction Reference</td><td class="val">${payment.transactionRef}</td></tr>
            <tr><td class="label">Biller / Payee</td><td class="val">${biller}</td></tr>
            <tr><td class="label">Payment Mode</td><td class="val">${payment.paymentMethod}</td></tr>
            <tr><td class="label">Timestamp</td><td class="val">${payment.paidAt || new Date().toLocaleString()}</td></tr>
          </table>
          <div class="footer">System-generated receipt by PayPilot Bill &amp; Payment Hub • Valid for BFSI audit &amp; tax records</div>
        </div>
        <script>window.onload = () => { window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  }
}
