import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BillService } from '../../core/services/bill.service';
import { AuthService } from '../../core/services/auth.service';
import { Bill, Payment, ScheduledPayment, ReminderSetting, UserProfile } from '../../core/models/bill.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent implements OnInit {
  private billService = inject(BillService);
  private authService = inject(AuthService);
  private router = inject(Router);

  activeHub = signal<'HOME' | 'MANAGE' | 'SCHEDULE' | 'TRACK'>('HOME');
  manageSubTab = signal<'OVERVIEW' | 'ADD' | 'SNOOZE' | 'REMINDERS'>('OVERVIEW');
  trackSubTab = signal<'PROGRESS' | 'OVERVIEW' | 'HISTORY'>('PROGRESS');

  bills = signal<Bill[]>([]);
  payments = signal<Payment[]>([]);
  schedules = signal<ScheduledPayment[]>([]);
  reminders = signal<ReminderSetting[]>([]);
  profile = signal<UserProfile>({ id: 0, email: '' });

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

  // Computed KPIs
  totalDue = computed(() =>
    this.bills().filter(b => b.status !== 'PAID').reduce((sum, b) => sum + Number(b.amountDue || 0), 0)
  );
  pendingCount = computed(() => this.bills().filter(b => b.status !== 'PAID').length);
  overdueCount = computed(() => this.bills().filter(b => b.status === 'OVERDUE').length);
  activeSchedulesCount = computed(() => this.schedules().filter(s => s.status === 'SCHEDULED').length);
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
  }

  loadAllData() {
    this.billService.getBills().subscribe(data => {
      this.bills.set(data);
      if (data.length > 0 && !this.reminderForm.billId) {
        this.reminderForm.billId = data[0].id;
      }
    });
    this.billService.getPayments().subscribe(data => this.payments.set(data));
    this.billService.getSchedules().subscribe(data => this.schedules.set(data));
    this.billService.getReminders().subscribe(data => this.reminders.set(data));
  }

  notify(msg: string) {
    this.toastMsg.set(msg);
    setTimeout(() => this.toastMsg.set(''), 4000);
  }

  statusBadge(status: string): string {
    if (status === 'PAID') return 'bg-emerald-100 text-emerald-700';
    if (status === 'PARTIALLY_PAID') return 'bg-blue-100 text-blue-700';
    if (status === 'OVERDUE') return 'bg-rose-100 text-rose-700';
    return 'bg-amber-100 text-amber-800';
  }

  progressPercent(b: Bill): number {
    if (b.status === 'PAID' || !b.amount) return 100;
    const paid = Number(b.amount) - Number(b.amountDue || 0);
    if (paid <= 0) return 18; // Minimum visible red bar for pending
    return Math.min(100, Math.round((paid / Number(b.amount)) * 100));
  }

  submitNewBill() {
    this.billService.createBill(this.newBill).subscribe(() => {
      this.notify('Bill successfully added!!');
      this.newBill = {
        billerName: '', category: 'HOUSE_RENT', billDate: '', dueDate: '',
        amount: null, reminderFrequency: '3 Days Before', recurring: false, notes: ''
      };
      this.manageSubTab.set('OVERVIEW');
      this.loadAllData();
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
    }).subscribe(receipt => {
      this.selectedPayBill.set(null);
      this.notify(`Payment of ₹${receipt.amount} successful! Ref: ${receipt.transactionRef}`);
      this.loadAllData();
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
    this.billService.saveReminder(this.reminderForm).subscribe(() => {
      this.notify('Reminder settings updated!!');
      this.loadAllData();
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
    if (!this.scheduleForm.billId || !this.scheduleForm.scheduledDate) return;
    this.billService.createSchedule(this.scheduleForm).subscribe(() => {
      this.notify(`${this.scheduleForm.payeeName} Scheduled for payment!!`);
      this.loadAllData();
    });
  }

  handleModifySchedule(id: number, newDate: string) {
    this.billService.modifySchedule(id, { scheduledDate: newDate }).subscribe(() => {
      this.notify('Schedule Payment Date Changed!!');
      this.loadAllData();
    });
  }

  handleCancelSchedule(id: number) {
    this.billService.cancelSchedule(id).subscribe(() => {
      this.notify('Scheduled Payment Cancelled!!');
      this.loadAllData();
    });
  }

  openProfile() {
    this.showNotifications.set(false);
    this.showProfileModal.set(true);
    this.billService.getProfile().subscribe({
      next: (p) => this.profile.set(p),
      error: () => {
        const storedEmail = localStorage.getItem('userEmail') || localStorage.getItem('email') || '';
        if (storedEmail && !this.profile().email) {
          this.profile.update(curr => ({ ...curr, email: storedEmail }));
        }
      }
    });
  }

  saveProfile() {
    this.billService.updateProfile(this.profile()).subscribe(() => {
      this.showProfileModal.set(false);
      this.notify('BFSI Profile & Bank KYC saved!');
    });
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
