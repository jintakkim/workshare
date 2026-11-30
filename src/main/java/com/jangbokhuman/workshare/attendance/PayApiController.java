package com.jangbokhuman.workshare.attendance;

import com.jangbokhuman.workshare.config.AuthenticatedUser;
import com.jangbokhuman.workshare.employee.EmployeeProfileService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;

@RestController
@RequestMapping("/api/pay")
@RequiredArgsConstructor
public class PayApiController {
    private final ServicePayService servicePayService;
    private final EmployeeProfileService employeeProfileService;

    // Without a month it shows the next payday, which is what staff usually come to check.
    @GetMapping
    public PayView getPay(
            @RequestParam(required = false) @DateTimeFormat(pattern = "uuuu-MM") YearMonth month,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        YearMonth nextPayMonth = servicePayService.getNextPayMonth();
        ServicePayService.Payslip payslip = servicePayService.getPayslip(user.getEmployeeId(), month == null ? nextPayMonth : month);
        return new PayView(payslip, nextPayMonth, payslip.hasPreviousMonth(), payslip.hasNextMonth(), payslip.isProrated());
    }

    @PutMapping("/transport-fee")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changeDailyTransportFee(@Valid @RequestBody TransportFeeRequest request, @AuthenticationPrincipal AuthenticatedUser user) {
        employeeProfileService.changeDailyTransportFee(user.getEmployeeId(), request.dailyTransportFee());
    }

    public record PayView(
            ServicePayService.Payslip payslip,
            YearMonth nextPayMonth,
            boolean hasPreviousMonth,
            boolean hasNextMonth,
            boolean prorated
    ) {}

    public record TransportFeeRequest(@NotNull Integer dailyTransportFee) {}
}
