// 18 × 18 pixel stamps. Per-school inlays, steel highlights, bronze and gold mounts.
import { schoolColors } from '../data/gear'
import type { HeroClass, Item, Slot } from '../data/types'

const designs: Record<Slot, string[]> = {
  weapon: [
    '...............##.',
    '.............##W#.',
    '............#WDL#.',
    '...........#WDLI#.',
    '..........#WDLI#..',
    '.........#WDLI#...',
    '........#WDLI#....',
    '....##.#WDLI#.....',
    '...#YG#WDLI#......',
    '...#BYGWLI#.......',
    '....#BYAG#........',
    '....#IAGYG##......',
    '...#IR#GBGY#......',
    '..#IR#..#BG#......',
    '.#YG#....##.......',
    '.#GB#.............',
    '..##..............',
    '..................',
  ],
  helm: [
    '........##........',
    '......##YY##......',
    '....##WLGBDI##....',
    '...#WDDLGBLDDI#...',
    '..#WDLLLGBLILII#..',
    '.##DLLILGBLIILL##.',
    '.#GYYYYGYBGYYYGG#.',
    '.#BBGGBGAAGGBBBB#.',
    '..#DI###GB###LD#..',
    '..#DLIA#GB#AILI#..',
    '..#WDL##GB##IDI#..',
    '..#DLI##GB##IDI#..',
    '..#GDL##BB##IDL#..',
    '...#GLI####IDL#...',
    '....#GB#..#BG#....',
    '.....##....##.....',
    '..................',
    '..................',
  ],
  armor: [
    '....##......##....',
    '..##YG######GY##..',
    '.#WWDG#IRRI#GDWW#.',
    '#WDLLIG####GILLDW#',
    '#YDLI#YGDDGY#ILDY#',
    '#GGB#DLGYYGLD#BGG#',
    '.###LDLLAGLLDL###.',
    '...#DWLGWAGLWD#...',
    '...#LDLLGGLDLI#...',
    '...#BLLDDDDLIB#...',
    '....#GLLLLLLG#....',
    '....#IGGBBGGI#....',
    '...#GGBGYYGBGG#...',
    '...#DIIBGGBIID#...',
    '...#DLIR##RILD#...',
    '...#GBB#..#BBG#...',
    '....###....###....',
    '..................',
  ],
  boots: [
    '..................',
    '...#########......',
    '..#YGYYYYGG#......',
    '..#GWDDDLLI#......',
    '...#GLLDLI#.......',
    '...#YGLLII#.......',
    '...#DLGGGB#.......',
    '...#LLLAAG#.......',
    '...#ILGGBB#.......',
    '...#IGBDDLG#......',
    '..#IBBGLLLDG##....',
    '..#RIRBGDLDLWW##..',
    '..#BBBBBGGDDDDLG#.',
    '..#YGGBRBBGGGGGG#.',
    '..#BBB####BBBBBB#.',
    '...###....######..',
    '..................',
    '..................',
  ],
}

