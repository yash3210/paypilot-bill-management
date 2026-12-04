package com.paypilot.paypilotbackend.service;

import com.paypilot.paypilotbackend.entity.User;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OtpService {

    private record OtpEntry(String otp, Instant expiresAt) {}

    private final Map<String, OtpEntry> otpStore = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final NotificationService notificationService;

    public OtpService(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    public List<String> generateAndSendOtp(User user) {
        String otp = String.format("%06d", random.nextInt(1_000_000));
        otpStore.put(user.getEmail().toLowerCase(), new OtpEntry(otp, Instant.now().plusSeconds(300)));

        String body = "Hello " + user.getFullName() + ",\n\n"
                + "Your PayPilot BFSI 2FA Login OTP is: " + otp + "\n"
                + "This OTP is valid for 5 minutes. Do not share it with anyone.";

        System.out.println("=== [2FA OTP GENERATED] Email: " + user.getEmail() + " | OTP: " + otp + " ===");
        return notificationService.sendAlert(user, "PayPilot 2FA Login OTP: " + otp, body);
    }

    public boolean verifyOtp(String email, String code) {
        if (email == null || code == null) return false;
        OtpEntry entry = otpStore.get(email.toLowerCase());
        if (entry == null) return false;
        if (Instant.now().isAfter(entry.expiresAt())) {
            otpStore.remove(email.toLowerCase());
            return false;
        }
        boolean matched = entry.otp().equals(code.trim());
        if (matched) {
            otpStore.remove(email.toLowerCase());
        }
        return matched;
    }
}
