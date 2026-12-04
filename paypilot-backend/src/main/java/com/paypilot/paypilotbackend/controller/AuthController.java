package com.paypilot.paypilotbackend.controller;

import com.paypilot.paypilotbackend.dto.AuthResponse;
import com.paypilot.paypilotbackend.dto.LoginRequest;
import com.paypilot.paypilotbackend.dto.RegisterRequest;
import com.paypilot.paypilotbackend.entity.User;
import com.paypilot.paypilotbackend.repository.UserRepository;
import com.paypilot.paypilotbackend.service.AuthService;
import com.paypilot.paypilotbackend.service.OtpService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final OtpService otpService;
    private final UserRepository userRepository;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.ok(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/send-otp")
    public ResponseEntity<?> sendOtp(@RequestBody Map<String, String> req) {
        String email = req.get("email");
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        List<String> channels = otpService.generateAndSendOtp(user);
        return ResponseEntity.ok(Map.of(
                "message", channels.isEmpty()
                        ? "OTP generated (configure Gmail/Telegram in application.properties for phone delivery)"
                        : "Real 2FA OTP sent via: " + String.join(" & ", channels),
                "channels", channels
        ));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<?> verifyOtp(@RequestBody Map<String, String> req) {
        String email = req.get("email");
        String otp = req.get("otp");
        if (otpService.verifyOtp(email, otp)) {
            return ResponseEntity.ok(Map.of("verified", true, "message", "OTP Verified Successfully"));
        }
        return ResponseEntity.badRequest().body(Map.of("verified", false, "message", "Invalid or Expired OTP"));
    }
}
