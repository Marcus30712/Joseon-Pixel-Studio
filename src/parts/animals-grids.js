// 자동 생성 파일: node tools/draw-animals.mjs
// 턴테이블 모형(src/parts/models/animals.js)의 0번 장. 글자 하나 = 도트 하나, "." = 투명.
// origin = 세계 원점(바닥 앞 모서리)의 격자 좌표.

export const KEY = {
  K: '#2B2D33', // 먹기와
  k: '#3E434C', // 진회
  g: '#5A616C', // 회
  l: '#7D8591', // 연회
  S: '#8E3B2B', // 석간주
  J: '#C8553D', // 장단
  W: '#F2EEE3', // 백
  X: '#1A1A1D', // 흑
  D: '#4A3021', // 짙은 나무
  M: '#6B4630', // 나무
  B: '#8C6440', // 밝은 나무
  R: '#A97C4F', // 마루
  P: '#E9E4D6', // 회벽
  p: '#C9C1AE', // 회벽 그늘
  L: '#5BA35E', // 양록
  C: '#3C5A9A', // 삼청
  Y: '#D9A93A', // 석황
  c: '#2F5DA8', // 청
  r: '#B8312F', // 적
  y: '#E3B23C', // 황
  E: '#B08A5E', // 흙벽
  T: '#C9A65A', // 볏짚
  u: '#E0C47E', // 마른 짚
  f: '#C48E63', // 살빛 그늘
};

