package com.courtbook.courtbook.admin;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.courtbook.courtbook.court.Court;
import com.courtbook.courtbook.court.CourtRepository;
import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserRepository;
import com.courtbook.courtbook.user.UserStatus;

@Component
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private record OwnerSeed(String name, String email, String phone, UserStatus status) {
    }

    private record CourtSeed(String ownerEmail, String name, String sport, String city, String address, boolean active) {
    }

    private static final List<OwnerSeed> OWNER_SEEDS = List.of(
            new OwnerSeed("Rohan Sharma", "rohan.sharma@arenaone.in", "+91 98765 43210", UserStatus.PENDING),
            new OwnerSeed("Meera Nair", "meera@smashclub.in", "+91 98450 11223", UserStatus.PENDING),
            new OwnerSeed("Arjun Deshmukh", "arjun@turfhub.co.in", "+91 97654 88901", UserStatus.PENDING),
            new OwnerSeed("Priya Krishnan", "priya@acecourts.in", "+91 99001 77432", UserStatus.PENDING),
            new OwnerSeed("Vikram Patel", "vikram.patel@sportzone.in", "+91 98250 33445", UserStatus.ACTIVE),
            new OwnerSeed("Ananya Verma", "ananya@greenfieldcourts.in", "+91 98111 66554", UserStatus.ACTIVE),
            new OwnerSeed("Karthik Reddy", "karthik@hydplay.in", "+91 99490 55221", UserStatus.ACTIVE),
            new OwnerSeed("Sneha Kulkarni", "sneha@puneplaygrounds.com", "+91 98220 44119", UserStatus.ACTIVE),
            new OwnerSeed("Siddharth Rao", "siddharth@cityrackets.in", "+91 97310 22334", UserStatus.BLOCKED),
            new OwnerSeed("Neha Malhotra", "neha@northstararena.in", "+91 98104 55667", UserStatus.BLOCKED)
    );

    private static final List<CourtSeed> COURT_SEEDS = List.of(
            new CourtSeed("vikram.patel@sportzone.in", "SportZone Badminton Hall A", "Badminton", "Ahmedabad", "SG Highway, Ahmedabad", true),
            new CourtSeed("vikram.patel@sportzone.in", "SportZone Pickleball Deck", "Pickleball", "Ahmedabad", "Sindhu Bhavan Road, Ahmedabad", true),
            new CourtSeed("ananya@greenfieldcourts.in", "Greenfield Box Cricket Turf", "Box Cricket", "Gurugram", "Sector 29, Gurugram", true),
            new CourtSeed("ananya@greenfieldcourts.in", "Greenfield Clay Tennis Court", "Tennis", "Gurugram", "DLF Phase 4, Gurugram", false),
            new CourtSeed("karthik@hydplay.in", "HydPlay Indoor Arena 1", "Badminton", "Hyderabad", "Madhapur, Hyderabad", true),
            new CourtSeed("karthik@hydplay.in", "HydPlay 7v7 Football Turf", "Football", "Hyderabad", "Gachibowli, Hyderabad", true),
            new CourtSeed("sneha@puneplaygrounds.com", "Pune Playgrounds Hoops Court", "Basketball", "Pune", "Baner Road, Pune", true),
            new CourtSeed("rohan.sharma@arenaone.in", "ArenaOne Smash Court", "Badminton", "Bengaluru", "Indiranagar, Bengaluru", true),
            new CourtSeed("siddharth@cityrackets.in", "City Rackets Squash Suite", "Squash", "Bengaluru", "Koramangala, Bengaluru", false),
            new CourtSeed("neha@northstararena.in", "NorthStar Padel Court", "Padel", "New Delhi", "Vasant Kunj, New Delhi", false)
    );

    private final UserRepository userRepository;
    private final CourtRepository courtRepository;
    private final PasswordEncoder passwordEncoder;

    public DemoDataSeeder(UserRepository userRepository,
                          CourtRepository courtRepository,
                          PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.courtRepository = courtRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String encodedDemoPassword = passwordEncoder.encode("Owner@12345");
        Map<String, User> ownersByEmail = new HashMap<>();
        int createdOwners = 0;

        for (OwnerSeed seed : OWNER_SEEDS) {
            User owner = userRepository.findByEmailIgnoreCase(seed.email()).orElse(null);
            if (owner == null) {
                owner = new User();
                owner.setName(seed.name());
                owner.setEmail(seed.email().toLowerCase());
                owner.setPhone(seed.phone());
                owner.setPasswordHash(encodedDemoPassword);
                owner.setRole(Role.OWNER);
                owner.setStatus(seed.status());
                owner = userRepository.save(owner);
                createdOwners++;
            }
            ownersByEmail.put(seed.email().toLowerCase(), owner);
        }

        int createdCourts = 0;
        for (CourtSeed seed : COURT_SEEDS) {
            User owner = ownersByEmail.get(seed.ownerEmail().toLowerCase());
            if (owner == null) {
                continue;
            }
            if (courtRepository.existsByNameIgnoreCaseAndOwnerId(seed.name(), owner.getId())) {
                continue;
            }
            Court court = new Court();
            court.setOwner(owner);
            court.setName(seed.name());
            court.setSport(seed.sport());
            court.setCity(seed.city());
            court.setAddress(seed.address());
            court.setActive(seed.active());
            courtRepository.save(court);
            createdCourts++;
        }

        if (createdOwners > 0 || createdCourts > 0) {
            log.info("Seeded {} demo owners and {} demo courts", createdOwners, createdCourts);
        } else {
            log.info("Demo owners and courts already exist, skipping seed");
        }
    }
}
