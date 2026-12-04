package com.paypilot.paypilotbackend.service;

import com.paypilot.paypilotbackend.entity.*;
import com.paypilot.paypilotbackend.repository.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class BrdFeaturesService {

    private final BillRepository billRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final ScheduledPaymentRepository scheduledPaymentRepository;
    private final ReminderSettingRepository reminderSettingRepository;
    private final PasswordEncoder passwordEncoder;
    private final NotificationService notificationService;

    public BrdFeaturesService(
            BillRepository billRepository,
            UserRepository userRepository,
            PaymentRepository paymentRepository,
            ScheduledPaymentRepository scheduledPaymentRepository,
            ReminderSettingRepository reminderSettingRepository,
            PasswordEncoder passwordEncoder,
            NotificationService notificationService) {
        this.billRepository = billRepository;
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.scheduledPaymentRepository = scheduledPaymentRepository;
        this.reminderSettingRepository = reminderSettingRepository;
        this.passwordEncoder = passwordEncoder;
        this.notificationService = notificationService;
    }

    public User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    // --- SCHEDULED PAYMENTS ---
    public List<ScheduledPayment> getSchedulesForUser(User user) {
        return scheduledPaymentRepository.findByUserOrderByScheduledDateAsc(user);
    }

    @Transactional
    public ScheduledPayment createSchedule(User user, Map<String, Object> req) {
        Long billId = Long.valueOf(req.get("billId").toString());
        Bill bill = billRepository.findById(billId)
                .filter(b -> b.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new RuntimeException("Bill not found"));

        ScheduledPayment sp = new ScheduledPayment();
        sp.setUser(user);
        sp.setBill(bill);
        sp.setPayeeName(req.getOrDefault("payeeName", bill.getBillerName()).toString());
        sp.setPayeeAddress(req.getOrDefault("payeeAddress", "India").toString());
        sp.setPayeeBankDetails(req.getOrDefault("payeeBankDetails", "HDFC Bank • IFSC HDFC0001234").toString());
        sp.setPaymentFrequency(req.getOrDefault("paymentFrequency", bill.getPaymentFrequency() != null ? bill.getPaymentFrequency() : "One-time").toString());
        sp.setScheduledDate(LocalDate.parse(req.get("scheduledDate").toString()));
        sp.setAmount(new BigDecimal(req.getOrDefault("amount", bill.getAmountDue()).toString()));
        sp.setPaymentMode(req.getOrDefault("paymentMode", "Net Banking").toString());
        sp.setPayerAccountNumber(req.getOrDefault("payerAccountNumber", "XXXX-XXXX-4589").toString());
        sp.setStatus("SCHEDULED");

        return scheduledPaymentRepository.save(sp);
    }

    @Transactional
    public Optional<ScheduledPayment> modifySchedule(User user, Long id, Map<String, String> req) {
        return scheduledPaymentRepository.findById(id)
                .filter(s -> s.getUser().getId().equals(user.getId()))
                .map(s -> {
                    if (req.containsKey("scheduledDate")) s.setScheduledDate(LocalDate.parse(req.get("scheduledDate")));
                    if (req.containsKey("paymentMode")) s.setPaymentMode(req.get("paymentMode"));
                    s.setStatus("SCHEDULED");
                    return scheduledPaymentRepository.save(s);
                });
    }

    @Transactional
    public Optional<ScheduledPayment> cancelSchedule(User user, Long id) {
        return scheduledPaymentRepository.findById(id)
                .filter(s -> s.getUser().getId().equals(user.getId()))
                .map(s -> {
                    s.setStatus("CANCELLED");
                    return scheduledPaymentRepository.save(s);
                });
    }

    // Automated background execution every 60 seconds for due schedules
    @Scheduled(fixedRate = 60000)
    @Transactional
    public void processAllDueScheduledPayments() {
        List<ScheduledPayment> dueList = scheduledPaymentRepository
                .findByStatusAndScheduledDateLessThanEqual("SCHEDULED", LocalDate.now());
        for (ScheduledPayment sp : dueList) {
            executeSingleSchedule(sp);
        }
    }

    // Manual trigger for user's due schedules
    @Transactional
    public int runDueSchedulesForUser(User user) {
        List<ScheduledPayment> dueList = scheduledPaymentRepository
                .findByUserAndStatusAndScheduledDateLessThanEqual(user, "SCHEDULED", LocalDate.now());
        for (ScheduledPayment sp : dueList) {
            executeSingleSchedule(sp);
        }
        return dueList.size();
    }

    private void executeSingleSchedule(ScheduledPayment sp) {
        Bill bill = sp.getBill();
        if (bill != null && bill.getStatus() != BillStatus.PAID) {
            BigDecimal payAmt = sp.getAmount().min(bill.getAmountDue());
            BigDecimal remaining = bill.getAmountDue().subtract(payAmt).max(BigDecimal.ZERO);
            bill.setAmountDue(remaining);
            bill.setStatus(remaining.compareTo(BigDecimal.ZERO) == 0 ? BillStatus.PAID : BillStatus.PARTIALLY_PAID);
            billRepository.save(bill);

            PaymentMethod method = mapPaymentMethod(sp.getPaymentMode());
            Payment receipt = Payment.builder()
                    .bill(bill)
                    .user(sp.getUser())
                    .billerName(bill.getBillerName())
                    .category(bill.getCategory())
                    .amount(payAmt)
                    .paymentMethod(method)
                    .paymentDetail("Auto-executed via Schedule #" + sp.getId())
                    .payerAccountNumber(sp.getPayerAccountNumber())
                    .transactionRef("TXN-AUTO-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                    .status("SUCCESS")
                    .build();
            paymentRepository.save(receipt);
        }
        sp.setStatus("EXECUTED");
        scheduledPaymentRepository.save(sp);
    }

    private PaymentMethod mapPaymentMethod(String mode) {
        if (mode == null) return PaymentMethod.NET_BANKING;
        String upper = mode.toUpperCase();
        if (upper.contains("UPI")) return PaymentMethod.UPI;
        if (upper.contains("CREDIT")) return PaymentMethod.CREDIT_CARD;
        if (upper.contains("DEBIT")) return PaymentMethod.DEBIT_CARD;
        return PaymentMethod.NET_BANKING;
    }

    // --- REMINDER SETTINGS ---
    public List<ReminderSetting> getRemindersForUser(User user) {
        return reminderSettingRepository.findByUser(user);
    }

    @Transactional
    public ReminderSetting saveReminder(User user, Map<String, Object> req) {
        Long billId = Long.valueOf(req.get("billId").toString());
        Bill bill = billRepository.findById(billId)
                .filter(b -> b.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> new RuntimeException("Bill not found"));

        ReminderSetting rs = reminderSettingRepository.findByBill(bill).orElse(new ReminderSetting());
        rs.setUser(user);
        rs.setBill(bill);
        rs.setReminderFrequency(req.getOrDefault("reminderFrequency", "Weekly").toString());
        rs.setReminderStartDate(LocalDate.parse(req.getOrDefault("reminderStartDate", LocalDate.now().toString()).toString()));
        rs.setCustomMessage(req.getOrDefault("customMessage", "Bill payment due soon for " + bill.getBillerName()).toString());
        rs.setNotificationPreference(req.getOrDefault("notificationPreference", "Email").toString());
        rs.setEnabled(Boolean.parseBoolean(req.getOrDefault("enabled", true).toString()));

        bill.setReminderFrequency(rs.getReminderFrequency());
        billRepository.save(bill);

        ReminderSetting saved = reminderSettingRepository.save(rs);
        notificationService.sendAlert(user,
                "Bill Reminder Activated: " + bill.getBillerName(),
                "Reminder (" + rs.getReminderFrequency() + ") set for " + bill.getBillerName()
                + " | Amount Due: Rs." + bill.getAmountDue()
                + " | Due Date: " + bill.getDueDate()
                + "\nNote: " + rs.getCustomMessage());
        return saved;
    }

    // --- PROFILE & PASSWORD RESET ---
    @Transactional
    public User updateProfile(User user, Map<String, String> req) {
        if (req.containsKey("panDetails")) user.setPanDetails(req.get("panDetails"));
        if (req.containsKey("bankAccountNumber")) user.setBankAccountNumber(req.get("bankAccountNumber"));
        if (req.containsKey("ifscCode")) user.setIfscCode(req.get("ifscCode"));
        if (req.containsKey("bankingPartner")) user.setBankingPartner(req.get("bankingPartner"));
        if (req.containsKey("telegramChatId")) user.setTelegramChatId(req.get("telegramChatId"));
        return userRepository.save(user);
    }

    @Transactional
    public boolean resetPassword(String email, String newPassword) {
        if (newPassword == null || !newPassword.matches("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$")) { throw new RuntimeException("Password must be at least 8 characters with 1 uppercase, 1 lowercase, 1 number, and 1 special character."); }
        return userRepository.findByEmail(email)
                .map(u -> {
                    u.setPassword(passwordEncoder.encode(newPassword));
                    userRepository.save(u);
                    return true;
                })
                .orElse(false);
    }
}
