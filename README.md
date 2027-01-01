[中文](README.md) | [English](README.en.md)

# TheaterDesk · 知华剧场选座票务系统

[知华科技（上海如静知华信息科技有限公司）](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4、Vue 3、MySQL 8.4

观众在手机上选场次、挑座位、查电子票。剧场可分区定价，保留工作席，在窗口售票、登记线下收退款，用一张票核验同单观众。

**源码公开，仅限非商业学习交流。商业授权或深度定制开发请联系知华科技**，微信 zhuatech / zhuatech2，邮箱 [han@zhuatech.cn](mailto:han@zhuatech.cn)。[使用手册](docs/operations.md) · [授权与联系](#授权与联系)

![在线选座与票价](docs/images/seats.png)

## 选场和购票

每场 2–18 排，每排 8 座，中间留过道。每单可选 1–6 座，具体上限由剧场设置。前后区可混选，提交时按座位重新计价。若有一席已被抢先订走，整单退回重选。

![演出场次与余位](docs/images/apply.png)

<img src="docs/images/mobile.png" width="224" alt="手机选场"> <img src="docs/images/phone-seats.png" width="224" alt="手机选座"> <img src="docs/images/form.png" width="224" alt="确认订单">

## 出票与入场

待审订单占座。免费订单通过即出票，收费订单通过后保留 15 分钟，最迟到演出结束。管理员登记收款后，观众在原浏览器的「我的票夹」查看票码。验票员可拍照识码或手输 12 位票码，开演前 30 分钟起整单核销。截图均为模拟订单。

<img src="docs/images/pending.png" width="224" alt="等待审核"> <img src="docs/images/pass.png" width="224" alt="电子票"> <img src="docs/images/inside.png" width="224" alt="已入场"> <img src="docs/images/departed.png" width="224" alt="已离场">

![验票工作台](docs/images/desk.png)

![核对票码和座号](docs/images/verify.png)

## 排期与售票

新建或复制场次，设置订票时段、分区价格及审核规则，分享选座二维码。同一演出厅的场次不可重叠。支持自动确认、票务组审核和管理员审核。截止前可暂停售票、设置或解除保留座。

![场次管理](docs/images/manage.png)

![发布场次](docs/images/editor.png)

![设置保留座](docs/images/reserve.png)

![线下收款登记](docs/images/payment.png)

## 统计与权限

按演出日期、场次编号、票务组和状态核对订票、入场、离场与净收款。CSV 仅导出汇总。审核、验票、报表和导出权限可分配给不同角色。

![运营概览](docs/images/stats.png)

![票务设置](docs/images/site.png)

<details>
<summary>窗口售票、限制名单、员工权限及审计截图</summary>

#### 窗口售票

![窗口售票](docs/images/counter.png)

#### 限制名单

![限制名单](docs/images/blocks.png)

#### 员工登录

![员工登录](docs/images/login.png)

#### 员工账号

![员工账号](docs/images/accounts.png)

按姓名、账号或状态查找员工。查看详情、修改资料后，列表保留原筛选和页码。

![员工详情](docs/images/staff-detail.png)

![编辑员工](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="手机员工列表"> <img src="docs/images/staff-view.png" width="224" alt="手机详情"> <img src="docs/images/staff-form.png" width="224" alt="手机编辑">

#### 角色权限

![角色权限](docs/images/roles.png)

#### 新增角色

![新增角色](docs/images/permission.png)

#### 部门管理

![部门管理](docs/images/orgs.png)

#### 菜单管理

![菜单管理](docs/images/menus.png)

#### 审计日志

![审计日志](docs/images/audit.png)

</details>

## 安装与启动

需要 Node.js 24.19、Docker Compose v2、BuildKit，以及访问镜像仓库、Maven Central 和 npm 的网络。在项目根目录执行一次初始化。

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4341/api/health
```

健康检查返回 UP 后访问 [演出场次](http://127.0.0.1:4341/#apply)、[我的票夹](http://127.0.0.1:4341/#mine)、[验票工作台](http://127.0.0.1:4341/#desk)、[限制名单](http://127.0.0.1:4341/#blocks) 或 [运营管理](http://127.0.0.1:4341/admin.html)。用 admin 和本机 `.env` 的 ADMIN_PASSWORD 登录工作台，首次登录后修改密码。已有库不会重置口令。

[配置模板](.env.example)列出 WEB_PORT、COOKIE_SECURE、管理员初始密码、数据库密码和 ENGINE_SECRET。首次启动自动初始化 zhuatech_theaterdesk，含四个票务组、四个角色和七项菜单，初始场次和订票为空。请先进入[场次管理](http://127.0.0.1:4341/#manage)发布首场演出。

## 架构与目录

| 目录或文件 | 职责 |
| --- | --- |
| [frontend/src](frontend/src) · [public](public) | Vue 3、Vite、Wind 本地样式，购票人、员工和运营管理页面 |
| [backend](backend) | Java 21、Spring Boot 4、Spring Security、BCrypt、JPA 和 JDBC。锁定站点记录，座位、订单、报表及审计在同一事务提交 |
| [entries.js](entries.js) · [engine.js](engine.js) | Node.js 24 内部规则服务，校验座位、票价、审核权限、一次性票码和购票人身份范围。页面每 6 秒更新 |
| [数据库迁移](backend/src/main/resources/db/migration) | Flyway V1–V4 建立组织账号、票务、订票记录、审计、出入约束、座位联合主键和索引 |
| [compose.yaml](compose.yaml) · [scripts](scripts) | Nginx 反向代理、后端、内部规则服务、MySQL。随机配置、备份及新库恢复 |

## 验证与部署

在独立空库运行 [测试](test)，会创建模拟订单和员工。前端格式、ESLint、构建和后端测试由 Docker 构建执行。验收输出在本机 review/enterprise 下。

```sh
npm ci --ignore-scripts
npm run verify
npx playwright install chromium
WEB_PORT=15532 node scripts/init-env.js .env.qa
docker compose -p theaterdeskqa --env-file .env.qa up -d --build --wait --wait-timeout 180
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa npm run test:enterprise
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa node test/console.js
docker compose -p theaterdeskqa --env-file .env.qa stop
```

- 对外部署前配置同源 HTTPS 并启用 COOKIE_SECURE，隔离数据库和内部服务。升级前执行 `npm run backup`，在新库按[运维手册](docs/operations.md)恢复校验。启动失败查看 `docker compose ps` 和 `docker compose logs --tail=80 backend`。
- 购票人身份依赖原浏览器 30 天 Cookie，同组人员一起进出。票码及自报手机号无法证明本人身份，验票须另行核对。历史记录随票务快照增长，需评估容量、保留期限和访问控制。禁止提交私有配置、客户资料或备份。
- 单站点学习版，按票务组授权审核。未接入在线支付、微信或短信通知、实名或人脸核验、物理闸机和跨站点同步。照片识码在浏览器本地完成。

## 授权与联系

[问题反馈](https://github.com/zhuatech-han/zhuatech-theaterdesk/issues)请附版本、复现步骤和脱敏截图。贡献代码请附回归测试。安全问题请私下联系 [han@zhuatech.cn](mailto:han@zhuatech.cn)。

源码公开、非商业使用。软件按现状提供，使用条件及免责声明见 [LICENSE](LICENSE)，第三方版权与许可见 [Wind 资源说明](vendor/README.md)。界面设计流程参考 [unslop](https://github.com/heydamir/unslop)，Damir Sokolovsky（@heydamir），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

本项目由知华科技（上海如静知华信息科技有限公司）提供公开源码学习版本，主要用于个人学习、技术研究与非商业交流。未经书面授权不得商用。企业信息化建设、中小企业数字化转型、中小企业 AI 转型、私有化部署、软件外包、软件项目外包、软件实施、FDE 外包、OPC 技术支持及深度定制开发，请访问知华科技官网 <https://www.zhuatech.cn/>，或添加微信 zhuatech、zhuatech2 咨询。

**商业授权或深度定制开发请联系知华科技**

| 微信 zhuatech | 微信 zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="微信 zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="微信 zhuatech2"> |
