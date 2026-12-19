import type { HeroClass } from '../data/types'
export const touchLabels: Record<HeroClass, readonly string[]> = {
  ranger: ['追风', '爆裂', '箭雨', '寒霜', '连射'],
  fighter: ['腾空', '震地', '旋风', '侧踢', '拳腿'],
  sword: ['上挑', '裂地', '旋风', '突进', '连斩'],
}
