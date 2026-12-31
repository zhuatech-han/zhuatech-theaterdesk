// 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
package cn.zhuatech.theaterdesk;

import static org.junit.jupiter.api.Assertions.*;

import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.*;
import org.springframework.web.server.ResponseStatusException;

/** 在隔离数据库验证建表、登录和权限边界。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
@SpringBootTest(
    properties = {
      "spring.datasource.url=jdbc:h2:mem:queue;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
      "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
      "spring.datasource.password=",
      "queue.initial=local-test-only-passphrase",
      "queue.secret=local-test-only"
    })
class HallTest {
  @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
  @Autowired Accounts accounts;
  @Autowired HallApi api;
  @Autowired Halls halls;

  @Test
  void migrated() {
    assertTrue(halls.findById(1).isPresent());
    assertEquals(7, jdbc.queryForObject("select count(*) from q_menu", Integer.class));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void departureOrder() {
    String sql =
        "insert into q_ticket(id,code,service_key,event_day,phase,party_size,starts,ends,issued,arrived,departed,event_code,net_cents) values('test','V1','A',CURRENT_DATE,'departed',3,100,200,90,120,?,'E0001',0)";
    assertThrows(
        org.springframework.dao.DataIntegrityViolationException.class, () -> jdbc.update(sql, 119));
    assertEquals(1, jdbc.update(sql, 120));
  }

  @Test
  @org.springframework.transaction.annotation.Transactional
  void oneSeatPerShow() {
    jdbc.update(
        "insert into q_ticket(id,code,service_key,event_day,phase,party_size,starts,ends,issued,event_code,net_cents) values('test','T1','A',CURRENT_DATE,'held',1,100,200,90,'E0001',0)");
    String sql = "insert into q_seat(event_code,seat_no,ticket_id) values('E0001',?,'test')";
    assertEquals(1, jdbc.update(sql, 1));
    assertThrows(
        org.springframework.dao.DataIntegrityViolationException.class, () -> jdbc.update(sql, 1));
    assertThrows(
        org.springframework.dao.DataIntegrityViolationException.class, () -> jdbc.update(sql, 145));
  }

  @Test
  void guestBlocked() {
    var session = new MockHttpSession();
    assertThrows(ResponseStatusException.class, () -> accounts.directory(session));
    assertThrows(
        ResponseStatusException.class,
        () -> api.change(Map.of("op", "verify"), session, null, new MockHttpServletResponse()));
  }

  @Test
  void signIn() {
    var request = new MockHttpServletRequest();
    accounts.login(new Credentials("admin", "local-test-only-passphrase"), request);
    assertTrue(accounts.actor(request.getSession()).admin());
    assertFalse(accounts.directory(request.getSession()).toString().contains("pwd="));
    accounts.logout(request.getSession());
  }

  /** 保留业务拒绝状态并隐藏内部异常。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @Test
  void denied() {
    assertThrows(
        ResponseStatusException.class,
        () -> accounts.login(new Credentials("admin", "bad"), new MockHttpServletRequest()));
  }

  @Test
  void buyerCookieIsSeparate() {
    var response = new MockHttpServletResponse();
    var request = new MockHttpSession();
    assertThrows(
        ResponseStatusException.class,
        () -> api.change(Map.of("op", "enter", "desk", "A"), request, null, response));
    assertNull(response.getHeader("Set-Cookie"));
    assertEquals(
        1,
        jdbc.queryForObject(
            "select count(*) from q_audit where action_name='denied' and actor='guest' and result='拒绝' and id=(select max(id) from q_audit)",
            Integer.class));
  }

  @Test
  void reportInterval() {
    var date = java.time.LocalDate.now();
    assertThrows(ResponseStatusException.class, () -> api.report(date, date.minusDays(1)));
    assertThrows(ResponseStatusException.class, () -> api.report(date, date.plusDays(367)));
  }

  @Test
  void ticketAccess() {
    var session = new MockHttpSession();
    for (String op :
        List.of(
            "enter", "approve", "block", "leave", "publish", "toggle", "reserve", "settle",
            "refund")) {
      assertThrows(
          ResponseStatusException.class,
          () ->
              api.change(
                  Map.of("op", op, "desk", "A", "ticket", 1),
                  session,
                  null,
                  new MockHttpServletResponse()));
    }
  }

  @Test
  void ticketSchema() {
    assertEquals(
        0,
        jdbc.queryForObject(
            "select count(*) from q_ticket where departed < arrived", Integer.class));
  }

  @Test
  void roles() {
    assertEquals("gate", new Actor("guard", "B", Set.of("gate"), 1).scope());
    assertEquals("02", new Actor("worker", "02", Set.of("desk"), 1).scope());
    assertEquals("guest", new Actor("observer", "01", Set.of("stats"), 1).scope());
  }
}
