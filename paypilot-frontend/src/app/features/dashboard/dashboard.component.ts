import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BillService } from '../../core/services/bill.service';
import { PaymentService } from '../../core/services/payment.service';
import { ScheduledPaymentService } from '../../core/services/scheduled-payment.service';
import { ReminderService } from '../../core/services/reminder.service';
import { ProfileService } from '../../core/services/profile.service';
import { ReceiptExportService } from '../../core/services/receipt-export.service';
import { AuthService } from '../../core/services/auth.service';
import { Bill, Payment } from '../../core/models/bill.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent implements OnInit {
  private billService = inject(BillService);
  private paymentService = inject(PaymentService);
  private scheduleService = inject(ScheduledPaymentService);
  private reminderService = inject(ReminderService);
  private profileService = inject(ProfileService);
  private receiptExport = inject(ReceiptExportService);
  private authService = inject(AuthService);
  private router = inject(Router);

  activeHub = signal<'HOME' | 'MANAGE' | 'SCHEDULE' | 'TRACK' | 'AUTOPAY'>('HOME');
  // BFSI Analytics & Health State
  totalSpend = computed(() => this.totalPaid() + this.totalDue());
  cashflowData = computed(() => {
    const paid = this.totalPaid();
    const due = this.totalDue();
    const currentOutflow = paid + due > 0 ? paid + due : 88000;
    return {
      months: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      income: [145000, 152000, 148000, 165000, 160000, Math.max(172000, Math.round(currentOutflow * 1.65))],
      expenses: [82000, 76000, 91000, 84000, 79000, currentOutflow]
    };
  });
  billHealthScore = computed(() => Math.max(72, 98 - this.overdueCount() * 6));
  zeroLateFeeStreak = signal(18);

  // Smart OCR & Quick-Pay Drawer State
  ocrDropzoneActive = signal(false);
  selectedQuickPayBill = signal<Bill | null>(null);
  quickPayMethod = signal('UPI');

  // Monthly Bill Calendar State
  currentCalendarMonth = signal(new Date().getMonth());
  currentCalendarYear = signal(new Date().getFullYear());
  selectedCalendarDay = signal<number>(new Date().getDate());

  calendarMonthLabel = computed(() => {
    return new Date(this.currentCalendarYear(), this.currentCalendarMonth(), 1)
      .toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  });

  calendarDays = computed(() => {
    const year = this.currentCalendarYear();
    const month = this.currentCalendarMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const allBills = this.bills();
    return Array.from({ length: daysInMonth }, (_, idx) => {
      const day = idx + 1;
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayBills = allBills.filter(b => b.dueDate === iso);
      return { day, iso, bills: dayBills };
    });
  });

  // Subscription Detective & Digital Receipt State
  subscriptionList = computed(() => {
    const recurringFromDb = this.bills()
      .filter(b => b.recurring)
      .map(b => ({
        id: 'bill-' + b.id,
        name: b.billerName,
        amount: Number(b.amountDue || 0),
        frequency: 'Monthly',
        tag: b.category || 'Recurring Bill'
      }));
    const defaults = [
      { id: 'sub-1', name: 'Netflix Ultra HD', amount: 649, frequency: 'Monthly', tag: 'Entertainment' },
      { id: 'sub-2', name: 'Amazon Prime', amount: 1499, frequency: 'Yearly', tag: 'Shopping & Video' },
      { id: 'sub-3', name: 'Spotify Duo', amount: 149, frequency: 'Monthly', tag: 'Music' },
      { id: 'sub-4', name: 'JioHotstar Super', amount: 299, frequency: 'Monthly', tag: 'Sports & OTT' }
    ];
    return [...recurringFromDb, ...defaults];
  });
  subscriptionSavingsPotential = signal(588);
  selectedReceipt = signal<Payment | null>(null);

  // Smart Auto-Pay Rules & Linked Bank Vault State
  autoPaySearch = signal('');
  autoPayStatusFilter = signal<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  showNewRuleModal = signal(false);
  showAddBankModal = signal(false);
  selectedBankId = signal<string>('bank-hdfc');

  linkedBanks = signal([
    {
      id: 'bank-hdfc',
      bankName: 'HDFC Bank Savings',
      type: 'Primary Auto-Debit',
      last4: '4589',
      balance: 148500,
      upiId: 'yash.paypilot@okhdfcbank',
      gradient: 'from-indigo-600 via-blue-600 to-indigo-800'
    },
    {
      id: 'bank-icici',
      bankName: 'ICICI Platinum Vault',
      type: 'Backup Mandate',
      last4: '8821',
      balance: 82400,
      upiId: 'yash.vault@okicici',
      gradient: 'from-slate-800 via-indigo-950 to-slate-900'
    },
    {
      id: 'bank-axis',
      bankName: 'Axis UPI Instant',
      type: 'Micro-Bills (< ₹2,000)',
      last4: '3104',
      balance: 34250,
      upiId: 'yash@okaxis',
      gradient: 'from-violet-700 via-purple-800 to-slate-900'
    }
  ]);

  newBankForm = { bankName: '', last4: '', balance: 50000, upiId: '' };

  autoPayRules = signal([
    {
      id: 'rule-1',
      billerName: 'House Rent Mandate',
      category: 'HOUSE_RENT',
      nextPaymentDate: '2026-12-01',
      expectedAmount: 18500,
      maxCap: 20000,
      minCap: 5000,
      ceilingLimit: 30000,
      active: true,
      trend: '+0.0%',
      bankId: 'bank-hdfc'
    },
    {
      id: 'rule-2',
      billerName: 'Electricity Board (NPCL)',
      category: 'ELECTRICITY',
      nextPaymentDate: '2026-12-15',
      expectedAmount: 3200,
      maxCap: 4500,
      minCap: 500,
      ceilingLimit: 10000,
      active: true,
      trend: '+4.2%',
      bankId: 'bank-hdfc'
    },
    {
      id: 'rule-3',
      billerName: 'Fiber Broadband & OTT',
      category: 'INTERNET',
      nextPaymentDate: '2026-12-18',
      expectedAmount: 1199,
      maxCap: 1500,
      minCap: 300,
      ceilingLimit: 5000,
      active: false,
      trend: '-2.1%',
      bankId: 'bank-axis'
    },
    {
      id: 'rule-4',
      billerName: 'Term Life & Health Cover',
      category: 'INSURANCE',
      nextPaymentDate: '2026-12-22',
      expectedAmount: 6400,
      maxCap: 7000,
      minCap: 1000,
      ceilingLimit: 15000,
      active: true,
      trend: '0.0%',
      bankId: 'bank-icici'
    }
  ]);

  newRuleForm = {
    billerName: '',
    category: 'ELECTRICITY',
    nextPaymentDate: new Date().toISOString().split('T')[0],
    expectedAmount: 1500,
    maxCap: 2500,
    bankId: 'bank-hdfc'
  };

  filteredAutoPayRules = computed(() => {
    const q = this.autoPaySearch().trim().toLowerCase();
    const status = this.autoPayStatusFilter();
    return this.autoPayRules().filter(r => {
      const matchQ = !q || r.billerName.toLowerCase().includes(q) || r.category.toLowerCase().includes(q);
      const matchS = status === 'ALL' || (status === 'ACTIVE' ? r.active : !r.active);
      return matchQ && matchS;
    });
  });

  activeRulesCount = computed(() => this.autoPayRules().filter(r => r.active).length);
  monthlyAutoPayExposure = computed(() =>
    this.autoPayRules().filter(r => r.active).reduce((s, r) => s + Number(r.expectedAmount || 0), 0)
  );
  manageSubTab = signal<'OVERVIEW' | 'ADD' | 'SNOOZE' | 'REMINDERS'>('OVERVIEW');
  trackSubTab = signal<'PROGRESS' | 'OVERVIEW' | 'HISTORY'>('PROGRESS');

  bills = signal<Bill[]>([]);
  payments = signal<Payment[]>([]);
  schedules = this.scheduleService.schedules;
  reminders = this.reminderService.reminders;
  profile = this.profileService.profile;

  showNotifications = signal(false);
  showProfileModal = signal(false);
  toastMsg = signal('');

  categories = [
    'HOUSE_RENT', 'DEBT_PAYMENTS', 'GROCERIES', 'INTERNET',
    'RETIREMENT_SAVINGS', 'CELLPHONE_CHARGES', 'ELECTRICITY', 'WATER', 'INSURANCE', 'OTHER'
  ];

  // Filters
  searchTerm = '';
  filterCategory = 'ALL';
  filterStatus = 'ALL';
  filterFromDate = '';
  filterToDate = '';
  sortByOverdue = signal(false);

  // Add Bill Form
  newBill: any = {
    billerName: '', category: 'HOUSE_RENT', billDate: '', dueDate: '',
    amount: null, reminderFrequency: '3 Days Before', recurring: false, notes: ''
  };

  // Reminder Form
  reminderForm: any = {
    billId: null, reminderFrequency: 'Weekly',
    reminderStartDate: new Date().toISOString().split('T')[0],
    notificationPreference: 'Email', customMessage: 'Bill payment due soon!'
  };

  // Schedule Payment Form
  scheduleForm: any = {
    billId: null, payeeName: '', payeeAddress: 'India',
    payeeBankDetails: 'HDFC Bank • IFSC HDFC0001234',
    paymentMode: 'Net Banking', payerAccountNumber: 'XXXX-XXXX-4589',
    scheduledDate: '', amount: 0
  };

  // Modals State
  selectedPayBill = signal<Bill | null>(null);
  payAmountInput = 0;
  payMethodInput = 'UPI';

  selectedSnoozeBill = signal<Bill | null>(null);
  snoozeDateInput = '';

  selectedEditBill = signal<Bill | null>(null);
  editBillForm: any = { billerName: '', category: 'HOUSE_RENT', amount: 0, dueDate: '', recurring: false };

  categoryBreakdown = computed(() => {
    const map = new Map<string, { category: string; total: number; paid: number }>();
    for (const b of this.bills()) {
      const key = b.category || 'OTHER';
      const entry = map.get(key) || { category: key, total: 0, paid: 0 };
      const amt = Number(b.amount || 0);
      const due = Number(b.amountDue || 0);
      entry.total += amt;
      entry.paid += Math.max(0, amt - due);
      map.set(key, entry);
    }
    return Array.from(map.values()).map(item => ({
      ...item,
      percent: item.total > 0 ? Math.min(100, Math.round((item.paid / item.total) * 100)) : 0
    }));
  });

  // Computed KPIs
  totalDue = computed(() =>
    this.bills().filter(b => b.status !== 'PAID').reduce((sum, b) => sum + Number(b.amountDue || 0), 0)
  );
  pendingCount = computed(() => this.bills().filter(b => b.status !== 'PAID').length);
  overdueCount = computed(() => this.bills().filter(b => b.status === 'OVERDUE').length);
  activeSchedulesCount = this.scheduleService.activeCount;
  totalPaid = computed(() => this.payments().reduce((sum, p) => sum + Number(p.amount || 0), 0));
  alertBills = computed(() => this.bills().filter(b => b.status !== 'PAID'));
  unpaidBills = computed(() => this.bills().filter(b => b.status !== 'PAID'));

  filteredBills = computed(() => {
    let list = [...this.bills()];
    if (this.searchTerm.trim()) {
      const q = this.searchTerm.toLowerCase();
      list = list.filter(b => b.billerName.toLowerCase().includes(q));
    }
    if (this.filterCategory !== 'ALL') {
      list = list.filter(b => b.category === this.filterCategory);
    }
    if (this.filterStatus !== 'ALL') {
      list = list.filter(b => b.status === this.filterStatus);
    }
    if (this.filterFromDate) {
      list = list.filter(b => b.dueDate >= this.filterFromDate);
    }
    if (this.filterToDate) {
      list = list.filter(b => b.dueDate <= this.filterToDate);
    }
    if (this.sortByOverdue()) {
      list.sort((a, b) => (b.overdueDays || 0) - (a.overdueDays || 0));
    }
    return list;
  });

  ngOnInit() {
    this.loadAllData();
    this.profileService.loadProfile().subscribe({
      next: (p) => {
        if (p.bankAccountNumber) {
          this.scheduleForm.payerAccountNumber = p.bankAccountNumber;
        }
        if (p.bankingPartner && p.ifscCode) {
          this.scheduleForm.payeeBankDetails = `${p.bankingPartner} • IFSC ${p.ifscCode}`;
        }
      },
      error: () => {}
    });
  }

  loadAllData() {
    this.billService.getBills().subscribe(data => {
      this.bills.set(data);
      if (data.length > 0 && !this.reminderForm.billId) {
        this.reminderForm.billId = data[0].id;
      }
    });
    this.billService.getPayments().subscribe(data => this.payments.set(data));
    this.scheduleService.loadSchedules().subscribe();
    this.reminderService.loadReminders().subscribe();
  }

  notify(msg: string) {
    this.toastMsg.set(msg);
    setTimeout(() => this.toastMsg.set(''), 4000);
  }

  statusBadge(status: string): string {
    if (status === 'PAID') return 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300';
    if (status === 'PARTIALLY_PAID') return 'bg-blue-500/20 text-blue-700 dark:text-blue-300';
    if (status === 'OVERDUE') return 'bg-rose-500/20 text-rose-700 dark:text-rose-300';
    return 'bg-amber-500/20 text-amber-700 dark:text-amber-300';
  }

  progressPercent(b: Bill): number {
    if (b.status === 'PAID' || !b.amount) return 100;
    const paid = Number(b.amount) - Number(b.amountDue || 0);
    if (paid <= 0) return 18;
    return Math.min(100, Math.round((paid / Number(b.amount)) * 100));
  }

  submitNewBill() {
    if (!this.newBill.billerName?.trim() || !this.newBill.dueDate || !this.newBill.amount || Number(this.newBill.amount) <= 0) {
      this.notify('Please enter Biller Name, Due Date, and a valid Amount.');
      return;
    }

    const payload: any = {
      billerName: this.newBill.billerName.trim(),
      category: this.newBill.category || 'HOUSE_RENT',
      dueDate: this.newBill.dueDate,
      amount: Number(this.newBill.amount),
      reminderFrequency: this.newBill.reminderFrequency || '3 Days Before',
      recurring: !!this.newBill.recurring,
      paymentFrequency: this.newBill.paymentFrequency || 'MONTHLY'
    };
    if (this.newBill.billDate && this.newBill.billDate.trim()) {
      payload.billDate = this.newBill.billDate.trim();
    }
    if (this.newBill.notes && this.newBill.notes.trim()) {
      payload.notes = this.newBill.notes.trim();
    }

    this.billService.createBill(payload).subscribe({
      next: () => {
        this.newBill = {
          billerName: '',
          category: 'HOUSE_RENT',
          billDate: '',
          dueDate: '',
          amount: 0,
          reminderFrequency: '3 Days Before',
          recurring: false,
          paymentFrequency: 'MONTHLY',
          notes: ''
        };
        this.notify('Bill successfully added!!');
        this.manageSubTab.set('OVERVIEW');
        this.loadAllData();
      },
      error: (err) => {
        console.error('Add bill error:', err);
        const detail = err?.error?.message || err?.error?.error || err?.message || 'Unknown error';
        this.notify(`Add bill failed (HTTP ${err?.status || 0}): ${detail}`);
      }
    });
  }

  openPayModal(bill: Bill) {
    this.selectedPayBill.set(bill);
    this.payAmountInput = Number(bill.amountDue);
    this.payMethodInput = 'UPI';
  }

  submitPayment() {
    const bill = this.selectedPayBill();
    if (!bill) return;
    this.billService.payBill({
      billId: bill.id,
      amount: this.payAmountInput,
      paymentMethod: this.payMethodInput
    }).subscribe({
      next: (receipt) => {
        this.selectedPayBill.set(null);
        this.notify(`Payment of ₹${receipt.amount} successful! Ref: ${receipt.transactionRef}`);
        this.loadAllData();
      },
      error: (err) => {
        this.notify(err?.error?.message || 'Payment failed. Please try again.');
      }
    });
  }

  openEditModal(bill: Bill) {
    this.selectedEditBill.set(bill);
    this.editBillForm = {
      billerName: bill.billerName,
      category: bill.category,
      amount: Number(bill.amount),
      dueDate: bill.dueDate,
      recurring: !!bill.recurring
    };
  }

  submitEditBill() {
    const bill = this.selectedEditBill();
    if (!bill || !this.editBillForm.billerName?.trim() || !this.editBillForm.dueDate || Number(this.editBillForm.amount) <= 0) {
      this.notify('Please enter valid bill details.');
      return;
    }
    this.billService.updateBill(bill.id, {
      billerName: this.editBillForm.billerName.trim(),
      category: this.editBillForm.category,
      amount: Number(this.editBillForm.amount),
      dueDate: this.editBillForm.dueDate,
      recurring: !!this.editBillForm.recurring
    }).subscribe({
      next: () => {
        this.selectedEditBill.set(null);
        this.notify('Bill updated successfully!');
        this.loadAllData();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to update bill.')
    });
  }

  openSnoozeModal(bill: Bill) {
    this.selectedSnoozeBill.set(bill);
    this.snoozeDateInput = bill.dueDate;
  }

  submitSnooze() {
    const bill = this.selectedSnoozeBill();
    if (!bill || !this.snoozeDateInput) return;
    this.billService.snoozeBill(bill.id, this.snoozeDateInput).subscribe(() => {
      this.selectedSnoozeBill.set(null);
      this.notify(`${bill.billerName} bill successfully snoozed!!`);
      this.loadAllData();
    });
  }

  handleMarkPaid(id: number) {
    this.billService.markAsPaid(id).subscribe(() => {
      this.notify('Bill marked as Paid!!');
      this.loadAllData();
    });
  }

  handleDeleteBill(id: number) {
    this.billService.deleteBill(id).subscribe(() => {
      this.notify('Bill removed.');
      this.loadAllData();
    });
  }

  submitReminderSetting() {
    if (!this.reminderForm.billId) {
      this.notify('Please select a bill first.');
      return;
    }
    this.reminderService.saveReminder(this.reminderForm).subscribe({
      next: () => {
        this.notify('Reminder settings updated!!');
        this.loadAllData();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to save reminder settings.')
    });
  }

  onScheduleBillSelect() {
    const b = this.bills().find(x => x.id === Number(this.scheduleForm.billId));
    if (b) {
      this.scheduleForm.payeeName = b.billerName;
      this.scheduleForm.amount = b.amountDue;
      this.scheduleForm.scheduledDate = b.dueDate;
    }
  }

  submitSchedulePayment() {
    if (!this.scheduleForm.billId || !this.scheduleForm.scheduledDate) {
      this.notify('Please select a bill and scheduled date.');
      return;
    }
    this.scheduleService.createSchedule(this.scheduleForm).subscribe({
      next: () => {
        this.notify(`${this.scheduleForm.payeeName} Scheduled for payment!!`);
        this.loadAllData();
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to schedule payment.')
    });
  }

  handleModifySchedule(id: number, newDate: string) {
    this.scheduleService.modifySchedule(id, { scheduledDate: newDate }).subscribe(() => {
      this.notify('Schedule Payment Date Changed!!');
    });
  }

  handleRunDueSchedules() {
    this.scheduleService.runDueSchedules().subscribe(res => {
      const count = res?.executedCount ?? 0;
      this.notify(count > 0 ? `${count} due scheduled payment(s) executed!` : 'No due scheduled payments found for today.');
      this.loadAllData();
    });
  }

  handleCancelSchedule(id: number) {
    this.scheduleService.cancelSchedule(id).subscribe(() => {
      this.notify('Scheduled Payment Cancelled!!');
    });
  }

  exportStatementCsv() {
    if (this.payments().length === 0) {
      this.notify('No transactions available to export.');
      return;
    }
    this.receiptExport.exportPaymentsCsv(this.payments());
    this.notify('BFSI Statement CSV downloaded!');
  }

  downloadReceipt(payment: Payment) {
    this.receiptExport.printTransactionReceipt(payment);
  }

  openProfile() {
    this.showNotifications.set(false);
    this.showProfileModal.set(true);
    this.profileService.loadProfile().subscribe({
      error: () => {
        const storedEmail = localStorage.getItem('userEmail') || localStorage.getItem('email') || '';
        if (storedEmail && !this.profile().email) {
          this.profile.update(curr => ({ ...curr, email: storedEmail }));
        }
      }
    });
  }

  saveProfile() {
    this.profileService.updateProfile(this.profile()).subscribe({
      next: () => {
        this.showProfileModal.set(false);
        this.notify('BFSI Profile & Bank KYC saved!');
      },
      error: (err) => this.notify(err?.error?.message || 'Failed to save profile.')
    });
  }
  toggleAutoPayRule(id: string) {
    this.autoPayRules.update(list =>
      list.map(r => r.id === id ? { ...r, active: !r.active } : r)
    );
    const rule = this.autoPayRules().find(r => r.id === id);
    if (rule) {
      this.notify(`${rule.billerName} auto-pay ${rule.active ? 'activated' : 'paused'}!`);
    }
  }

  updateRuleCap(id: string, val: number) {
    this.autoPayRules.update(list =>
      list.map(r => r.id === id ? { ...r, maxCap: Number(val) } : r)
    );
  }

  selectLinkedBank(id: string) {
    this.selectedBankId.set(id);
    const bank = this.linkedBanks().find(b => b.id === id);
    if (bank) {
      this.scheduleForm.payerAccountNumber = `XXXX-XXXX-${bank.last4}`;
      this.notify(`Default funding source switched to ${bank.bankName} (•••• ${bank.last4})`);
    }
  }

  createAutoPayRule() {
    if (!this.newRuleForm.billerName.trim() || Number(this.newRuleForm.expectedAmount) <= 0) {
      this.notify('Please enter Biller Name and Expected Bill Amount.');
      return;
    }
    const exp = Number(this.newRuleForm.expectedAmount);
    const cap = Math.max(exp, Number(this.newRuleForm.maxCap || exp * 1.25));
    this.autoPayRules.update(list => [
      {
        id: `rule-${Date.now()}`,
        billerName: this.newRuleForm.billerName.trim(),
        category: this.newRuleForm.category,
        nextPaymentDate: this.newRuleForm.nextPaymentDate,
        expectedAmount: exp,
        maxCap: cap,
        minCap: Math.round(exp * 0.5),
        ceilingLimit: Math.round(cap * 2),
        active: true,
        trend: 'NEW',
        bankId: this.newRuleForm.bankId
      },
      ...list
    ]);
    this.newRuleForm = {
      billerName: '',
      category: 'ELECTRICITY',
      nextPaymentDate: new Date().toISOString().split('T')[0],
      expectedAmount: 1500,
      maxCap: 2500,
      bankId: this.selectedBankId()
    };
    this.showNewRuleModal.set(false);
    this.notify('Smart Auto-Pay Rule created & mandate armed!');
  }

  addLinkedBankCard() {
    if (!this.newBankForm.bankName.trim() || !this.newBankForm.last4.trim()) {
      this.notify('Enter Bank Name and last 4 digits.');
      return;
    }
    const id = `bank-${Date.now()}`;
    this.linkedBanks.update(list => [
      ...list,
      {
        id,
        bankName: this.newBankForm.bankName.trim(),
        type: 'Verified NACH Mandate',
        last4: this.newBankForm.last4.trim().slice(-4),
        balance: Number(this.newBankForm.balance || 25000),
        upiId: this.newBankForm.upiId.trim() || 'paypilot.user@upi',
        gradient: 'from-emerald-600 via-teal-700 to-slate-900'
      }
    ]);
    this.newBankForm = { bankName: '', last4: '', balance: 50000, upiId: '' };
    this.showAddBankModal.set(false);
    this.selectLinkedBank(id);
  }
  processOcrScan(file?: File) {
    this.ocrDropzoneActive.set(false);
    const label = file?.name || 'Invoice_Scan.pdf';
    this.notify(`Scanning ${label} via PayPilot Smart OCR...`);
    setTimeout(() => {
      this.manageSubTab.set('ADD');
      this.newBill = {
        billerName: 'Airtel Xstream Fiber',
        category: 'INTERNET',
        billDate: new Date().toISOString().split('T')[0],
        dueDate: new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
        amount: 1499,
        reminderFrequency: '3 Days Before',
        recurring: true,
        notes: `Auto-extracted from ${label}`
      };
      this.notify(`OCR Extracted: Airtel Xstream Fiber • ₹1,499`);
    }, 600);
  }

  openQuickPayDrawer(bill: Bill) {
    this.selectedQuickPayBill.set(bill);
    this.quickPayMethod.set('UPI');
  }

  submitQuickPayment() {
    const bill = this.selectedQuickPayBill();
    if (!bill) return;
    this.billService.payBill({
      billId: bill.id,
      amount: Number(bill.amountDue),
      paymentMethod: this.quickPayMethod()
    }).subscribe({
      next: (receipt) => {
        this.selectedQuickPayBill.set(null);
        this.notify(`Instant ${this.quickPayMethod()} payment of ₹${receipt.amount} verified!`);
        this.loadAllData();
      },
      error: (err) => this.notify(err?.error?.message || 'Quick-Pay failed.')
    });
  }

  changeCalendarMonth(delta: number) {
    let m = this.currentCalendarMonth() + delta;
    let y = this.currentCalendarYear();
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    this.currentCalendarMonth.set(m);
    this.currentCalendarYear.set(y);
  }

  selectCalendarDate(day: number, iso: string) {
    this.selectedCalendarDay.set(day);
    this.scheduleForm.scheduledDate = iso;
    this.notify(`Selected ${iso} for scheduling`);
  }





  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}