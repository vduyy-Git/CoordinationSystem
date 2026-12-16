package com.coordinationsystem.service;

import com.coordinationsystem.model.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;

@Service
public class SystemAnalyticsService {

    private static final Set<String> FULFILLED_STATUSES = Set.of(
            "APPROVED", "PARTIALLY_APPROVED", "FULFILLING", "COMPLETED"
    );
    private static final Set<String> CANCELLED_OR_REJECTED_STATUSES = Set.of(
            "CANCELLED", "REJECTED"
    );

    public List<Map<String, Object>> computeAccountActivity(
            List<User> userRows,
            List<AssistanceRequest> requestRows,
            List<ServiceRegistration> registrationRows,
            List<Donation> donationRows
    ) {
        Map<Long, long[]> counts = new LinkedHashMap<>();
        Map<Long, User> userById = new LinkedHashMap<>();
        for (User u : userRows) {
            if (u.getId() != null) {
                userById.put(u.getId(), u);
                counts.put(u.getId(), new long[]{0L, 0L, 0L}); // [supplyReq, serviceReq, donation]
            }
        }

        for (AssistanceRequest r : requestRows) {
            if (r.getRecipient() != null && r.getRecipient().getId() != null) {
                long[] c = counts.computeIfAbsent(r.getRecipient().getId(), k -> new long[3]);
                userById.putIfAbsent(r.getRecipient().getId(), r.getRecipient());
                c[0]++;
            }
        }
        for (ServiceRegistration sr : registrationRows) {
            if (sr.getUser() != null && sr.getUser().getId() != null) {
                long[] c = counts.computeIfAbsent(sr.getUser().getId(), k -> new long[3]);
                userById.putIfAbsent(sr.getUser().getId(), sr.getUser());
                c[1]++;
            }
        }
        for (Donation d : donationRows) {
            if (d.getDonor() != null && d.getDonor().getId() != null) {
                long[] c = counts.computeIfAbsent(d.getDonor().getId(), k -> new long[3]);
                userById.putIfAbsent(d.getDonor().getId(), d.getDonor());
                c[2]++;
            }
        }

        List<Map<String, Object>> rows = new ArrayList<>();
        for (Map.Entry<Long, long[]> e : counts.entrySet()) {
            User u = userById.get(e.getKey());
            if (u == null) continue;
            long[] c = e.getValue();
            long requestCount = c[0] + c[1];
            long donationCount = c[2];
            long totalCount = requestCount + donationCount;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("userId", u.getId());
            row.put("fullName", u.getFullName() != null ? u.getFullName() : "—");
            row.put("email", u.getEmail() != null ? u.getEmail() : "—");
            row.put("supplyRequestCount", c[0]);
            row.put("serviceRequestCount", c[1]);
            row.put("requestCount", requestCount);
            row.put("donationCount", donationCount);
            row.put("totalCount", totalCount);
            rows.add(row);
        }

        rows.sort((a, b) -> Long.compare(
                ((Number) b.get("totalCount")).longValue(),
                ((Number) a.get("totalCount")).longValue()
        ));
        return rows;
    }

    public Map<String, Object> computeFulfillmentRates(
            List<AssistanceRequest> requestRows,
            List<RequestItem> requestItemRows,
            List<ServiceRegistration> registrationRows
    ) {
        long supplyTotal = requestRows.size();
        long supplyFulfilled = requestRows.stream()
                .filter(r -> r.getStatus() != null && FULFILLED_STATUSES.contains(r.getStatus().toUpperCase()))
                .count();

        BigDecimal totalReqQty = requestItemRows.stream()
                .map(ri -> ri.getRequestedQuantity() == null ? BigDecimal.ZERO : ri.getRequestedQuantity())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalAppQty = requestItemRows.stream()
                .map(ri -> ri.getApprovedQuantity() == null ? BigDecimal.ZERO : ri.getApprovedQuantity())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long serviceTotal = registrationRows.size();
        long serviceFulfilled = registrationRows.stream()
                .filter(sr -> sr.getStatus() != null && FULFILLED_STATUSES.contains(sr.getStatus().toUpperCase()))
                .count();

        long overallTotal = supplyTotal + serviceTotal;
        long overallFulfilled = supplyFulfilled + serviceFulfilled;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("supplyTotalRequests", supplyTotal);
        result.put("supplyFulfilledRequests", supplyFulfilled);
        result.put("supplyRequestRate", pct(supplyFulfilled, supplyTotal));
        result.put("supplyRequestedQty", totalReqQty);
        result.put("supplyApprovedQty", totalAppQty);
        result.put("supplyQtyRate", totalReqQty.compareTo(BigDecimal.ZERO) > 0
                ? Math.round(totalAppQty.doubleValue() * 1000.0 / totalReqQty.doubleValue()) / 10.0
                : 0.0);
        result.put("serviceTotalRequests", serviceTotal);
        result.put("serviceFulfilledRequests", serviceFulfilled);
        result.put("serviceRequestRate", pct(serviceFulfilled, serviceTotal));
        result.put("overallTotalRequests", overallTotal);
        result.put("overallFulfilledRequests", overallFulfilled);
        result.put("overallRate", pct(overallFulfilled, overallTotal));
        return result;
    }