export const GRIDS = {
  'hwangso': {
    pixels: {
      origin: [20, 30],
      rows: [
        '....BBBB',
        '.MMBBBBBBRRB',
        '.MMBBBBBBRRRRR',
        '.MMMBBBBBBRRRRR',
        '.MMMMBBBBBBRRRRRR',
        '.MMMMMBBBBBBRRRRRR.....PP',
        '.MMMMMMBBBBBBRRBBBBBB.PPP',
        '.BMMMMMMBBBBBBRBBBBBBRPP',
        'XBMMMMMMMBBBBBMMMBPPWRRRK',
        'XDMBMMMMMMMBBBMMMBpPBRRRR',
        '..MBBMMMMMMMBBMMRRRBKBRRR',
        '..MBBBDMMMMMMMBMMBMMXBBRRu',
        '..MBBBMBDMMMMMMBBBBMMBBRuK',
        '..MBBBMBB..DMBMMMMD..BRRX',
        '..MBBBMBB...MBBBMBB',
        '..MBBBMBB...MBBBMBB',
        '..MBBBMBD...MBBBMBB',
        '..MBBBXDD...MBBBMBB',
        '..XDDD......MBBBMBB',
        '..XDD.......MBBBMBB',
        '............MBBBMBB',
        '............MBBBMBD',
        '............MBBBXDD',
        '............XDDD',
        '............XDD',
      ],
    },
  },
  'songaji': {
    pixels: {
      origin: [13, 19],
      rows: [
        '.RRRRRR',
        '.BRRRRuuuu',
        '.BBRRRRuuuu',
        '.BBBRRRRuuuR',
        '.BBBBRRRRRRRRuuR',
        'XBBBBBRRRBBRRuuu',
        '.BRBBBBRRBuuXKRu',
        '.BRRRBBBBRBBBXRuu',
        '.BRRRR.MRBBBRBRX',
        '.BRRRR..RRBRR',
        '.BRRRR..RRBRR',
        '.XRR....RRBRR',
        '........RRBRR',
        '........RRBRD',
        '........RR',
      ],
    },
  },
  'jorangmal': {
    pixels: {
      origin: [17, 26],
      rows: [
        '...DDD',
        '.XDDDDDMMM.....MDD',
        'XXXDDDDDMMMM.XXDXM',
        'XXXXDDDDDMMMXXXDMMM',
        'XXXXXDDDDDMXXXXXDMMM',
        'XXXXXDDDDDDXXXXXKDMMM',
        'XXXXXXXDDDDXXXXXXDMMM',
        'XXDXXXXXDDDXXXXX.XDMB',
        '.XDDDXXXXXDDXXXM.XMMB',
        '.XDDXDXXXXXXDDDD',
        '.XDDXDD.DXXXXXXD',
        '.XDDXDD...XDDDDD',
        '.XDDXDD...XDDDDD',
        '.XDDXDD...XDDDDD',
        '.XDDXXD...XDDDDD',
        '.XDDXXX...XDDDDD',
        '.XXX......XDDDDD',
        '..........XDDDDD',
        '..........XDDDDD',
        '..........XDDXXX',
        '..........XXX',
      ],
    },
  },
  'dak': {
    pixels: {
      origin: [12, 18],
      rows: [
        '..c',
        'Ccc',
        'Ccc',
        'cXXK..rJ',
        'CXXKS.SrJ',
        '..DSSrJSr...ER..rJ',
        '..DSSrJJyy..EEERSrR',
        '..DDSSrJJ....EEREEy',
        '..DDSSSr.....BEEBEyy',
        '...DDDDS.....BBEER',
        '....yyy.......BBEE',
        '....yyy.......Yyy',
        '..............Yyy',
      ],
    },
  },
  'byeongari': {
    pixels: {
      origin: [7, 8],
      rows: [
        '...........yy',
        '.yyy.YyK.yyyyJ',
        'YyyyYyyKyyyyy',
        'YyyyyyyYyyyy',
        '...yyy.Yyyy',
        '...Yyy..YY',
      ],
    },
  },
  'nureongi': {
    pixels: {
      origin: [11, 20],
      rows: [
        'BB',
        'BB',
        'Ruu',
        'BRRRRR.....R',
        'BBRRRuuu.RuRu',
        '.BBRRRuuuRRuuu',
        '.BBBRRRuBRRuuu',
        'BBBBRRRRBBRXuuu',
        'BRBBBBRRBMBBBRK',
        'BRRRBBBRRBBRBXX',
        'BRRRR.MRRBMR',
        'BRRRR..RRRRR',
        'BRRBB..RRRRR',
        'MBB....RRRRR',
        '.......RRRRR',
        '.......RRRBB',
        '.......MBB',
      ],
    },
  },
  'goyangi': {
    pixels: {
      origin: [3, 13],
      rows: [
        '....B',
        '...uBR',
        '..BRuRu',
        '.BMRBLu',
        '.RBBRLu',
        'MMBBBTT',
        'BBRRBRu',
        'BBRRRRB',
        '.BMRRuRu',
        '..BBRuR',
        '...BRR',
      ],
    },
  },
  'heukdwaeji': {
    pixels: {
      origin: [12, 18],
      rows: [
        '.K',
        'XXKKKKkk',
        'XXKKKKkkkk',
        'XXKKKKKkkkkk',
        'XXXKKKKKkkkkXX',
        'XXXXKKKKKkkKkkX',
        'XXXXXKKKKKXKkkk',
        'XXXXXXKKKKXXkkkk',
        'XXXXXXXXKKKKkkkk',
        'XXXXKXXXXXXKKKKKK',
        'XXXX...XXXXXXXKf',
        '.......XXXXXXXK',
        '.......XXXXXXK',
        '.......XXXX',
        '........KKK',
      ],
    },
  },
  'heukyeomso': {
    pixels: {
      origin: [9, 19],
      rows: [
        'X.......kl',
        'XK....gglll',
        'XKKKkk.kgllK',
        'XXKKKkkkggkk',
        'XXXKKKkKKYKk',
        'XXXKKKKXXKKKk',
        'XXXXKKKXXXKK',
        'XXXXXXKXXXX',
        'XXXXXXXKKK',
        'XXXX..XXXX',
        'XXXX..XXXX',
        'XXXX..XXXX',
        'XX....XXXX',
        '......XXXX',
        '......XXXX',
        '......XX',
      ],
    },
  },
  'geowi': {
    pixels: {
      origin: [8, 14],
      rows: [
        '.......PWJ',
        '.PW....pXJJ',
        'PPPPWWWpPJJ',
        '.pPPPWpPP',
        '.ppPPWpPP',
        '.ppPPPpPP',
        '..ppPPPPW',
        '...pppPPP',
        '....JJJ',
        '....JJJ',
      ],
    },
  },
};
