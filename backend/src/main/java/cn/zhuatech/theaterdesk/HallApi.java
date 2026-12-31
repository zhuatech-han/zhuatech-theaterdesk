// 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
package cn.zhuatech.theaterdesk;

import jakarta.servlet.http.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** 购票人、票务组和经营报表使用独立的权限边界。知华科技 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
@RestController
@RequestMapping("/api")
class HallApi {
  final Accounts accounts;
  final HallService hall;
  final JdbcTemplate db;

  HallApi(Accounts accounts, HallService hall, JdbcTemplate db) {
    this.accounts = accounts;
    this.hall = hall;
    this.db = db;
  }

  /** 服务就绪后重建旧版导入的订票索引。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @EventListener(ApplicationReadyEvent.class)
  public void ready() {
    hall.rebuild();
  }

  /** 复用购票人标识或签发三十天的浏览器凭据。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  private String owner(String visitor, HttpServletResponse res) {
    if (visitor != null && visitor.matches("[a-f0-9-]{36}")) return visitor;
    String id = UUID.randomUUID().toString();
    res.addHeader(
        "Set-Cookie",
        ResponseCookie.from("theaterDeskVisitor", id)
            .path("/")
            .maxAge(Duration.ofDays(30))
            .httpOnly(true)
            .secure(accounts.secureCookie())
            .sameSite("Strict")
            .build()
            .toString());
    return id;
  }

  /** 按会话和购票人身份返回当前可见的订票。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @GetMapping("/state")
  Map<String, Object> state(
      HttpSession session,
      @CookieValue(name = "theaterDeskVisitor", required = false) String id,
      HttpServletResponse res) {
    return hall.state(accounts.actor(session), owner(id, res), null);
  }

  /** 核对操作类型和票务组归属，再提交订票变更。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @PostMapping("/change")
  Map<String, Object> change(
      @RequestBody Map<String, Object> body,
      HttpSession session,
      @CookieValue(name = "theaterDeskVisitor", required = false) String id,
      HttpServletResponse res) {
    var actor = accounts.actor(session);
    String op = Objects.toString(body.get("op"), "");
    boolean permitted =
        switch (op) {
          case "apply", "cancel" -> true;
          case "approve", "reject", "revoke" -> actor.can("desk");
          case "counter", "verify", "enter", "leave" -> actor.can("gate");
          case "block", "unblock", "publish", "toggle", "settle", "refund", "reserve" ->
              actor.admin();
          default -> false;
        };
    if (!permitted) {
      accounts.audit(actor.login(), "denied", "订票操作", "拒绝");
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "无权操作");
    }
    return hall.state(actor, owner(id, res), body);
  }

  /** 检查票务设置权限并保存业务参数。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @PostMapping("/site")
  Map<String, Boolean> site(@RequestBody Map<String, Object> data, HttpSession s) {
    hall.configure(accounts.require(s, "site"), data);
    return Map.of("ok", true);
  }

  /** 校验日期范围，按业务、日期和状态汇总订票。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  List<Map<String, Object>> report(LocalDate from, LocalDate to) {
    Accounts.check(!from.isAfter(to) && to.toEpochDay() - from.toEpochDay() <= 366);
    return db.queryForList(
        "select event_day as day_key,event_code,service_key,phase,count(*) as qty,sum(party_size) as people,sum(case when arrived is not null then party_size else 0 end) as arrivals,sum(case when phase='inside' then party_size else 0 end) as present,sum(case when departed is not null then party_size else 0 end) as departures,round(avg((departed-arrived)/60000.0),1) as minutes_avg,sum(net_cents)/100.00 as revenue from q_ticket where event_day between ? and ? group by event_day,event_code,service_key,phase order by event_day desc,event_code,service_key,phase",
        from,
        to);
  }

  /** 检查统计权限并返回报表明细。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @GetMapping("/stats")
  List<Map<String, Object>> stats(
      @RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s) {
    accounts.require(s, "stats");
    return report(from, to);
  }

  /** 导出按日期和业务汇总的购票人次及平均停留时长。https://www.zhuatech.cn/ 微信 zhuatech / zhuatech2 */
  @GetMapping(value = "/export", produces = "text/csv;charset=UTF-8")
  ResponseEntity<byte[]> export(
      @RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s) {
    Actor a = accounts.require(s, "export");
    accounts.require(s, "stats");
    StringBuilder csv =
        new StringBuilder("\uFEFF场次日,场次编号,票务组,状态,订票数,申请票数,已验票数,在场人数,离场人数,平均停留分钟,净收款元\r\n");
    for (var row : report(from, to)) {
      StringJoiner fields = new StringJoiner(",");
      for (String key :
          List.of(
              "day_key",
              "event_code",
              "service_key",
              "phase",
              "qty",
              "people",
              "arrivals",
              "present",
              "departures",
              "minutes_avg",
              "revenue")) fields.add(Objects.toString(row.get(key), ""));
      csv.append(fields).append("\r\n");
    }
    accounts.audit(a.login(), "export", from + " / " + to, "成功");
    return ResponseEntity.ok()
        .header("Content-Disposition", "attachment; filename=theaterdesk.csv")
        .body(csv.toString().getBytes(StandardCharsets.UTF_8));
  }
}
