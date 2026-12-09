package com.coordinationsystem.controller;

import com.coordinationsystem.dtoresponse.ApiResponse;
import com.coordinationsystem.dtoresponse.InventorySummaryResponse;
import com.coordinationsystem.service.AssistanceRequestService;
import com.coordinationsystem.service.InventoryService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class InventoryController {
    private final InventoryService service;
    private final AssistanceRequestService requestService;
    public InventoryController(InventoryService service, AssistanceRequestService requestService) {
        this.service = service;
        this.requestService = requestService;
    }
    @GetMapping("/api/inventory/summary")
    public ApiResponse<List<InventorySummaryResponse>> summary() {
        requestService.expireOverduePickups();
        return ApiResponse.success("Tồn kho khả dụng", service.summary());
    }
}
