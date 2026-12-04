package com.paypilot.paypilotbackend.controller;

import com.paypilot.paypilotbackend.entity.*;
import com.paypilot.paypilotbackend.service.BrdFeaturesService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class BrdFeaturesController {

    private final BrdFeaturesService brdFeaturesService;
    private final com.paypilot.paypilotbackend.service.NotificationService notificationService;

    public BrdFeaturesController(BrdFeaturesService brdFeaturesService, com.paypilot.paypilotbackend.service.NotificationService notificationService) {
        this.brdFeaturesService = brdFeaturesService;
        this.notificationService = notificationService;
    }

    @GetMapping({"/schedules", "/scheduled-payments"})
    public List<ScheduledPayment> getSchedules(Authentication auth) {
        return brdFeaturesService.getSchedulesForUser(brdFeaturesService.getUserByEmail(auth.getName()));
    }

    @PostMapping({"/schedules", "/scheduled-payments"})
    public ResponseEntity<ScheduledPayment> createSchedule(@RequestBody Map<String, Object> req, Authentication auth) {
        User user = brdFeaturesService.getUserByEmail(auth.getName());
        return ResponseEntity.ok(brdFeaturesService.createSchedule(user, req));
    }

    @PutMapping({"/schedules/{id}", "/scheduled-payments/{id}"})
    public ResponseEntity<ScheduledPayment> modifySchedule(@PathVariable Long id, @RequestBody Map<String, String> req, Authentication auth) {
        User user = brdFeaturesService.getUserByEmail(auth.getName());
        return brdFeaturesService.modifySchedule(user, id, req)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping({"/schedules/{id}/cancel", "/scheduled-payments/{id}/cancel"})
    public ResponseEntity<ScheduledPayment> cancelSchedule(@PathVariable Long id, Authentication auth) {
        User user = brdFeaturesService.getUserByEmail(auth.getName());
        return brdFeaturesService.cancelSchedule(user, id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping({"/schedules/run-due", "/scheduled-payments/run-due"})
    public ResponseEntity<?> runDueSchedules(Authentication auth) {
        User user = brdFeaturesService.getUserByEmail(auth.getName());
        int executed = brdFeaturesService.runDueSchedulesForUser(user);
        return ResponseEntity.ok(Map.of("executedCount", executed));
    }

    @GetMapping("/reminders")
    public List<ReminderSetting> getReminders(Authentication auth) {
        return brdFeaturesService.getRemindersForUser(brdFeaturesService.getUserByEmail(auth.getName()));
    }

    @PostMapping("/reminders")
    public ResponseEntity<ReminderSetting> saveReminder(@RequestBody Map<String, Object> req, Authentication auth) {
        User user = brdFeaturesService.getUserByEmail(auth.getName());
        return ResponseEntity.ok(brdFeaturesService.saveReminder(user, req));
    }

    @GetMapping({"/profile", "/users/profile"})
    public ResponseEntity<User> getProfile(Authentication auth) {
        return ResponseEntity.ok(brdFeaturesService.getUserByEmail(auth.getName()));
    }

    @PutMapping({"/profile", "/users/profile"})
    public ResponseEntity<User> updateProfile(@RequestBody Map<String, String> req, Authentication auth) {
        User user = brdFeaturesService.getUserByEmail(auth.getName());
        return ResponseEntity.ok(brdFeaturesService.updateProfile(user, req));
    }

        @PostMapping("/profile/test-alert")
    public ResponseEntity<?> sendTestAlert(Authentication auth) {
        User user = brdFeaturesService.getUserByEmail(auth.getName());
        var channels = notificationService.sendAlert(user, "PayPilot Live Alert Test",
                "Hi " + user.getFullName() + ", your PayPilot Gmail & Telegram alert channel is active!");
        return ResponseEntity.ok(Map.of("channels", channels,
                "message", channels.isEmpty() ? "Configure Gmail/Telegram keys in application.properties first." : "Test alert delivered via: " + String.join(" & ", channels)));
    }

    @PostMapping("/auth/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> req) {
        boolean ok = brdFeaturesService.resetPassword(req.get("email"), req.get("newPassword"));
        if (ok) {
            return ResponseEntity.ok(Map.of("message", "Password reset successful"));
        }
        return ResponseEntity.badRequest().body(Map.of("message", "No user found with that email"));
    }
}
