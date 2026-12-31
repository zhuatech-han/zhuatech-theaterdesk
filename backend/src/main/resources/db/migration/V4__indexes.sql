-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
CREATE INDEX event_daily ON q_ticket(event_day,service_key,phase);
CREATE INDEX event_presence ON q_ticket(phase,arrived);

CREATE TABLE q_seat (
 event_code VARCHAR(16) NOT NULL,
 seat_no INT NOT NULL CHECK (seat_no BETWEEN 1 AND 144),
 ticket_id VARCHAR(36) NOT NULL,
 PRIMARY KEY(event_code,seat_no),
 FOREIGN KEY(ticket_id) REFERENCES q_ticket(id)
);
CREATE INDEX ticket_seats ON q_seat(ticket_id);
