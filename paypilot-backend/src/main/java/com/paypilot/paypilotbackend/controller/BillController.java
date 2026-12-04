package com.paypilot.paypilotbackend.controller;

import com.paypilot.paypilotbackend.entity.*;
import com.paypilot.paypilotbackend.repository.BillRepository;
import com.paypilot.paypilotbackend.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bills")
public class BillController {

    private final BillRepository billRepository;
    private final UserRepository userRepository;
    private final com.paypilot.paypilotbackend.service.NotificationService notificationService;

    public BillController(BillRepository billRepository, UserRepository userRepository, com.paypilot.paypilotbackend.service.NotificationService notificationService) {
        this.billRepository = billRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    private User getCurrentUser(Authentication auth) {
        return userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    @GetMapping
    public List<Bill> getAllBills(Authentication auth) {
        User user = getCurrentUser(auth);
        List<Bill> bills = billRepository.findByUserOrderByDueDateAsc(user);
        LocalDate today = LocalDate.now();
        for (Bill b : bills) {
            if ((b.getStatus() == BillStatus.PENDING || b.getStatus() == BillStatus.PARTIALLY_PAID)
                    && b.getDueDate() != null && b.getDueDate().isBefore(today)) {
                if (b.getSnoozedUntil() == null || b.getSnoozedUntil().isBefore(today)) {
                    b.setStatus(BillStatus.OVERDUE);
                    billRepository.save(b);
                }
            }
        }
        return bills;
    }

    @PostMapping
    public ResponseEntity<?> createBill(@RequestBody Map<String, Object> req, Authentication auth) {
        try {
        if (req.get("billerName") == null || req.get("billerName").toString().isBlank()
                || req.get("dueDate") == null || req.get("dueDate").toString().isBlank()
                || req.get("amount") == null || req.get("amount").toString().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Biller name, due date, and amount are required"));
        }
        User user = getCurrentUser(auth);
        Bill bill = new Bill();
        bill.setUser(user);
        bill.setBillerName(req.get("billerName").toString().trim());
        Object catObj = req.get("category");
        String catStr = (catObj != null ? catObj.toString() : "OTHER").toUpperCase().replace(" ", "_");
        try {
            bill.setCategory(BillCategory.valueOf(catStr));
        } catch (Exception e) {
            bill.setCategory(BillCategory.OTHER);
        }
        Object billDateObj = req.get("billDate");
        if (billDateObj != null && !billDateObj.toString().isBlank()) {
            bill.setBillDate(LocalDate.parse(billDateObj.toString()));
        } else {
            bill.setBillDate(LocalDate.now());
        }
        bill.setDueDate(LocalDate.parse(req.get("dueDate").toString()));
        BigDecimal amt = new BigDecimal(req.get("amount").toString());
        bill.setAmount(amt);
        bill.setAmountDue(amt);
        bill.setReminderFrequency(req.get("reminderFrequency") != null ? req.get("reminderFrequency").toString() : "3 Days Before");
        bill.setRecurring(req.get("recurring") != null && Boolean.parseBoolean(req.get("recurring").toString()));
        bill.setPaymentFrequency(req.get("paymentFrequency") != null ? req.get("paymentFrequency").toString() : "MONTHLY");
        bill.setNotes(req.get("notes") != null ? req.get("notes").toString() : "");
        bill.setStatus(BillStatus.PENDING);
        return ResponseEntity.ok(billRepository.save(bill));
        } catch (Throwable t) {
            t.printStackTrace();
            Throwable root = t;
            while (root.getCause() != null) root = root.getCause();
            return ResponseEntity.status(500).body(Map.of("message", root.getClass().getSimpleName() + ": " + String.valueOf(root.getMessage())));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<Bill> updateBill(@PathVariable Long id, @RequestBody Map<String, Object> req, Authentication auth) {
        User user = getCurrentUser(auth);
        return billRepository.findById(id)
                .filter(b -> b.getUser().getId().equals(user.getId()))
                .map(b -> {
                    if (req.containsKey("billerName")) b.setBillerName(req.get("billerName").toString());
                    if (req.containsKey("category")) {
                        String catStr = req.get("category").toString().toUpperCase().replace(" ", "_");
                        try { b.setCategory(BillCategory.valueOf(catStr)); } catch (Exception ignored) {}
                    }
                    if (req.containsKey("dueDate")) b.setDueDate(LocalDate.parse(req.get("dueDate").toString()));
                    if (req.containsKey("amount")) {
                        BigDecimal newAmt = new BigDecimal(req.get("amount").toString());
                        b.setAmount(newAmt);
                        if (b.getStatus() == BillStatus.PENDING) b.setAmountDue(newAmt);
                    }
                    if (req.containsKey("reminderFrequency")) b.setReminderFrequency(req.get("reminderFrequency").toString());
                    if (req.containsKey("recurring")) b.setRecurring(Boolean.parseBoolean(req.get("recurring").toString()));
                    if (req.containsKey("paymentFrequency")) b.setPaymentFrequency(req.get("paymentFrequency").toString());
                    if (req.containsKey("notes")) b.setNotes(req.get("notes").toString());
                    return ResponseEntity.ok(billRepository.save(b));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/snooze")
    public ResponseEntity<Bill> snoozeBill(@PathVariable Long id, @RequestBody Map<String, String> body, Authentication auth) {
        User user = getCurrentUser(auth);
        return billRepository.findById(id)
                .filter(b -> b.getUser().getId().equals(user.getId()))
                .map(b -> {
                    LocalDate snoozeDate = LocalDate.parse(body.get("snoozedUntil"));
                    b.setSnoozedUntil(snoozeDate);
                    if (b.getStatus() == BillStatus.OVERDUE && !snoozeDate.isBefore(LocalDate.now())) {
                        b.setStatus(BillStatus.PENDING);
                    }
                    return ResponseEntity.ok(billRepository.save(b));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/mark-paid")
    public ResponseEntity<Bill> markAsPaid(@PathVariable Long id, Authentication auth) {
        User user = getCurrentUser(auth);
        return billRepository.findById(id)
                .filter(b -> b.getUser().getId().equals(user.getId()))
                .map(b -> {
                    b.setAmountDue(BigDecimal.ZERO);
                    b.setStatus(BillStatus.PAID);
                    b.setPaidAt(LocalDateTime.now());
                    Bill saved = billRepository.save(b);
                    if (saved.isRecurring()) {
                        String freq = saved.getPaymentFrequency() != null ? saved.getPaymentFrequency().toUpperCase() : "MONTHLY";
                        LocalDate baseDue = saved.getDueDate() != null ? saved.getDueDate() : LocalDate.now();
                        LocalDate nextDue = freq.contains("WEEK") ? baseDue.plusWeeks(1) : (freq.contains("YEAR") ? baseDue.plusYears(1) : baseDue.plusMonths(1));
                        billRepository.save(Bill.builder().user(saved.getUser()).billerName(saved.getBillerName()).category(saved.getCategory()).billDate(LocalDate.now()).dueDate(nextDue).amount(saved.getAmount()).amountDue(saved.getAmount()).reminderFrequency(saved.getReminderFrequency()).recurring(true).paymentFrequency(saved.getPaymentFrequency()).notes(saved.getNotes()).status(BillStatus.PENDING).build());
                    }
                    return ResponseEntity.ok(saved);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBill(@PathVariable Long id, Authentication auth) {
        User user = getCurrentUser(auth);
        return billRepository.findById(id)
                .filter(b -> b.getUser().getId().equals(user.getId()))
                .map(b -> {
                    billRepository.delete(b);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
