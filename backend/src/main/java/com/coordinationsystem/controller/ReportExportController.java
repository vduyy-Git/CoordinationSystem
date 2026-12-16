package com.coordinationsystem.controller;

import com.coordinationsystem.exception.BadRequestException;
import com.coordinationsystem.repository.AllocationRepository;
import com.coordinationsystem.repository.AssistanceRequestRepository;
import com.coordinationsystem.repository.DonationRepository;
import com.coordinationsystem.repository.ItemRepository;
import com.coordinationsystem.repository.RequestItemRepository;
import com.coordinationsystem.repository.ServiceRegistrationRepository;
import com.coordinationsystem.repository.SocialServiceRepository;
import com.coordinationsystem.repository.UserRepository;
import com.coordinationsystem.service.InventoryService;
import com.coordinationsystem.service.SystemAnalyticsService;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ReportExportController {
    private final AssistanceRequestRepository requests;
    private final RequestItemRepository requestItems;
    private final DonationRepository donations;
    private final AllocationRepository allocations;
    private final UserRepository users;
    private final ItemRepository items;
    private final SocialServiceRepository socialServices;
    private final ServiceRegistrationRepository serviceRegistrations;
    private final InventoryService inventory;
    private final SystemAnalyticsService analytics;

    public ReportExportController(AssistanceRequestRepository requests, RequestItemRepository requestItems,
                                  DonationRepository donations, AllocationRepository allocations,
                                  UserRepository users, ItemRepository items,
                                  SocialServiceRepository socialServices, ServiceRegistrationRepository serviceRegistrations,
                                  InventoryService inventory, SystemAnalyticsService analytics) {
        this.requests = requests; this.requestItems = requestItems;
        this.donations = donations; this.allocations = allocations;
        this.users = users; this.items = items;
        this.socialServices = socialServices; this.serviceRegistrations = serviceRegistrations;
        this.inventory = inventory; this.analytics = analytics;
    }

    private record ExportTable(String title, List<String> headers, List<List<String>> rows) {}

    @GetMapping("/api/reports/export")
    @PreAuthorize("hasAnyRole('ADMIN','COORDINATOR')")
    public ResponseEntity<Object> export(@RequestParam String dataset, @RequestParam(defaultValue = "csv") String format) {
        String fmt = format.toLowerCase();
        if (!fmt.equals("csv") && !fmt.equals("doc") && !fmt.equals("json")) {
            throw new BadRequestException("Chỉ hỗ trợ định dạng csv, doc hoặc json");
        }

        ExportTable table = buildTable(dataset.toLowerCase());

        if (fmt.equals("json")) {
            return ResponseEntity.ok(Map.of(
                    "title", table.title(),
                    "headers", table.headers(),
                    "rows", table.rows()
            ));
        }

        if (fmt.equals("doc")) {
            String html = buildWordHtml(table);
            byte[] docBytes = ("\uFEFF" + html).getBytes(StandardCharsets.UTF_8);
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType("application/msword; charset=UTF-8"))
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=coordination-" + dataset.toLowerCase() + ".doc")
                    .body(docBytes);
        }

        List<String> csvLines = new ArrayList<>();
        csvLines.add(csv(table.headers().toArray(String[]::new)));
        table.rows().forEach(r -> csvLines.add(csv(r.toArray(String[]::new))));
        byte[] bytes = ("\uFEFF" + String.join("\r\n", csvLines) + "\r\n").getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=coordination-" + dataset.toLowerCase() + ".csv")
                .body(bytes);
    }

    private ExportTable buildTable(String dataset) {
        return switch (dataset) {
            case "requests" -> {
                List<List<String>> rows = new ArrayList<>();
                requests.findAll().forEach(r -> rows.add(List.of(
                        str(r.getRequestCode()), str(r.getTitle()), str(r.getPriority()),
                        str(r.getStatus()), str(r.getDeliveryAddress()), String.valueOf(r.getCreatedAt()))));
                yield new ExportTable("Danh sách yêu cầu hỗ trợ",
                        List.of("Mã yêu cầu", "Tiêu đề", "Ưu tiên", "Trạng thái", "Địa chỉ", "Ngày tạo"), rows);
            }
            case "donations" -> {
                List<List<String>> rows = new ArrayList<>();
                donations.findAll().forEach(d -> rows.add(List.of(
                        str(d.getDonationCode()), str(d.getDonor() != null ? d.getDonor().getEmail() : ""),
                        str(d.getDonationType()), str(d.getStatus()), str(d.getPickupAddress()), String.valueOf(d.getCreatedAt()))));
                yield new ExportTable("Danh sách phiếu quyên góp",
                        List.of("Mã quyên góp", "Email người trao tặng", "Hình thức", "Trạng thái", "Địa điểm", "Ngày tạo"), rows);
            }
            case "allocations" -> {
                List<List<String>> rows = new ArrayList<>();
                allocations.findAll().forEach(a -> rows.add(List.of(
                        str(a.getAllocationCode()),
                        str(a.getRequest() != null ? a.getRequest().getRequestCode() : ""),
                        str(a.getRequest() != null && a.getRequest().getRecipient() != null ? a.getRequest().getRecipient().getEmail() : ""),
                        str(a.getStatus()), String.valueOf(a.getAllocatedAt()), str(a.getNote()))));
                yield new ExportTable("Danh sách phân bổ nguồn lực",
                        List.of("Mã phân bổ", "Mã yêu cầu", "Email người nhận", "Trạng thái", "Thời gian phân bổ", "Ghi chú"), rows);
            }
            case "beneficiaries" -> {
                List<List<String>> rows = new ArrayList<>();
                users.findAll().stream()
                        .filter(u -> u.getCitizenId() != null || u.getBeneficiaryGroup() != null)
                        .forEach(u -> rows.add(List.of(
                                str(u.getFullName()), str(u.getEmail()), str(u.getPhone()), str(u.getCitizenId()),
                                str(u.getBeneficiaryGroup()), str(u.getWard()), str(u.getAddress()), str(u.getStatus()))));
                yield new ExportTable("Danh sách hộ thụ hưởng",
                        List.of("Họ tên", "Email", "SĐT", "CCCD", "Nhóm đối tượng", "Phường/Xã", "Địa chỉ", "Trạng thái"), rows);
            }
            case "summary" -> {
                List<List<String>> rows = List.of(
                        List.of("Tổng yêu cầu hỗ trợ", String.valueOf(requests.count())),
                        List.of("Tổng phiếu quyên góp", String.valueOf(donations.count())),
                        List.of("Tổng đợt phân bổ", String.valueOf(allocations.count())),
                        List.of("Hộ thụ hưởng", String.valueOf(users.findAll().stream()
                                .filter(u -> u.getCitizenId() != null || u.getBeneficiaryGroup() != null).count())),
                        List.of("Mặt hàng trong kho", String.valueOf(inventory.summary().size()))
                );
                yield new ExportTable("Báo cáo tổng hợp hệ thống", List.of("Chỉ số", "Giá trị"), rows);
            }
            case "inventory" -> {
                List<List<String>> rows = new ArrayList<>();
                inventory.summary().forEach(i -> rows.add(List.of(
                        String.valueOf(i.itemId()), str(i.itemName()), str(i.category()), str(i.unit()),
                        String.valueOf(i.accepted()), String.valueOf(i.reserved()),
                        String.valueOf(i.delivered()), String.valueOf(i.available()))));
                yield new ExportTable("Tồn kho vật tư",
                        List.of("ID", "Tên vật tư", "Danh mục", "Đơn vị", "Đã nhận", "Đang giữ", "Đã giao", "Khả dụng"), rows);
            }
            case "account-activity" -> {
                List<List<String>> rows = new ArrayList<>();
                analytics.computeAccountActivity(users.findAll(), requests.findAll(), serviceRegistrations.findAll(), donations.findAll())
                        .forEach(row -> rows.add(List.of(
                                String.valueOf(row.get("fullName")),
                                String.valueOf(row.get("email")),
                                String.valueOf(row.get("supplyRequestCount")),
                                String.valueOf(row.get("serviceRequestCount")),
                                String.valueOf(row.get("requestCount")),
                                String.valueOf(row.get("donationCount")),
                                String.valueOf(row.get("totalCount")))));
                yield new ExportTable("Thống kê tài khoản yêu cầu hỗ trợ / trao tặng",
                        List.of("Họ tên", "Email", "Yêu cầu vật tư", "Yêu cầu dịch vụ & thiết bị", "Tổng yêu cầu", "Lượt trao tặng", "Tổng lượt"), rows);
            }
            case "fulfillment-rate" -> {
                Map<String, Object> rates = analytics.computeFulfillmentRates(
                        requests.findAll(), requestItems.findAll(), serviceRegistrations.findAll());
                List<List<String>> rows = List.of(
                        List.of("Vật tư", "Theo lượt yêu cầu",
                                String.valueOf(rates.get("supplyFulfilledRequests")),
                                String.valueOf(rates.get("supplyTotalRequests")),
                                rates.get("supplyRequestRate") + "%"),
                        List.of("Vật tư", "Theo số lượng",
                                String.valueOf(rates.get("supplyApprovedQty")),
                                String.valueOf(rates.get("supplyRequestedQty")),
                                rates.get("supplyQtyRate") + "%"),
                        List.of("Dịch vụ xã hội & thiết bị", "Theo lượt đăng ký",
                                String.valueOf(rates.get("serviceFulfilledRequests")),
                                String.valueOf(rates.get("serviceTotalRequests")),
                                rates.get("serviceRequestRate") + "%"),
                        List.of("Toàn hệ thống", "Tổng hợp theo lượt yêu cầu",
                                String.valueOf(rates.get("overallFulfilledRequests")),
                                String.valueOf(rates.get("overallTotalRequests")),
                                rates.get("overallRate") + "%")
                );
                yield new ExportTable("Thống kê tỉ lệ đáp ứng nhu cầu",
                        List.of("Nhóm", "Chỉ tiêu", "Đã đáp ứng", "Tổng nhu cầu", "Tỉ lệ (%)"), rows);
            }
            case "product-demand" -> {
                List<List<String>> rows = new ArrayList<>();
                analytics.computeProductDemand(items.findAll(), requestItems.findAll(), socialServices.findAll(), serviceRegistrations.findAll())
                        .forEach(row -> rows.add(List.of(
                                String.valueOf(row.get("name")),
                                String.valueOf(row.get("categoryType")),
                                String.valueOf(row.get("requestCount")),
                                String.valueOf(row.get("fulfilledCount")),
                                String.valueOf(row.get("cancelledCount")))));
                yield new ExportTable("Thống kê sản phẩm & dịch vụ theo lượt yêu cầu",
                        List.of("Tên sản phẩm / dịch vụ", "Phân loại", "Tổng lượt yêu cầu", "Đã duyệt / Hoàn thành", "Đã hủy / Từ chối"), rows);
            }
            case "requests-by-status" -> {
                List<List<String>> rows = new ArrayList<>();
                var reqRows = requests.findAll();
                long reqTotal = reqRows.size();
                Map<String, Long> reqByStatus = reqRows.stream()
                        .collect(Collectors.groupingBy(r -> r.getStatus(), Collectors.counting()));
                var supplyStatuses = new java.util.LinkedHashSet<>(java.util.List.of(
                        "PENDING", "APPROVED", "PARTIALLY_APPROVED", "FULFILLING", "COMPLETED", "REJECTED", "CANCELLED", "EXPIRED"));
                supplyStatuses.addAll(reqByStatus.keySet());
                for (String st : supplyStatuses) {
                    long cnt = reqByStatus.getOrDefault(st, 0L);
                    String pctStr = (reqTotal > 0 ? Math.round(cnt * 1000.0 / reqTotal) / 10.0 : 0.0) + "%";
                    rows.add(List.of("Vật tư", st, String.valueOf(cnt), pctStr));
                }
                var regRows = serviceRegistrations.findAll();
                long regTotal = regRows.size();
                Map<String, Long> regByStatus = regRows.stream()
                        .collect(Collectors.groupingBy(sr -> sr.getStatus(), Collectors.counting()));
                var serviceStatuses = new java.util.LinkedHashSet<>(java.util.List.of(
                        "PENDING", "APPROVED", "PARTIALLY_APPROVED", "COMPLETED", "REJECTED", "CANCELLED"));
                serviceStatuses.addAll(regByStatus.keySet());
                for (String st : serviceStatuses) {
                    long cnt = regByStatus.getOrDefault(st, 0L);
                    String pctStr = (regTotal > 0 ? Math.round(cnt * 1000.0 / regTotal) / 10.0 : 0.0) + "%";
                    rows.add(List.of("Dịch vụ xã hội & thiết bị", st, String.valueOf(cnt), pctStr));
                }
                yield new ExportTable("Thống kê yêu cầu hỗ trợ theo trạng thái",
                        List.of("Nhóm", "Trạng thái", "Số lượng", "Tỉ lệ (%)"), rows);
            }
            default -> throw new BadRequestException("dataset không hợp lệ");
        };
    }

    private String buildWordHtml(ExportTable table) {
        LocalDateTime now = LocalDateTime.now();
        String exportedAt = now.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
        String dateLine = String.format("Đà Nẵng, ngày %02d tháng %02d năm %d",
                now.getDayOfMonth(), now.getMonthValue(), now.getYear());
        StringBuilder sb = new StringBuilder();
        sb.append("<html xmlns:o='urn:schemas-microsoft-com:office:office' ")
          .append("xmlns:w='urn:schemas-microsoft-com:office:word' ")
          .append("xmlns='http://www.w3.org/TR/REC-html40'>")
          .append("<head><meta charset='UTF-8'><title>").append(esc(table.title())).append("</title>")
          .append("<style>")
          .append("@page { size: A4 landscape; margin: 15mm; }")
          .append("body{font-family:'Times New Roman',Arial,sans-serif;font-size:11pt;color:#1e293b;margin:0;padding:12px;}")
          .append(".rpt-header{width:100%;border:none;border-collapse:collapse;margin-bottom:10px;}")
          .append(".rpt-header td{border:none;padding:2px 4px;vertical-align:top;font-size:10.5pt;}")
          .append(".org-name{font-weight:bold;color:#0f5132;text-transform:uppercase;}")
          .append(".nation{font-weight:bold;text-align:center;text-transform:uppercase;}")
          .append(".motto{font-weight:bold;text-align:center;font-size:10pt;}")
          .append(".divider{border-top:2px solid #0f766e;margin:8px 0 14px 0;}")
          .append("h1{font-size:15pt;color:#0B2545;text-align:center;text-transform:uppercase;margin:0 0 6px 0;}")
          .append(".meta{font-size:10pt;color:#475569;text-align:center;font-style:italic;margin-bottom:14px;}")
          .append("table.data{width:100%;border-collapse:collapse;}")
          .append("table.data th,table.data td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;font-size:10pt;}")
          .append("table.data th{background:#0B2545;color:#ffffff;font-weight:bold;}")
          .append("table.data tr:nth-child(even) td{background:#f8fafc;}")
          .append(".rpt-footer{width:100%;border:none;border-collapse:collapse;margin-top:20px;border-top:1px solid #cbd5e1;padding-top:10px;}")
          .append(".rpt-footer td{border:none;padding:8px 4px;vertical-align:top;font-size:10pt;}")
          .append(".sign-box{text-align:center;}")
          .append("</style></head><body>")
          .append("<h1>").append(esc(table.title())).append("</h1>")
          .append("<div class='meta'>Ngày xuất báo cáo: ").append(exportedAt).append("</div>")
          .append("<table class='data'><thead><tr>");
        for (String h : table.headers()) {
            sb.append("<th>").append(esc(h)).append("</th>");
        }
        sb.append("</tr></thead><tbody>");
        for (List<String> row : table.rows()) {
            sb.append("<tr>");
            for (String cell : row) {
                sb.append("<td>").append(esc(cell)).append("</td>");
            }
            sb.append("</tr>");
        }
        sb.append("</tbody></table>")
          .append("<table class='rpt-footer'><tr>")
          .append("<td style='width:55%;color:#475569;'><div><strong>Nguồn dữ liệu:</strong> Hệ thống Điều phối Hỗ trợ (Coordination System)</div><div>Xuất tự động lúc ").append(exportedAt).append("</div></td>")
          .append("<td style='width:45%;' class='sign-box'><div><em>").append(dateLine).append("</em></div><div style='font-weight:bold;margin-top:4px;'>NGƯỜI LẬP BÁO CÁO</div><div style='color:#64748b;font-size:9pt;margin-top:28px;'>(Ký và ghi rõ họ tên)</div></td>")
          .append("</tr></table>")
          .append("</body></html>");
        return sb.toString();
    }

    private String str(String v) {
        return v == null ? "" : v;
    }

    private String esc(String v) {
        if (v == null) return "";
        return v.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    private String csv(String... values) {
        return java.util.Arrays.stream(values).map(value -> "\"" + (value == null ? "" : value.replace("\"", "\"\"")) + "\"")
                .collect(java.util.stream.Collectors.joining(","));
    }
}
