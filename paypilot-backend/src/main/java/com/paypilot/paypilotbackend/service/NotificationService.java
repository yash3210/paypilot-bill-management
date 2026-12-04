package com.paypilot.paypilotbackend.service;

import com.paypilot.paypilotbackend.entity.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

@Service
public class NotificationService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailFrom;

    @Value("${telegram.bot.token:}")
    private String telegramBotToken;

    @Value("${telegram.default.chat-id:}")
    private String defaultChatId;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    public List<String> sendAlert(User user, String subject, String messageBody) {
        List<String> deliveredChannels = new ArrayList<>();

        // 1. Send Real Gmail Email if configured
        if (mailSender != null && mailFrom != null && !mailFrom.isBlank() && !mailFrom.contains("YOUR_GMAIL")) {
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                msg.setFrom(mailFrom);
                msg.setTo(user.getEmail());
                msg.setSubject(subject);
                msg.setText(messageBody);
                mailSender.send(msg);
                deliveredChannels.add("Email (" + user.getEmail() + ")");
                System.out.println("[GMAIL SENT] To: " + user.getEmail() + " | Subject: " + subject);
            } catch (Exception e) {
                System.err.println("[GMAIL ERROR] " + e.getMessage());
            }
        }

        // 2. Send Real Telegram Message if configured
        String chatId = (user.getTelegramChatId() != null && !user.getTelegramChatId().isBlank())
                ? user.getTelegramChatId().trim()
                : defaultChatId;

        if (telegramBotToken != null && !telegramBotToken.isBlank() && !telegramBotToken.contains("YOUR_TELEGRAM")
                && chatId != null && !chatId.isBlank() && !chatId.contains("YOUR_TELEGRAM")) {
            try {
                String fullText = "🏦 *PayPilot BFSI Alert*\n*" + subject + "*\n\n" + messageBody;
                String encodedText = URLEncoder.encode(fullText, StandardCharsets.UTF_8);
                String url = "https://api.telegram.org/bot" + telegramBotToken.trim()
                        + "/sendMessage?chat_id=" + chatId.trim()
                        + "&text=" + encodedText
                        + "&parse_mode=Markdown";
                HttpRequest req = HttpRequest.newBuilder().uri(URI.create(url)).GET().build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200) {
                    deliveredChannels.add("Telegram Phone Alert");
                    System.out.println("[TELEGRAM SENT] ChatId: " + chatId);
                } else {
                    System.err.println("[TELEGRAM API ERROR] " + resp.body());
                }
            } catch (Exception e) {
                System.err.println("[TELEGRAM ERROR] " + e.getMessage());
            }
        }

        if (deliveredChannels.isEmpty()) {
            System.out.println("[DEV FALLBACK LOG] " + subject + " -> " + messageBody);
        }
        return deliveredChannels;
    }
}
