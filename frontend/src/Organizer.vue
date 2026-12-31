<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
import SeatMap from "./SeatMap.vue";
import QrcodeVue from "qrcode.vue";
const invite = ref(null),
  target = ref("");
function share(e) {
  target.value = location.origin + location.pathname + "#apply/" + e.id;
  invite.value.showModal();
}
import { ref, watch } from "vue";
const props = defineProps({
  s: { type: Object, required: true },
  busy: Boolean,
  message: { type: String, default: "" },
});
const emit = defineEmits(["change"]);
const draft = ref(null),
  plan = ref(null),
  reserved = ref([]);
function editSeats(e) {
  plan.value = { id: e.id, version: e.version };
  reserved.value = e.reserved.slice();
}
const fmt = (n) => new Date(n + 28800000).toISOString().slice(0, 16);
const stamp = (v) => Date.parse(v + "+08:00");
function create(e) {
  const now = props.s.now;
  draft.value = {
    title: e?.title || "",
    intro: e?.intro || "",
    venue: e?.venue || "一号厅",
    rows: e?.rows || 8,
    front: e?.front || 3,
    premium: e ? e.premium / 100 : 120,
    service: e?.service || "A",
    mode: e?.mode || "auto",
    open: fmt(now),
    close: fmt(now + 86400000),
    start: fmt(now + 86400000),
    end: fmt(now + 93600000),

    limit: e?.limit || 4,

    price: e ? e.price / 100 : 80,
  };
}
function publish() {
  const data = {
    ...draft.value,
    op: "publish",
    premium: Math.round(draft.value.premium * 100),
    price: Math.round(draft.value.price * 100),
  };
  for (const k of ["open", "close", "start", "end"]) data[k] = stamp(data[k]);
  emit("change", data);
}
watch(
  () => props.message,
  (v) => {
    if (v === "保留座已更新") plan.value = null;
    if (v === "场次已发布") draft.value = null;
  },
);
</script>
<template>
  <form v-if="draft" class="panel stack editor" @submit.prevent="publish">
    <div class="row between">
      <h1>发布场次</h1>
      <button type="button" class="link" @click="draft = null">返回管理</button>
    </div>
    <div class="pair">
      <label
        >演出名称<input required v-model.trim="draft.title" maxlength="48"
      /></label>
      <label
        >演出厅<input required v-model.trim="draft.venue" maxlength="60"
      /></label>
      <label
        >票务组<select v-model="draft.service">
          <option v-for="(v, k) in s.site.services" :key="k" :value="k">
            {{ v }}
          </option>
        </select></label
      >
      <label
        >审核方式<select v-model="draft.mode">
          <option value="team">票务组审核</option>
          <option value="auto">自动确认</option>
          <option value="admin">管理员审核</option>
        </select></label
      >
    </div>
    <label
      >演出简介<input required maxlength="240" v-model.trim="draft.intro"
    /></label>
    <h2>时间与座位（北京时间）</h2>
    <div class="pair">
      <label
        v-for="(v, k) in {
          open: '开放订票',
          close: '截止订票',
          start: '场次开始',
          end: '场次结束',
        }"
        :key="k"
        >{{ v }}<input required type="datetime-local" v-model="draft[k]"
      /></label>
      <label
        >总排数（每排 8 座）<input
          type="number"
          min="2"
          max="18"
          required
          v-model.number="draft.rows"
      /></label>
      <label
        >前区排数<input
          type="number"
          min="1"
          :max="draft.rows - 1"
          required
          v-model.number="draft.front"
      /></label>
      <label
        >前区票价（元）<input
          type="number"
          :min="draft.price"
          max="99999"
          step="0.01"
          required
          v-model.number="draft.premium"
      /></label>
      <label
        >后区票价（元）<input
          type="number"
          min="0"
          max="99999"
          step="0.01"
          required
          v-model.number="draft.price"
      /></label>
      <label
        >单场限购（张）<input
          type="number"
          min="1"
          max="6"
          required
          v-model.number="draft.limit"
      /></label>
    </div>
    <div class="row between">
      <span class="muted"
        >共 {{ draft.rows * 8 }} 座，发布后可停售或设置保留座</span
      ><button class="primary" :disabled="busy">确认发布</button>
    </div>
  </form>
  <section v-else class="stack">
    <div class="row between">
      <h1>场次管理</h1>
      <button class="primary" @click="create()">新建场次</button>
    </div>
    <article class="panel stack" v-for="e in s.events" :key="e.id">
      <div class="row between">
        <h2>{{ e.id }}　{{ e.title }}</h2>
        <a :href="'#apply/' + e.id">订票页 ›</a>
      </div>
      <p>
        {{ fmt(e.start).replace("T", " ") }} 至
        {{ fmt(e.end).replace("T", " ") }}　{{ e.venue }}　{{
          e.premium
            ? "¥" +
              (e.price / 100).toFixed(2) +
              " – ¥" +
              (e.premium / 100).toFixed(2)
            : "免费"
        }}
      </p>
      <div class="row">
        <b>余票 {{ e.left }} / {{ e.capacity }} 张</b
        ><span>保留 {{ e.reserved.length }} 座</span
        ><span>验票 {{ e.checked }} 人</span
        ><span>{{
          e.close <= s.now
            ? "已截止"
            : e.paused
              ? "已暂停"
              : e.active
                ? "订票中"
                : "未开放"
        }}</span>
      </div>
      <div class="row">
        <button @click="share(e)">选座二维码</button
        ><button @click="create(e)">复制新建</button>
        <template v-if="e.close > s.now">
          <button
            :disabled="busy"
            @click="
              emit('change', { op: 'toggle', id: e.id, version: e.version })
            "
          >
            {{ e.paused ? "恢复订票" : "暂停订票" }}
          </button>
          <button @click="editSeats(e)">设置保留座</button></template
        >
      </div>
      <div v-if="plan?.id === e.id" class="stack">
        <SeatMap :show="e" v-model="reserved" manage />
        <div class="row">
          <button
            :disabled="
              busy ||
              plan.version !== e.version ||
              reserved.some((n) => e.occupied.includes(n))
            "
            class="primary"
            @click="emit('change', { ...plan, op: 'reserve', reserved })"
          >
            保存保留座</button
          ><button @click="plan = null">取消</button>
          <span v-if="plan.version !== e.version"
            >场次设置已变化，请重新打开</span
          >
        </div>
      </div>
    </article>
    <p v-if="!s.events.length" class="empty">尚未发布场次</p>
    <dialog ref="invite" aria-label="选座二维码">
      <div class="stack">
        <div class="row between">
          <h2>选座二维码</h2>
          <button class="link" @click="invite.close()">关闭</button>
        </div>
        <div class="qr">
          <QrcodeVue :value="target" :size="216" level="M" :margin="4" /><a
            :href="target"
            >{{ target }}</a
          >
        </div>
      </div>
    </dialog>
  </section>
</template>
