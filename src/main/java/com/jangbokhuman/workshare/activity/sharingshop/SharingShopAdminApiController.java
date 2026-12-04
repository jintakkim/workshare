package com.jangbokhuman.workshare.activity.sharingshop;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/admin/sharing-shop/days")
@RequiredArgsConstructor
public class SharingShopAdminApiController {
    private final SharingShopShiftChangeService sharingShopShiftChangeService;

    @GetMapping("/{date}")
    public SharingShopShiftChangeService.ShiftEditor getShifts(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return sharingShopShiftChangeService.getEditor(date);
    }

    @PutMapping("/{date}")
    public SharingShopShiftChangeService.ShiftEditor saveShifts(
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody ShiftChange request
    ) {
        sharingShopShiftChangeService.changeShifts(date, request.morning(), request.evening());
        return sharingShopShiftChangeService.getEditor(date);
    }

    public record ShiftChange(@NotNull List<@NotNull Long> morning, @NotNull List<@NotNull Long> evening) {}
}
