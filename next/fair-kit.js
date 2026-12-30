// A reference is only a comparison. Even with a borrowed image on the
// left, the complete object on the right must make sense on its own.
const kits = {
  图书馆: {
    activity: '整理旧借阅卡',
    title: '藏在卡夹里的图案',
    instruction: '抽一张旧卡，试着往纸夹里插。你想让哪一头露出来？',
    reference: ['日期圈', '拱门馆印'],
    objects: ['叶脉卡', '鱼尾卡'],
    modes: ['往上插', '往下插'],
    effect: ['卡片上方的索引图露了出来。', '卡片下方露出一枚藏书记号。'],
  },
  菜园: {
    activity: '辨认种子',
    title: '种子怎么去远方',
    instruction: '把一颗果实放到眼前。翅膀和小钩子，仔细看才能分辨。',
    reference: ['裂开的荚', '倒扣花托'],
    objects: ['翅果', '刺果'],
    modes: ['看外形', '掀开名签'],
    effect: ['沿着一圈边缘看清了果实的轮廓。', '名签底下有一幅放大的细节图。'],
  },
  工坊: {
    activity: '试补旧木碗',
    title: '木碗上的裂缝',
    instruction: '拿练习用的木碗试一试。沿着这道裂缝，先收紧哪一端？',
    reference: ['蝶形榫', '钉补片'],
    objects: ['细麻线', '宽藤条'],
    modes: ['先合碗沿', '先合碗底'],
    effect: ['碗沿合上了，底下还有一点空隙。', '从碗底收紧，沿口还张着一点。'],
  },
  海边: {
    activity: '沿海滩捡拾漂流物',
    title: '潮水退下来的地方',
    instruction: '在潮线旁捡一样东西，翻过来看看。描下影子，原物放回沙滩。',
    reference: ['弯漂木', '海玻璃'],
    objects: ['小白贝', '黑羽毛'],
    modes: ['正面朝上', '翻到背面'],
    effect: ['正面朝上，深深浅浅的纹路露了出来。', '翻过来，边缘的缺口换到了另一边。'],
  },
  电台: {
    activity: '截取声纹纸带',
    title: '留下一段声音的形状',
    instruction: '把示范用的声纹纸带穿过取样框，看看哪一段起伏最有意思。',
    reference: ['等距短线', '渐密短线'],
    objects: ['海浪纸带', '风声纸带'],
    modes: ['取开头', '取末尾'],
    effect: ['小框里留着纸带开头的起伏。', '末尾的起伏落在框里。'],
  },
  灯塔: {
    activity: '挑选旧底片上的帆影',
    title: '留在底片里的船',
    instruction: '翻一张旧帆影底片，把取景框移到想留住的地方。',
    reference: ['方窗', '圆镜'],
    objects: ['三角帆', '方帆'],
    modes: ['框住船头', '框住船尾'],
    effect: ['取景框偏向船头，露出尖尖的前端。', '取景框移到了船尾。'],
  },
  面包店: {
    activity: '试折新面团',
    title: '面团叠一叠',
    instruction: '从练习盘里挑一块面团，轻轻按扁，掀起一边往里折。',
    reference: ['麦穗印', '网格印'],
    objects: ['圆面团', '长面团'],
    modes: ['左边折进', '右边折进'],
    effect: ['左边折进来，压在右边上。', '右边折进来，压在左边上。'],
  },
  潮汐站: {
    activity: '对照旧潮线',
    title: '潮线上的两处刻度',
    instruction: '取一条练习用的旧潮线，挪动纸带，让选中的刻度对准竖线。',
    reference: ['短标尺', '双刻线'],
    objects: ['缓坡纸带', '双峰纸带'],
    modes: ['对到左标', '对到右标'],
    effect: ['竖线穿过左边的小记号。', '纸带往左移，右边的小记号对齐了。'],
  },
}

for (const kit of Object.values(kits)) {
  for (const part of Object.values(kit)) if (Array.isArray(part)) Object.freeze(part)
  Object.freeze(kit)
}

export function fairKit(place) {
  return typeof place === 'string' && Object.hasOwn(kits, place) ? kits[place] : null
}
