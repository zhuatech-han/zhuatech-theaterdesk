/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { readFileSync } from 'node:fs'
const defaults = JSON.parse(
  readFileSync(new URL('./site.json', import.meta.url), 'utf8'),
)
export const loadSite = () => validateSite(structuredClone(defaults))
const number = (v, max) => Number.isSafeInteger(v) && v > 0 && v <= max
const directory = (obj) =>
  obj &&
  Object.keys(obj).sort().join('') === 'ABCD' &&
  Object.values(obj).every(
    (x) => typeof x === 'string' && x.trim() && x.length <= 20,
  )
export function validateSite(s) {
  if (
    Object.keys(s).sort().join('|') !==
      Object.keys(defaults).sort().join('|') ||
    !['name', 'address', 'phone', 'notice'].every(
      (k) => typeof s[k] === 'string' && s[k].length <= 100,
    ) ||
    !s.name.trim() ||
    !s.address.trim() ||
    !directory(s.services) ||
    new Set(Object.values(s.services).map((v) => v.trim())).size !== 4 ||
    !directory(s.hosts) ||
    !number(s.version, 2147483647) ||
    typeof s.companyRequired !== 'boolean'
  )
    throw Error('请核对票务方与分组')
  return s
}