    public List<Map<String, Object>> computeProductDemand(
            List<Item> itemRows,
            List<RequestItem> requestItemRows,
            List<SocialService> serviceRows,
            List<ServiceRegistration> registrationRows
    ) {
        Map<Long, Set<Long>> seenReqByItem = new LinkedHashMap<>();
        Map<Long, Set<Long>> fulfilledReqByItem = new LinkedHashMap<>();
        Map<Long, Set<Long>> cancelledReqByItem = new LinkedHashMap<>();
        Map<Long, String> itemNames = new LinkedHashMap<>();
        for (Item item : itemRows) {
            if (item.getId() != null) {
                itemNames.put(item.getId(), item.getName());
                seenReqByItem.put(item.getId(), new HashSet<>());
                fulfilledReqByItem.put(item.getId(), new HashSet<>());
                cancelledReqByItem.put(item.getId(), new HashSet<>());
            }
        }
        for (RequestItem ri : requestItemRows) {
            if (ri.getItem() == null || ri.getItem().getId() == null) continue;
            Long itemId = ri.getItem().getId();
            Long reqId = ri.getRequest() != null && ri.getRequest().getId() != null ? ri.getRequest().getId() : ri.getId();
            itemNames.putIfAbsent(itemId, ri.getItem().getName());
            seenReqByItem.computeIfAbsent(itemId, k -> new HashSet<>()).add(reqId);
            String st = ri.getRequest() != null && ri.getRequest().getStatus() != null
                    ? ri.getRequest().getStatus().toUpperCase() : "";
            if (FULFILLED_STATUSES.contains(st)) {
                fulfilledReqByItem.computeIfAbsent(itemId, k -> new HashSet<>()).add(reqId);
            } else if (CANCELLED_OR_REJECTED_STATUSES.contains(st)) {
                cancelledReqByItem.computeIfAbsent(itemId, k -> new HashSet<>()).add(reqId);
            }
        }

        List<Map<String, Object>> rows = new ArrayList<>();
        for (Map.Entry<Long, String> e : itemNames.entrySet()) {
            Long id = e.getKey();
            long total = seenReqByItem.getOrDefault(id, Set.of()).size();
            long fulfilled = fulfilledReqByItem.getOrDefault(id, Set.of()).size();
            long cancelled = cancelledReqByItem.getOrDefault(id, Set.of()).size();
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", "item-" + id);
            row.put("name", e.getValue());
            row.put("categoryType", "Vật tư");
            row.put("requestCount", total);
            row.put("fulfilledCount", fulfilled);
            row.put("cancelledCount", cancelled);
            rows.add(row);
        }

        Map<Long, long[]> svcCounts = new LinkedHashMap<>();
        Map<Long, String> svcNames = new LinkedHashMap<>();
        for (SocialService s : serviceRows) {
            if (s.getId() != null) {
                svcNames.put(s.getId(), s.getName());
                svcCounts.put(s.getId(), new long[]{0L, 0L, 0L});
            }
        }
        for (ServiceRegistration sr : registrationRows) {
            if (sr.getService() == null || sr.getService().getId() == null) continue;
            Long svcId = sr.getService().getId();
            svcNames.putIfAbsent(svcId, sr.getService().getName());
            long[] c = svcCounts.computeIfAbsent(svcId, k -> new long[3]);
            c[0]++;
            String st = sr.getStatus() != null ? sr.getStatus().toUpperCase() : "";
            if (FULFILLED_STATUSES.contains(st)) c[1]++;
            else if (CANCELLED_OR_REJECTED_STATUSES.contains(st)) c[2]++;
        }
        for (Map.Entry<Long, String> e : svcNames.entrySet()) {
            long[] c = svcCounts.getOrDefault(e.getKey(), new long[3]);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", "svc-" + e.getKey());
            row.put("name", e.getValue());
            row.put("categoryType", "Dịch vụ xã hội & thiết bị");
            row.put("requestCount", c[0]);
            row.put("fulfilledCount", c[1]);
            row.put("cancelledCount", c[2]);
            rows.add(row);
        }

        rows.sort((a, b) -> Long.compare(
                ((Number) b.get("requestCount")).longValue(),
                ((Number) a.get("requestCount")).longValue()
        ));
        return rows;
    }

    private double pct(long part, long total) {
        if (total <= 0) return 0.0;
        return Math.round(part * 1000.0 / total) / 10.0;
    }
}
