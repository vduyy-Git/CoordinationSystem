package com.coordinationsystem.service;

import com.coordinationsystem.dtorequest.RegisterRequest;
import com.coordinationsystem.dtoresponse.AuthResponse;
import com.coordinationsystem.exception.BadRequestException;
import com.coordinationsystem.exception.ConflictException;
import com.coordinationsystem.exception.NotFoundException;
import com.coordinationsystem.exception.UnAuthorizeException;
import com.coordinationsystem.model.User;
import com.coordinationsystem.model.UserRole;
import com.coordinationsystem.repository.RoleRepository;
import com.coordinationsystem.repository.UserRepository;
import com.coordinationsystem.repository.UserRoleRepository;
import com.coordinationsystem.security.TokenService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.UUID;
import java.security.MessageDigest;

@Service
public class AuthService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    private final JsonMapper jsonMapper;
    private final String googleClientId;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public AuthService(UserRepository users, RoleRepository roles, UserRoleRepository userRoles,
                       PasswordEncoder passwordEncoder, TokenService tokens, JsonMapper jsonMapper,
                       @Value("${app.google.client-id:}") String googleClientId) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
        this.jsonMapper = jsonMapper;
        this.googleClientId = googleClientId == null ? "" : googleClientId.trim();
    }

    public String getGoogleClientId() {
        return googleClientId;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email;
        if (request.email() == null || request.email().isBlank()) {
            String identity = request.citizenId() == null || request.citizenId().isBlank()
                    ? request.phone() : request.citizenId();
            if (identity == null || identity.isBlank())
                throw new com.coordinationsystem.exception.BadRequestException("Cần email hoặc số điện thoại/CCCD để đăng ký");
            String safeIdentity = identity.replaceAll("[^A-Za-z0-9]", "").toLowerCase(Locale.ROOT);
            email = "citizen-" + safeIdentity + "@coordination.local";
        } else email = request.email().trim().toLowerCase(Locale.ROOT);
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new com.coordinationsystem.exception.BadRequestException("Mật khẩu không được vượt quá 72 byte UTF-8");
        }
        if (users.existsByEmailIgnoreCase(email)) throw new ConflictException("Email đã được sử dụng");
        if (request.phone() != null && !request.phone().isBlank() && users.existsByPhone(request.phone().trim()))
            throw new ConflictException("Số điện thoại đã được sử dụng");
        if (request.citizenId() != null && !request.citizenId().isBlank() && users.existsByCitizenId(request.citizenId().trim()))
            throw new ConflictException("CCCD đã được sử dụng");
        var role = roles.findByRoleNameIgnoreCase("USER")
                .orElseThrow(() -> new NotFoundException("Chưa khởi tạo vai trò USER trong cơ sở dữ liệu"));
        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setPhone(request.phone() == null ? null : request.phone().trim());
        user.setCitizenId(request.citizenId() == null || request.citizenId().isBlank() ? null : request.citizenId().trim());
        user.setBirthDate(request.birthDate());
        user.setAddress(request.address());
        user.setWard(request.ward());
        user.setBeneficiaryGroup(request.beneficiaryGroup());
        user.setSituationDescription(request.situationDescription());
        user.setStatus("ACTIVE");
        user = users.save(user);
        UserRole userRole = new UserRole();
        userRole.setUser(user);
        userRole.setRole(role);
        userRoles.save(userRole);
        return response(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(String identifier, String password) {
        String login = identifier.trim();
        User user = users.findByEmailIgnoreCase(login)
                .or(() -> users.findByPhone(login))
                .or(() -> users.findByCitizenId(login))
                .orElseThrow(() -> new UnAuthorizeException("Email hoặc mật khẩu không đúng"));
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new UnAuthorizeException("Email hoặc mật khẩu không đúng");
        }
        boolean matches = passwordEncoder.matches(password, user.getPassword());
        if (!matches && !user.getPassword().startsWith("$2")
                && MessageDigest.isEqual(user.getPassword().getBytes(StandardCharsets.UTF_8), password.getBytes(StandardCharsets.UTF_8))) {
            user.setPassword(passwordEncoder.encode(password));
            users.save(user);
            matches = true;
        }
        if (!"ACTIVE".equalsIgnoreCase(user.getStatus()) || !matches) {
            throw new UnAuthorizeException("Email hoặc mật khẩu không đúng");
        }
        return response(user);
    }

    @Transactional
    public AuthResponse loginWithGoogle(String credential, String accessToken) {
        if (googleClientId.isEmpty()) {
            throw new BadRequestException("Hệ thống chưa cấu hình Google Client ID (app.google.client-id)");
        }
        GoogleUserInfo info;
        if (credential != null && !credential.isBlank()) {
            info = verifyGoogleIdToken(credential.trim());
        } else if (accessToken != null && !accessToken.isBlank()) {
            info = verifyGoogleAccessToken(accessToken.trim());
        } else {
            throw new BadRequestException("Thiếu mã xác thực Google");
        }

        if (info.email() == null || info.email().isBlank()) {
            throw new UnAuthorizeException("Không lấy được email từ tài khoản Google");
        }
        if (!info.emailVerified()) {
            throw new UnAuthorizeException("Email Google chưa được xác minh");
        }

        String normalizedEmail = info.email().trim().toLowerCase(Locale.ROOT);
        User user = users.findByEmailIgnoreCase(normalizedEmail).orElse(null);
        if (user != null) {
            if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
                throw new UnAuthorizeException("Tài khoản đang bị khóa hoặc ngừng hoạt động. Vui lòng liên hệ Quản trị viên.");
            }
            if ((user.getAvatar() == null || user.getAvatar().isBlank())
                    && info.picture() != null && !info.picture().isBlank() && info.picture().length() <= 500) {
                user.setAvatar(info.picture());
                user.setUpdatedAt(java.time.LocalDateTime.now());
                users.save(user);
            }
            return response(user);
        }

        var role = roles.findByRoleNameIgnoreCase("USER")
                .orElseThrow(() -> new NotFoundException("Chưa khởi tạo vai trò USER trong cơ sở dữ liệu"));
        String fallbackName = normalizedEmail.contains("@")
                ? normalizedEmail.substring(0, normalizedEmail.indexOf('@'))
                : normalizedEmail;
        String displayName = (info.name() != null && !info.name().isBlank()) ? info.name().trim() : fallbackName;
        if (displayName.length() > 150) displayName = displayName.substring(0, 150);

        User created = new User();
        created.setFullName(displayName);
        created.setEmail(normalizedEmail);
        created.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
        if (info.picture() != null && !info.picture().isBlank() && info.picture().length() <= 500) {
            created.setAvatar(info.picture());
        }
        created.setStatus("ACTIVE");
        created = users.save(created);

        UserRole userRole = new UserRole();
        userRole.setUser(created);
        userRole.setRole(role);
        userRoles.save(userRole);
        return response(created);
    }

    private GoogleUserInfo verifyGoogleIdToken(String idToken) {
        try {
            String url = "https://oauth2.googleapis.com/tokeninfo?id_token="
                    + URLEncoder.encode(idToken, StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (res.statusCode() != 200) {
                throw new UnAuthorizeException("Xác thực Google thất bại");
            }
            JsonNode root = jsonMapper.readTree(res.body());
            String aud = root.path("aud").asText("");
            if (!googleClientId.equals(aud)) {
                throw new UnAuthorizeException("Token Google không khớp với ứng dụng");
            }
            String email = root.path("email").asText("");
            boolean verified = "true".equalsIgnoreCase(root.path("email_verified").asText(""))
                    || root.path("email_verified").asBoolean(false);
            String name = root.path("name").asText("");
            String picture = root.path("picture").asText("");
            return new GoogleUserInfo(email, verified, name, picture);
        } catch (UnAuthorizeException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new UnAuthorizeException("Không thể kết nối xác thực với Google");
        }
    }

    private GoogleUserInfo verifyGoogleAccessToken(String accessToken) {
        try {
            String infoUrl = "https://oauth2.googleapis.com/tokeninfo?access_token="
                    + URLEncoder.encode(accessToken, StandardCharsets.UTF_8);
            HttpRequest infoReq = HttpRequest.newBuilder(URI.create(infoUrl))
                    .timeout(Duration.ofSeconds(10))
                    .GET()
                    .build();
            HttpResponse<String> infoRes = httpClient.send(infoReq, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (infoRes.statusCode() != 200) {
                throw new UnAuthorizeException("Phiên Google không hợp lệ hoặc đã hết hạn");
            }
            JsonNode infoRoot = jsonMapper.readTree(infoRes.body());
            String aud = infoRoot.path("aud").asText("");
            String azp = infoRoot.path("azp").asText("");
            if (!googleClientId.equals(aud) && !googleClientId.equals(azp)) {
                throw new UnAuthorizeException("Token Google không thuộc ứng dụng này");
            }

            HttpRequest userReq = HttpRequest.newBuilder(URI.create("https://www.googleapis.com/oauth2/v3/userinfo"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + accessToken)
                    .GET()
                    .build();
            HttpResponse<String> userRes = httpClient.send(userReq, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (userRes.statusCode() != 200) {
                throw new UnAuthorizeException("Không lấy được thông tin tài khoản Google");
            }
            JsonNode userRoot = jsonMapper.readTree(userRes.body());
            String email = userRoot.path("email").asText("");
            boolean verified = userRoot.path("email_verified").asBoolean(false)
                    || "true".equalsIgnoreCase(userRoot.path("email_verified").asText(""));
            String name = userRoot.path("name").asText("");
            String picture = userRoot.path("picture").asText("");
            return new GoogleUserInfo(email, verified, name, picture);
        } catch (UnAuthorizeException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new UnAuthorizeException("Không thể kết nối xác thực với Google");
        }
    }

    private record GoogleUserInfo(String email, boolean emailVerified, String name, String picture) { }

    @Transactional
    public void resetPassword(String identifier, String verificationContact, String newPassword) {
        String login = identifier.trim();
        String verify = verificationContact.trim();
        User user = users.findByEmailIgnoreCase(login)
                .or(() -> users.findByPhone(login))
                .or(() -> users.findByCitizenId(login))
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản khớp với thông tin đã nhập"));
        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new com.coordinationsystem.exception.ConflictException("Tài khoản đang bị khóa hoặc ngừng hoạt động. Vui lòng liên hệ Quản trị viên.");
        }
        boolean matchedSecondary = false;
        if (!login.equalsIgnoreCase(user.getEmail()) && verify.equalsIgnoreCase(user.getEmail())) {
            matchedSecondary = true;
        }
        if (user.getPhone() != null && !user.getPhone().isBlank() && !login.equals(user.getPhone())
                && verify.equals(user.getPhone().trim())) {
            matchedSecondary = true;
        }
        if (user.getCitizenId() != null && !user.getCitizenId().isBlank() && !login.equals(user.getCitizenId())
                && verify.equals(user.getCitizenId().trim())) {
            matchedSecondary = true;
        }
        if (!matchedSecondary) {
            throw new com.coordinationsystem.exception.BadRequestException(
                    "Thông tin xác minh (SĐT, CCCD hoặc Email thứ hai) không khớp với hồ sơ tài khoản");
        }
        if (newPassword.length() < 8 || newPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new com.coordinationsystem.exception.BadRequestException("Mật khẩu mới phải từ 8 ký tự và không vượt quá 72 byte");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(java.time.LocalDateTime.now());
        users.save(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse currentUser(String email) {
        User user = users.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));
        return response(user);
    }

    private AuthResponse response(User user) {
        var roleNames = userRoles.findByUser_Id(user.getId()).stream()
                .map(ur -> ur.getRole().getRoleName()).toList();
        return new AuthResponse(tokens.create(user.getEmail()), "Bearer", tokens.expiresInSeconds(),
                user.getId(), user.getFullName(), user.getEmail(), roleNames);
    }
}
