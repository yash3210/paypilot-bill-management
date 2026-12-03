package com.paypilot.paypilotbackend.repository;

import com.paypilot.paypilotbackend.entity.ScheduledPayment;
import com.paypilot.paypilotbackend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface ScheduledPaymentRepository extends JpaRepository<ScheduledPayment, Long> {
    List<ScheduledPayment> findByUserOrderByScheduledDateAsc(User user);
    List<ScheduledPayment> findByStatusAndScheduledDateLessThanEqual(String status, LocalDate date);
    List<ScheduledPayment> findByUserAndStatusAndScheduledDateLessThanEqual(User user, String status, LocalDate date);
}
