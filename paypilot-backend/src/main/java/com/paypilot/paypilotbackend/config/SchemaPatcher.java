package com.paypilot.paypilotbackend.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class SchemaPatcher implements CommandLineRunner {

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) {
        try {
            jdbcTemplate.execute("ALTER TABLE bills ADD COLUMN IF NOT EXISTS recurring boolean NOT NULL DEFAULT false");
            jdbcTemplate.execute("ALTER TABLE bills DROP CONSTRAINT IF EXISTS bills_category_check");
            jdbcTemplate.execute("ALTER TABLE bills DROP CONSTRAINT IF EXISTS bills_status_check");
            jdbcTemplate.execute("ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_category_check");
            jdbcTemplate.execute("ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_payment_method_check");
        } catch (Exception ignored) {
        }
    }
}