const heroineDesigns: Record<Exclude<HeroClass, 'sword'>, Record<Slot, string[]>> = {
  ranger: {
    weapon: [
      '..###.............',
      '..#YG####.........',
      '...#PPRPR##.......',
      '...D#MMPRRM#......',
      '...D.##MRRP#......',
      '...D...#VRP#......',
      '...D...#BGY#.##...',
      '..#D#...#RM#.#W#..',
      '.#PA#####YP###YW#.',
      '..#RYYWWWAWWWWGWY#',
      '.#PA#####BM###YG#.',
      '..#D#..#BGY#.#G#..',
      '...D...#VRP#.##...',
      '...D.##MRRP#......',
      '...D#MMPRRM#......',
      '...#PPRPR##.......',
      '..#YG####.........',
      '..###.............',
    ],
    helm: [
      '..................',
      '...........###....',
      '...##....##PRM#...',
      '..#PR####PRRVM#...',
      '..#PRRP#RRRMM#....',
      '..#VPRMAAGVMM#....',
      '...#MMGWAGRM#.....',
      '..##RRGAG#PRM#....',
      '.#PPRV#G##MPRM#...',
      '#PRVV#R#Y##MPR#...',
      '#RM##PR#G#.##PR#..',
      '.##.#PM#A#...#V#..',
      '...#PR#.Y#..#PRM#.',
      '...#RM#.G#..#PR#..',
      '..#PRM#..#.#PRV#..',
      '..#RV#....#PRM#...',
      '.#VV#....#RR##....',
      '.###.....###......',
    ],
    armor: [
      '.....###..###.....',
      '...##WY####YW##...',
      '..#PRRWY##YWPRR#..',
      '.#WDPVRWYYWPRVDW#.',
      '.#WWDGGRWYRGGDWW#.',
      '.#YWD#PVGRRP#DWY#.',
      '#PRG#PVRRGVRR#GRR#',
      '#RAM#IYYYYYYI#MAR#',
      '#VVM#GGBGAAGG#MRM#',
      '.###IVRRYGMRVI###.',
      '....#PRPYGMRR#....',
      '...#PRPMYGMRPR#...',
      '..#PRPM#YW#MRPR#..',
      '..#RPM#DWWD#MRR#..',
      '.#YGM#DWWWWD#MGY#.',
      '.#MM#DDWWWWDD#MM#.',
      '.###.##DDDD##.###.',
      '.......####.......',
    ],
    boots: [
      '..................',
      '....########......',
      '...#YGGYYYGB#.....',
      '...#PRRRMVV#......',
      '....#WWWDLM#......',
      '....#WDLLI#.......',
      '....#RRRMM#.......',
      '....#YYGGA#.......',
      '....#WDDLY#.......',
      '...#PMWWDL#.......',
      '...#PPMGDWG#......',
      '...#PRAMGDDW##....',
      '..#RPVRVMYYGWW##..',
      '..#GYYGRVMMGRRYG#.',
      '..#GBB#GGGYYYYGG#.',
      '..####.#########..',
      '..................',
      '..................',
    ],
  },
  fighter: {
    weapon: [
      '..................',
      '......###.####....',
      '...###PPR#PPRM###.',
      '..#PPRWPRRPRRMPRM#',
      '..#WRRRRMRRRM#RRM#',
      '.#PRRM#RM#RM#MRMM#',
      '.#PRMM#M#MM#MMM##.',
      '..#VMV#VMMVMMM#...',
      '..#MVMMMM#####....',
      '..#RRR#MM#PPRR#...',
      '...#PRRVMPWRMM#...',
      '..#GYRMVRVMM##....',
      '..#WGYRVMV##......',
      '.#WDAGYGM#........',
      '#RMGDDWY#.........',
      '#RRMMGY#..........',
      '.##VRV#...........',
      '...###............',
    ],
    helm: [
      '..................',
      '..................',
      '.....########.....',
      '...##PRRRRRPPR#...',
      '..#PRVMMVVVRRRM#..',
      '.#PRM######MRVRM#.',
      '.#RM#.......#PPR#.',
      '.#PVMM#....#PPRM#.',
      '.#RRRR######PRRM#.',
      '.#PRRPPPPYARRMM#..',
      '..#RRPYWGYAGVV#...',
      '..#MVM#MVRV###....',
      '.#PRM#P####.......',
      '.#PR#PRM#.........',
      '#PRV#PR#..........',
      '###.#PRR##........',
      '....#VMMRR#.......',
      '.....######.......',
    ],
    armor: [
      '.....###..###.....',
      '...##WWL##LWW##...',
      '..#WWCWD##DWCDW#..',
      '.#WWWDCWLLWCWWDW#.',
      '.#WWDWDCWWCWAWWW#.',
      '#WWDD#WDCWCDG#DWD#',
      '#WDD#WDWWCWWD#DWD#',
      '#WDL#WDWCWWDD#DLD#',
      '#DLV#IVNZZNVV#VLD#',
      '.####NNNZNNZN####.',
      '....#WWZNZNWD#....',
      '...#WWZNDWZNWD#...',
      '...#WDZNWDWYNW#...',
      '..#WDYANWWDWGDD#..',
      '..#DLZNWWDWWDDD#..',
      '..#LLDDDDLLDDLL#..',
      '...############...',
      '..................',
    ],
    boots: [
      '..................',
      '....########......',
      '...#RRPPPRRM#.....',
      '...#WYWAAAWI#.....',
      '...#WDWYYDI#......',
      '...#CWWWDL#.......',
      '...#LCWWWW#.......',
      '...#DWCCDD#.......',
      '..#DWWWWCC#.......',
      '..#WWDLDLL#.......',
      '..#WWWDDWWL#......',
      '..#LLDWWWLWL#.....',
      '...##LLLDWLLW#....',
      '.....##WDWLW##....',
      '.......#DD#RRM#...',
      '........##RRVM#...',
      '..........####....',
      '..................',
    ],
  },
}

const cache = new Map<string, string>()
export function icon(item: Item) {
  const role = item.role ?? 'sword'
  const key = role + item.slot + item.quality + item.school
  let src = cache.get(key)
  if (!src) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 20
    const ctx = canvas.getContext('2d')!
    const accent = item.school ? schoolColors[item.school] : '#8ca6b8'
    const tint: Record<string, string> = {
      '#': '#0e0b1c',
      W: '#faffff',
      D: '#bdd7e9',
      L: '#8397b9',
      I: '#3f4767',
      G: '#c38452',
      B: '#633448',
      R: '#a94b42',
      Y: '#ffe4a0',
      A: accent,
    }
    if (item.quality) Object.assign(tint, { D: '#cef4ff', L: accent, I: '#29314d', G: '#df9b49' })
    if (item.quality === 2) Object.assign(tint, { I: '#553375', G: '#ffbd45', B: '#9b4930', Y: '#fff6b9' })
    if (role !== 'sword') {
      Object.assign(tint, {
        W: '#fffdf1',
        D: '#d1dfef',
        L: '#8195bd',
        I: '#5b557c',
        P: '#ff9476',
        R: '#ed3b44',
        M: '#b72140',
        V: '#641835',
        N: '#14111e',
        Z: '#484061',
        A: item.school ? accent : '#fff3d7',
      })
      tint.C = item.school ? accent : tint.L
      if (item.school)
        Object.assign(tint, {
          P: accent,
          R: { blood: '#ef3149', soul: '#1ba795', crit: '#ea7427', element: '#9b53d1' }[item.school],
          M: { blood: '#b51a42', soul: '#1a6369', crit: '#b04526', element: '#663598' }[item.school],
          V: { blood: '#771634', soul: '#113d54', crit: '#763534', element: '#412361' }[item.school],
        })
    }
    const art = role === 'sword' ? designs : heroineDesigns[role]
    art[item.slot].forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue
        ctx.fillStyle = tint[row[x]]
        ctx.fillRect(x + 1, y + 2, 1, 1)
      }
    })
    if (item.quality === 2) {
      ctx.fillStyle = '#ffe096'
      ctx.fillRect(4, 5, 3, 1)
      ctx.fillRect(5, 4, 1, 3)
      ctx.fillRect(15, 13, 1, 1)
      ctx.fillStyle = '#fff'
      ctx.fillRect(5, 5, 1, 1)
    }
    src = canvas.toDataURL()
    cache.set(key, src)
  }
  return `<img class="gear-icon" draggable="false" width="20" height="20" alt="" style="width:2.65em;height:2.65em;image-rendering:pixelated" src="${src}">`
}
