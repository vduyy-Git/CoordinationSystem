package com.coordinationsystem.controller;

import com.coordinationsystem.dtorequest.RegisterRequest;
import com.coordinationsystem.dtoresponse.ApiResponse;
import com.coordinationsystem.dtoresponse.AuthResponse;
import com.coordinationsystem.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import com.fasterxml.jackson.annotation.JsonAlias;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@Validated
public class AuthController {
    private final AuthService service;

    public AuthController(AuthService service) { this.service = service; }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo tài khoản thành công", service.register(request)));
    }

    @PostMapping("/login")
    public ApiResponse<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.success("Đăng nhập thành công", service.login(request.identifier(), request.password()));
    }

    @GetMapping("/google-config")
    public ApiResponse<GoogleConfigResponse> googleConfig() {
        String clientId = service.getGoogleClientId();
        return ApiResponse.success("Cấu hình Google Sign-In",
                new GoogleConfigResponse(clientId != null && !clientId.isBlank(), clientId == null ? "" : clientId));
    }

    @PostMapping("/google")
    public ApiResponse<AuthResponse> googleLogin(@RequestBody GoogleLoginRequest request) {
        return ApiResponse.success("Đăng nhập Google thành công",
                service.loginWithGoogle(request.credential(), request.accessToken()));
    }

    @PostMapping("/forgot-password")
    public ApiResponse<Void> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        service.resetPassword(request.identifier(), request.verificationContact(), request.newPassword());
        return ApiResponse.success("Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");
    }

    @GetMapping("/me")
    public ApiResponse<AuthResponse> me(Authentication authentication) {
        return ApiResponse.success("Lấy tài khoản thành công", service.currentUser(authentication.getName()));
    }

    public record LoginRequest(@JsonAlias("email") @NotBlank String identifier, @NotBlank String password) { }
    public record GoogleLoginRequest(String credential, String accessToken) { }
    public record GoogleConfigResponse(boolean enabled, String clientId) { }
    public record ForgotPasswordRequest(@NotBlank String identifier, @NotBlank String verificationContact,
                                        @NotBlank @jakarta.validation.constraints.Size(min = 8, max = 72) String newPassword) { }
}
