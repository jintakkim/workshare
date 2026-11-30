package com.jangbokhuman.workshare.web;

import com.jangbokhuman.workshare.calendar.WorkTime;
import com.jangbokhuman.workshare.config.AuthenticatedUser;
import com.jangbokhuman.workshare.employee.EmployeePhoto;
import com.jangbokhuman.workshare.employee.EmployeePhotoRepository;
import com.jangbokhuman.workshare.employee.EmployeeProfileService;
import com.jangbokhuman.workshare.employee.ProfileMessageService;
import com.jangbokhuman.workshare.employee.RosterService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import lombok.RequiredArgsConstructor;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.lang.Nullable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.DigestUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/employees")
@RequiredArgsConstructor
public class EmployeeApiController {
    private final RosterService rosterService;
    private final EmployeeProfileService employeeProfileService;
    private final EmployeePhotoRepository employeePhotoRepository;
    private final ProfileMessageService profileMessageService;
    private final WorkTime workTime;

    @GetMapping
    public List<RosterService.EmployeeView> getEmployees() {
        LocalDate today = workTime.getToday();
        return rosterService.getEmployeeViews().stream()
                .filter(employee -> today.isBefore(employee.inactiveFrom()))
                .toList();
    }

    @GetMapping("/{id}")
    public Profile getProfile(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser auth) {
        RosterService.EmployeeView employee = rosterService.getEmployeeView(id);
        boolean ownProfile = id.equals(auth.getEmployeeId());
        return new Profile(
                employee,
                auth.isAdmin() || ownProfile,
                ownProfile,
                ownProfile && !employee.excludedByAdmin(),
                !auth.isAdmin() && !ownProfile,
                workTime.getToday()
        );
    }

    // Long-lived and keyed by version, so a new photo gets a new address instead of waiting for caches to expire.
    @GetMapping("/{id}/photo")
    public ResponseEntity<byte[]> getPhoto(
            @PathVariable Long id,
            @RequestParam(name = "v", required = false) Long version,
            WebRequest webRequest
    ) {
        Optional<EmployeePhoto> photo = employeePhotoRepository.findById(id);
        if (photo.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        byte[] image = photo.get().getImage();
        String etag = "\"" + DigestUtils.md5DigestAsHex(image) + "\"";
        CacheControl cacheControl = version == null
                ? CacheControl.noCache().cachePrivate()
                : CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable();
        if (webRequest.checkNotModified(etag)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).cacheControl(cacheControl).build();
        }
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).eTag(etag).cacheControl(cacheControl).body(image);
    }

    @PutMapping(path = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Profile savePhoto(
            @PathVariable Long id,
            @RequestParam MultipartFile photo,
            @AuthenticationPrincipal AuthenticatedUser auth
    ) {
        if (!auth.isAdmin() && !id.equals(auth.getEmployeeId())) {
            throw new AccessDeniedException("본인 또는 관리자만 사진을 변경할 수 있습니다.");
        }
        employeeProfileService.savePhoto(id, photo);
        return getProfile(id, auth);
    }

    @PutMapping("/{id}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(
            @PathVariable Long id,
            @Valid @RequestBody PasswordRequest request,
            @AuthenticationPrincipal AuthenticatedUser auth
    ) {
        if (!id.equals(auth.getEmployeeId())) {
            throw new AccessDeniedException("본인만 비밀번호를 변경할 수 있습니다.");
        }
        rosterService.changePassword(id, request.currentPassword(), request.newPassword(), request.confirmation());
    }

    @PutMapping("/{id}/service-period")
    public Profile changeServicePeriod(
            @PathVariable Long id,
            @RequestBody ServicePeriodRequest request,
            @AuthenticationPrincipal AuthenticatedUser auth
    ) {
        if (!id.equals(auth.getEmployeeId())) {
            throw new AccessDeniedException("본인만 복무 기간을 변경할 수 있습니다.");
        }
        employeeProfileService.changeServicePeriod(id, request.serviceStartDate(), request.serviceEndDate());
        return getProfile(id, auth);
    }

    @GetMapping("/{id}/messages")
    public List<ProfileMessageService.MessageView> getMessages(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser auth) {
        return profileMessageService.getMessages(id, auth.getEmployeeId(), auth.isAdmin());
    }

    @PostMapping("/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public List<ProfileMessageService.MessageView> createMessage(
            @PathVariable Long id,
            @Valid @RequestBody MessageRequest request,
            @AuthenticationPrincipal AuthenticatedUser auth
    ) {
        profileMessageService.create(id, auth.getEmployeeId(), request.content(), request.anonymous());
        return getMessages(id, auth);
    }

    @PutMapping("/{id}/messages/{messageId}")
    public List<ProfileMessageService.MessageView> changeMessage(
            @PathVariable Long id,
            @PathVariable Long messageId,
            @Valid @RequestBody MessageRequest request,
            @AuthenticationPrincipal AuthenticatedUser auth
    ) {
        profileMessageService.change(id, messageId, auth.getEmployeeId(), request.content(), request.anonymous());
        return getMessages(id, auth);
    }

    // An administrator may remove any message; staff only their own.
    @DeleteMapping("/{id}/messages/{messageId}")
    public List<ProfileMessageService.MessageView> deleteMessage(
            @PathVariable Long id,
            @PathVariable Long messageId,
            @AuthenticationPrincipal AuthenticatedUser auth
    ) {
        if (auth.isAdmin()) {
            profileMessageService.deleteByAdmin(id, messageId);
        } else {
            profileMessageService.delete(id, messageId, auth.getEmployeeId());
        }
        return getMessages(id, auth);
    }

    public record Profile(
            RosterService.EmployeeView employee,
            boolean canEditPhoto,
            boolean canChangePassword,
            boolean canChangeServicePeriod,
            boolean canWriteMessage,
            LocalDate today
    ) {}

    public record PasswordRequest(@NotBlank String currentPassword, @NotBlank String newPassword, @NotBlank String confirmation) {}

    public record ServicePeriodRequest(@Nullable LocalDate serviceStartDate, @Nullable LocalDate serviceEndDate) {}

    public record MessageRequest(@NotNull String content, boolean anonymous) {}
}
