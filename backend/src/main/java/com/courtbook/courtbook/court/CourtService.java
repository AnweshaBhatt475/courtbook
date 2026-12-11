package com.courtbook.courtbook.court;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.courtbook.courtbook.admin.PagedResponse;
import com.courtbook.courtbook.common.AppException;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

@Service
public class CourtService {

    private final CourtRepository courtRepository;
    private final UserRepository userRepository;

    public CourtService(CourtRepository courtRepository, UserRepository userRepository) {
        this.courtRepository = courtRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public OwnerCourtDto createCourt(UUID ownerId, CourtRequest request) {
        User owner = userRepository.findById(ownerId)
                .orElseThrow(() -> AppException.notFound("Owner not found"));

        if (owner.getStatus() != UserStatus.ACTIVE) {
            throw new AppException(
                    HttpStatus.FORBIDDEN,
                    "OWNER_NOT_APPROVED",
                    "Your account is waiting for admin approval");
        }

        Court court = new Court();
        court.setOwner(owner);
        applyFields(court, request);
        court.setActive(true);

        Court saved = courtRepository.save(court);
        return OwnerCourtDto.from(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<OwnerCourtDto> getMyCourts(UUID ownerId, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100));
        Page<OwnerCourtDto> dtoPage = courtRepository
                .findByOwnerIdOrderByCreatedAtDesc(ownerId, pageable)
                .map(OwnerCourtDto::from);
        return PagedResponse.from(dtoPage);
    }

    @Transactional(readOnly = true)
    public OwnerCourtDto getMyCourt(UUID ownerId, UUID courtId) {
        Court court = courtRepository.findByIdAndOwnerId(courtId, ownerId)
                .orElseThrow(() -> AppException.notFound("Court not found"));
        return OwnerCourtDto.from(court);
    }

    @Transactional
    public OwnerCourtDto updateMyCourt(UUID ownerId, UUID courtId, CourtRequest request) {
        Court court = courtRepository.findByIdAndOwnerId(courtId, ownerId)
                .orElseThrow(() -> AppException.notFound("Court not found"));

        applyFields(court, request);
        Court saved = courtRepository.save(court);
        return OwnerCourtDto.from(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<PublicCourtDto> getPublicCourts(String city, String sport, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 100));
        String normalizedCity = normalizeFilter(city);
        String normalizedSport = normalizeFilter(sport);

        Page<PublicCourtDto> courtsPage = courtRepository.findPublicCourts(
                UserStatus.ACTIVE,
                normalizedCity,
                normalizedSport,
                pageable);
        return PagedResponse.from(courtsPage);
    }

    @Transactional(readOnly = true)
    public PublicCourtDetailDto getPublicCourt(UUID courtId) {
        return courtRepository.findPublicCourtDetailById(courtId, UserStatus.ACTIVE)
                .orElseThrow(() -> AppException.notFound("Court not found"));
    }

    private static void applyFields(Court court, CourtRequest request) {
        court.setName(request.name().trim());
        court.setSport(request.sport().trim());
        court.setCity(request.city().trim());
        court.setAddress(trimToNull(request.address()));
        court.setDescription(trimToNull(request.description()));
        court.setImageUrl(trimToNull(request.imageUrl()));
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String normalizeFilter(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        return value.trim().toLowerCase();
    }
}
