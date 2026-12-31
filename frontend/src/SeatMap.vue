<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
import { computed } from "vue";
const props = defineProps({
  show: { type: Object, required: true },
  modelValue: { type: Array, required: true },
  manage: Boolean,
});
const emit = defineEmits(["update:modelValue"]);
const locked = computed(
  () =>
    new Set([
      ...props.show.occupied,
      ...(props.manage ? [] : props.show.reserved),
    ]),
);
function pick(n) {
  const seats = props.modelValue;
  if (seats.includes(n))
    emit(
      "update:modelValue",
      seats.filter((x) => x !== n),
    );
  else if (props.manage || seats.length < props.show.limit)
    emit(
      "update:modelValue",
      [...seats, n].sort((a, b) => a - b),
    );
}
const cash = (n) => (n ? "¥" + (n / 100).toFixed(2) : "免费");
const label = (n) => Math.ceil(n / 8) + "排" + (((n - 1) % 8) + 1) + "座";
const conflict = computed(() =>
  props.modelValue.some((n) => locked.value.has(n)),
);
const noMore = computed(
  () => !props.manage && props.modelValue.length >= props.show.limit,
);
</script>
<template>
  <div class="seating">
    <div class="seat-key">
      <span><i class="front" />前区 {{ cash(show.premium) }}</span
      ><span><i />后区 {{ cash(show.price) }}</span>
      <span><i class="taken" />不可选</span
      ><span><i class="picked" />{{ manage ? "保留" : "已选" }}</span>
    </div>
    <div class="stage">舞台</div>
    <div class="seatscroll">
      <div
        v-for="r in show.rows"
        :key="r"
        class="chairrow"
        :class="{ aisle: r === show.front + 1 }"
      >
        <small>{{ r }}排</small>
        <button
          v-for="n in Array.from({ length: 8 }, (_, i) => (r - 1) * 8 + i + 1)"
          :key="n"
          type="button"
          :class="{
            front: r <= show.front,
            taken: locked.has(n),
            picked: modelValue.includes(n),
          }"
          :aria-pressed="modelValue.includes(n)"
          :aria-label="label(n)"
          :title="
            label(n) + ' · ' + cash(r <= show.front ? show.premium : show.price)
          "
          :disabled="
            !modelValue.includes(n) &&
            (locked.has(n) || noMore || (!manage && !show.active))
          "
          @click="pick(n)"
        >
          {{ ((n - 1) % 8) + 1 }}
        </button>
      </div>
    </div>
    <div class="selection row">
      <b
        >{{ manage ? "保留座" : "已选" }} {{ modelValue.length
        }}{{ manage ? "" : " / " + show.limit }} 座</b
      ><span v-if="modelValue.length">{{
        modelValue.map(label).join("、")
      }}</span
      ><slot v-if="modelValue.length && !conflict" /><button
        type="button"
        class="link"
        v-if="modelValue.length"
        @click="emit('update:modelValue', [])"
      >
        清空
      </button>
    </div>
    <p v-if="conflict" role="alert">所选座位已被占用，请取消冲突座位后重选</p>
  </div>
</template>
<style scoped>
.seating {
  width: 100%;
  min-width: 0;
  --ink: #125590;
  --line: #7a9bbd;
  --fill: #f8fbff;
}
.seat-key,
.seat-key span,
.selection {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
}
.seat-key {
  gap: 8px 16px;
  font-size: 13px;
}
.seat-key i,
.chairrow button {
  border: 1px solid var(--line);
  border-bottom-width: 4px;
  border-radius: 8px 8px 4px 4px;
  background: var(--fill);
  color: var(--ink);
}
.seat-key i {
  width: 16px;
  height: 16px;
  border-radius: 4px;
}
.stage {
  width: min(88%, 384px);
  margin: 20px auto 16px;
  border-top: 4px solid #83a5c7;
  border-radius: 50% 50% 0 0;
  color: #3e5874;
  text-align: center;
  padding: 4px 0;
  background: #edf3fa;
  font-size: 13px;
}
.seatscroll {
  max-height: 420px;
  overflow: auto;
  padding: 4px;
}
.chairrow {
  display: grid;
  grid-template-columns:
    28px repeat(4, minmax(0, 40px)) 16px repeat(4, minmax(0, 40px))
    28px;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.chairrow + .chairrow {
  margin-top: 8px;
}
.chairrow.aisle {
  margin-top: 20px;
}
.chairrow button {
  min-height: 36px;
  padding: 0;
  font-size: 14px;
  font-weight: 500;
}
.chairrow button:nth-of-type(5) {
  grid-column: 7;
}
.chairrow button:disabled {
  opacity: 1;
  cursor: default;
}
.front {
  --fill: #e4f2ff;
  --line: #5a94ca;
}
.taken {
  --fill: #e7ebef;
  --line: #d6dde5;
  --ink: #657584;
}
.picked {
  --fill: #0066c8;
  --line: #064c93;
  --ink: white;
}
@media (hover: hover) {
  .chairrow button:enabled:not(.picked):hover {
    outline: 2px solid #0066c8;
    outline-offset: 1px;
  }
}
.picked.taken {
  --fill: #a23713;
  --line: #732604;
}
.selection {
  margin-top: 16px;
  min-height: 36px;
  background: #f4f7fb;
  padding: 8px 12px;
  border-radius: 4px;
}
.selection span {
  color: #165385;
}
@media (max-width: 620px) {
  .chairrow {
    grid-template-columns: 22px repeat(4, minmax(0, 36px)) 8px repeat(
        4,
        minmax(0, 36px)
      );
    gap: 4px;
  }
  .seatscroll {
    padding: 4px 0;
  }
  .chairrow button {
    font-size: 13px;
    min-height: 32px;
  }
  .seat-key {
    font-size: 12px;
    gap: 4px 8px;
  }
  .seat-key span {
    gap: 4px;
  }
}
</style>
