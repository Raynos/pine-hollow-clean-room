import * as THREE from 'three';
import { Kit } from '../../world/kit';

const N = { solid: false } as const;
const T = Math.PI * 2;

function lantern(k: Kit, x: number, y: number, z: number, r: number): void {
  const ring = (dy: number, width: number) => k.log('bronze', x, y + r * dy, z, x, y + r * (dy + .35), z, r * width, { ...N, seg: 6 });
  k.log('ember', x, y - r, z, x, y + r, z, r, { ...N, seg: 6 });
  ring(-1.25, 1.25); ring(.9, 1.25); ring(1.25, .7);
  for (const side of [-1, 1]) {
    const u = x + side * r;
    k.log('bronze', u, y - r, z, u, y + r, z, .12 * r, N);
    k.log('bronze', u, y + r, z, x, y + 2.4 * r, z, .1 * r, N);
  }
}

/** Carved signs and gold stars fit the gaps between the six boss plaques. */
export function fieldPrize(index: number, wall: number, x: number, y: number, z: number, yaw: number): THREE.Group {
  const k = new Kit(x, y, z, yaw), won = wall & (8 << index);
  k.box('dark', 0, 0, .014, .32, .33, .03, N);
  k.box('planks', 0, 0, .033, .28, .3, .012, N);
  const cloth = index === 0 ? 'pale' : index === 1 ? 'dyeR' : 'dyeT';
  k.tri(cloth, [[-.09,.142,.043], [.09,.142,.043], [0,-.18,.044]], true);
  if (wall & (1 << index)) k.log('bronze', 0, .097,.044, 0,.097,.056,.038,{...N,seg:6});
  if (won && index === 0) {
    for (const side of [-1,1]) {
      k.log('pale', 0,-.11,.07, side * .093,.062,.119,.021,{...N,r2:.012});
      for (let i=0;i<3;i++) k.log('pale', side * (.035+.026*i), -.045+.049*i,.09+.014*i, side * (.033+.04*i), .025+.055*i,.151,.011,{...N,r2:.002});
    }
  } else if (won && index === 1) {
    lantern(k,-.067,-.04,.114,.044); lantern(k,.067,.005,.114,.044);
  } else if (won) {
    for(let i=0;i<7;i++) {
      const a = i * T / 7;
      k.log('bronze', 0,-.02,.075,.11*Math.cos(a), -.02+.11*Math.sin(a),.122,.031,{...N,r2:.003});
    }
    k.log('ember',0,-.02,.074,0,-.02,.151,.052,{...N,seg:6,r2:.02});
  }
  if (wall & (64 << index)) for (let i=0;i<5;i++) {
    const a=i*T/5;
    k.tri('bronze', [[0,-.117,.165],[.04*Math.sin(a),-.117+.04*Math.cos(a),.165],[.04*Math.sin(a+2.51),-.117+.04*Math.cos(a+2.51),.165]], true);
  }
  return k.finish(null,'home:field-prize');
}

export function trailSign(pair = false): THREE.Group {
  const k = new Kit(0,0,0);
  if (pair) {
    for (const side of [-1,1]) {
      k.log('logs', .26*side,-.19,0,.26*side,1.26,0,.047,N);
      lantern(k,.26*side,1.39,0,.12);
    }
  } else {
    k.log('bark', 0,-.22,0,.08,.98,.02,.096,{...N,r2:.05});
    k.log('pale', .022,.29,.041,.066,.79,.058,.066,{...N,r2:.035});
    k.log('old', .062,.64,.01,-.18,.91,.03,.035,{...N,r2:.016});
    k.log('pale', -.19,.9,.03,-.22,.98,.04,.016,{...N,r2:.003});
    for(let i=0;i<3;i++) k.log('pale',.041,.45+i*.13,.024, .19+i*.044,.63+i*.13,.01,.025,{...N,r2:.004});
    for(let i=0;i<3;i++) for(const side of [-1,1]) {
      const x = .035 * side + .19 + i * .2;
      k.log('dark',x,-.028,.14,x,.036,.14,.045,{...N,r2:.037,seg:5});
    }
  }
  return k.finish(null, pair ? 'expedition:signal' : 'expedition:rub');
}

/** A single sapling template shared by all the springs. */
export function stand(): THREE.Group {
  const k = new Kit(0,0,0);
  for(let j=0;j<7;j++) {
    const a = j * 2.4, x = Math.sin(a), z = Math.cos(a), h = .85 + .31 * Math.cos(a), r = .30;
    k.log('root', .55*x,-.06,.55*z, .01,.12,.02,.033,{...N,r2:.085});
    k.log('root',0,-.21,0,x*r,h,z*r,.06,{...N,r2:.015});
    for(let i=0;i<8;i++) {
      const b=i*2.4+j, u = x*r, v = z*r, c = Math.cos(b), s = Math.sin(b);
      const y = h * (.35+.078*i);
      const l = .29-.014*i;
      k.tri(i % 3 ? 'dyeT' : 'dyeY', [[u,y,v],[u+l*c,y+.19,v+l*s],[u+.10*c+.06*s,y+.08,v+.10*s-.06*c]],true);
      k.tri(i % 3 ? 'dyeT' : 'dyeY', [[u,y,v],[u+.10*c-.06*s,y+.08,v+.10*s+.06*c],[u+l*c,y+.19,v+l*s]],true);
    }
    k.log('ember',x*r,h,z*r,x*r,h+.12,z*r,.05,{...N,r2:.009});
  }
  return k.finish(null,'expedition:spring');
}
