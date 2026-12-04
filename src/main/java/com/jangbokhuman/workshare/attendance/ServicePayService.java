package com.jangbokhuman.workshare.attendance;

import com.jangbokhuman.workshare.calendar.BusinessCalendar;
import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.common.BusinessException;
import com.jangbokhuman.workshare.common.ErrorCode;
import com.jangbokhuman.workshare.employee.Employee;
import com.jangbokhuman.workshare.employee.EmployeeRepository;
import com.jangbokhuman.workshare.employee.ServicePaySettings;
import com.jangbokhuman.workshare.employee.ServiceRank;
import com.jangbokhuman.workshare.employee.ServiceStatus;

import lombok.RequiredArgsConstructor;

import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class ServicePayService {
    private static final int PAYDAY = 10;
    private static final int PAID_SICK_LEAVE_DAYS = 30;

    private final EmployeeRepository employeeRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final BusinessCalendar businessCalendar;
    private final ServicePaySettings servicePaySettings;
    private final WorkTime workTime;

    public YearMonth getNextPayMonth() {
        LocalDate today = workTime.getToday();
        YearMonth thisMonth = YearMonth.from(today);
        return today.getDayOfMonth() <= PAYDAY ? thisMonth : thisMonth.plusMonths(1);
    }

    public Payslip getPayslip(Long employeeId, YearMonth payMonth) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "직원이 없습니다."));
        YearMonth workMonth = payMonth.minusMonths(1);
        LocalDate serviceEndDate = employee.getInactiveFrom().minusDays(1);
        LocalDate from = getLaterDate(workMonth.atDay(1), employee.getActiveFrom());
        LocalDate to = getEarlierDate(workMonth.atEndOfMonth(), serviceEndDate);
        YearMonth firstPayMonth = YearMonth.from(employee.getActiveFrom()).plusMonths(1);
        YearMonth lastPayMonth = YearMonth.from(serviceEndDate).plusMonths(1);
        if (from.isAfter(to)) {
            return Payslip.createEmpty(payMonth, workMonth, firstPayMonth, lastPayMonth, employee.getDailyTransportFee(), servicePaySettings.dailyMeal());
        }
        Map<LocalDate, DayAttendance> attendanceByDate = leaveRequestRepository.findByEmployeeIdAndWorkDateBetween(employeeId, employee.getActiveFrom(), to).stream()
                .collect(Collectors.toMap(LeaveRequest::getWorkDate, LeaveRequest::getDayAttendance));
        int serviceMonth = ServiceStatus.getServiceMonth(employee.getActiveFrom(), from);
        ServiceRank rank = ServiceRank.findByServiceMonth(serviceMonth);
        int monthlyPay = servicePaySettings.getMonthlyPay(rank);
        int servedDays = (int) from.datesUntil(to.plusDays(1)).count();
        int unpaidSickDays = countUnpaidSickDays(attendanceByDate, from);
        long salary = (long) monthlyPay * (servedDays - unpaidSickDays) / workMonth.lengthOfMonth();
        Set<LocalDate> workingDays = businessCalendar.findWorkingDays(from, to);
        List<DayOff> daysOff = findDaysOff(workingDays, attendanceByDate);
        int transportDays = (int) workingDays.stream()
                .filter(date -> attendanceByDate.getOrDefault(date, DayAttendance.WORK).isTransportPaid())
                .count();
        int mealDays = (int) workingDays.stream()
                .filter(date -> attendanceByDate.getOrDefault(date, DayAttendance.WORK).isMealPaid())
                .count();
        long transportTotal = (long) transportDays * employee.getDailyTransportFee();
        long mealTotal = (long) mealDays * servicePaySettings.dailyMeal();
        return new Payslip(
                payMonth,
                payMonth.atDay(PAYDAY),
                workMonth,
                firstPayMonth,
                lastPayMonth,
                true,
                rank.getLabel() + " " + rank.getPayGrade(serviceMonth) + "호봉",
                monthlyPay,
                servedDays,
                workMonth.lengthOfMonth(),
                unpaidSickDays,
                salary,
                transportDays,
                employee.getDailyTransportFee(),
                transportTotal,
                mealDays,
                servicePaySettings.dailyMeal(),
                mealTotal,
                salary + transportTotal + mealTotal,
                daysOff,
                to.isAfter(workTime.getToday())
        );
    }

    // Sick leave taken by the hour counts toward the 30 paid days, but only a whole sick day past them is unpaid.
    private int countUnpaidSickDays(Map<LocalDate, DayAttendance> attendanceByDate, LocalDate workMonthStart) {
        List<Map.Entry<LocalDate, DayAttendance>> sickDays = attendanceByDate.entrySet().stream()
                .filter(entry -> entry.getValue().getSickLeaveDays() > 0)
                .sorted(Map.Entry.comparingByKey())
                .toList();
        double usedDays = 0;
        int unpaidDays = 0;
        for (Map.Entry<LocalDate, DayAttendance> sickDay : sickDays) {
            usedDays += sickDay.getValue().getSickLeaveDays();
            if (usedDays > PAID_SICK_LEAVE_DAYS && !sickDay.getValue().isHourly() && !sickDay.getKey().isBefore(workMonthStart)) {
                unpaidDays++;
            }
        }
        return unpaidDays;
    }

    private List<DayOff> findDaysOff(Set<LocalDate> workingDays, Map<LocalDate, DayAttendance> attendanceByDate) {
        return workingDays.stream()
                .filter(date -> !attendanceByDate.getOrDefault(date, DayAttendance.WORK).equals(DayAttendance.WORK))
                .sorted(Comparator.naturalOrder())
                .map(date -> DayOff.from(date, attendanceByDate.get(date)))
                .toList();
    }

    private static LocalDate getLaterDate(LocalDate first, LocalDate second) {
        return first.isAfter(second) ? first : second;
    }

    private static LocalDate getEarlierDate(LocalDate first, LocalDate second) {
        return first.isBefore(second) ? first : second;
    }

    public record DayOff(
            LocalDate date,
            Attendance attendance,
            @Nullable LocalTime leaveStart,
            @Nullable LocalTime leaveEnd,
            String effect
    ) {
        static DayOff from(LocalDate date, DayAttendance dayAttendance) {
            return new DayOff(
                    date,
                    dayAttendance.attendance(),
                    dayAttendance.leaveStart(),
                    dayAttendance.leaveEnd(),
                    describeEffect(dayAttendance)
            );
        }

        private static String describeEffect(DayAttendance dayAttendance) {
            if (!dayAttendance.isTransportPaid()) {
                return "교통비·식비 제외";
            }
            return dayAttendance.isMealPaid() ? "모두 지급" : "식비 제외";
        }
    }

    public record Payslip(
            YearMonth payMonth,
            LocalDate payday,
            YearMonth workMonth,
            YearMonth firstPayMonth,
            YearMonth lastPayMonth,
            boolean inService,
            @Nullable String rankLabel,
            int monthlyPay,
            int servedDays,
            int daysInMonth,
            int unpaidSickDays,
            long salary,
            int transportDays,
            int dailyTransportFee,
            long transportTotal,
            int mealDays,
            int dailyMeal,
            long mealTotal,
            long total,
            List<DayOff> daysOff,
            boolean includesFutureDays
    ) {
        static Payslip createEmpty(
                YearMonth payMonth,
                YearMonth workMonth,
                YearMonth firstPayMonth,
                YearMonth lastPayMonth,
                int dailyTransportFee,
                int dailyMeal
        ) {
            return new Payslip(
                    payMonth,
                    payMonth.atDay(PAYDAY),
                    workMonth,
                    firstPayMonth,
                    lastPayMonth,
                    false,
                    null,
                    0,
                    0,
                    workMonth.lengthOfMonth(),
                    0,
                    0,
                    0,
                    dailyTransportFee,
                    0,
                    0,
                    dailyMeal,
                    0,
                    0,
                    List.of(),
                    false
            );
        }

        public boolean isProrated() {
            return inService && servedDays < daysInMonth;
        }

        public boolean hasPreviousMonth() {
            return payMonth.isAfter(firstPayMonth);
        }

        public boolean hasNextMonth() {
            return payMonth.isBefore(lastPayMonth);
        }
    }
}
