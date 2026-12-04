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

  activeHub = signal<'HOME' | 'MANAGE' | 'SCHEDULE' | 'TRACK'>('HOME');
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

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
