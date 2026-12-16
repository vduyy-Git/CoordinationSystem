package com.coordinationsystem.security;

import com.coordinationsystem.exception.UnAuthorizeException;
import com.coordinationsystem.model.User;
import com.coordinationsystem.repository.UserRepository;
import com.coordinationsystem.repository.UserRoleRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AppUserDetailsService implements UserDetailsService {
    private static final long CACHE_TTL_MS = 15_000L;

    private record CachedUser(UserDetails details, long expiresAt) {}

    private final UserRepository users;
    private final UserRoleRepository userRoles;
    private final Map<String, CachedUser> cache = new ConcurrentHashMap<>();

    public AppUserDetailsService(UserRepository users, UserRoleRepository userRoles) {
        this.users = users;
        this.userRoles = userRoles;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) {
        String key = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        long now = Instant.now().toEpochMilli();
        CachedUser cached = cache.get(key);
        if (cached != null && cached.expiresAt() > now) {
            return cached.details();
        }
        var assignedRoles = userRoles.findByUser_EmailIgnoreCase(email);
        User user = assignedRoles.isEmpty()
                ? users.findByEmailIgnoreCase(email)
                        .orElseThrow(() -> new UnAuthorizeException("Email hoặc mật khẩu không đúng"))
                : assignedRoles.get(0).getUser();
        var authorities = assignedRoles.stream()
                .map(userRole -> new SimpleGrantedAuthority("ROLE_" + userRole.getRole().getRoleName()))
                .toList();
        UserDetails details = org.springframework.security.core.userdetails.User.withUsername(user.getEmail())
                .password(user.getPassword())
                .authorities(authorities)
                .disabled(!"ACTIVE".equalsIgnoreCase(user.getStatus()))
                .build();
        cache.put(key, new CachedUser(details, now + CACHE_TTL_MS));
        return details;
    }
}
