/** Season stickers (original vector art), drawn centred at (cx, cy) in a size×size box. */
import type { StickerId } from '../data/estaciones';
import { drawThing } from './things';
import { roundRect } from './draw';

const INK = 'rgba(43,33,64,.8)';

export function drawSticker(ctx: CanvasRenderingContext2D, id: StickerId, cx: number, cy: number, size: number, t = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  const fill = (c: string): void => {
    ctx.fillStyle = c;
    ctx.fill();
    ctx.stroke();
  };
  const circle = (x: number, y: number, r: number, c: string): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    fill(c);
  };
  const ellipse = (x: number, y: number, rx: number, ry: number, rot: number, c: string): void => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    fill(c);
  };
  const eye = (x: number, y: number, r = 4): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2140';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  };
  const smile = (x: number, y: number, w: number): void => {
    ctx.beginPath();
    ctx.arc(x, y - w * 0.4, w, 0.25 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  };
  switch (id) {
    // ------------------------------------------------ verano
    case 'sol': {
      ctx.save();
      ctx.rotate(t * 0.4);
      ctx.strokeStyle = '#ffb000';
      ctx.lineWidth = 8;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
        ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
        ctx.stroke();
      }
      ctx.restore();
      circle(0, 0, 28, '#ffd23f');
      eye(-10, -4);
      eye(10, -4);
      smile(0, 10, 10);
      break;
    }
    case 'sombrilla': {
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(4, 46);
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.lineWidth = 4;
      const cols = ['#ef3b3b', '#fff', '#ef3b3b', '#fff'];
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, -38);
        ctx.lineTo(-46 + i * 23, -6);
        ctx.quadraticCurveTo(-34.5 + i * 23, -14, -23 + i * 23, -6);
        ctx.closePath();
        fill(cols[i]);
      }
      break;
    }
    case 'pelota': {
      circle(0, 4, 38, '#fff');
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 4, 38, 0, Math.PI * 2);
      ctx.clip();
      const cols = ['#ef3b3b', '#2f7be8', '#ffd23f'];
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.arc(0, 4, 40, -Math.PI / 2 + (i * 2 * Math.PI) / 3, -Math.PI / 2 + (i * 2 * Math.PI) / 3 + Math.PI / 3);
        ctx.closePath();
        ctx.fillStyle = cols[i];
        ctx.fill();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(0, 4, 38, 0, Math.PI * 2);
      ctx.stroke();
      circle(0, 4, 8, '#fff');
      break;
    }
    case 'helado': {
      ctx.beginPath();
      ctx.moveTo(-20, -2);
      ctx.lineTo(20, -2);
      ctx.lineTo(0, 46);
      ctx.closePath();
      fill('#e6a95e');
      ctx.strokeStyle = 'rgba(138,90,51,.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(8, 30);
      ctx.moveTo(12, 6);
      ctx.lineTo(-8, 30);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      circle(0, -16, 20, '#ff9ec4');
      circle(0, -40, 15, '#fff2c6');
      circle(2, -56, 6, '#ef3b3b');
      break;
    }
    case 'barco': {
      ctx.beginPath();
      ctx.moveTo(-44, 14);
      ctx.lineTo(44, 14);
      ctx.lineTo(30, 36);
      ctx.lineTo(-30, 36);
      ctx.closePath();
      fill('#2f7be8');
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4, -40);
      ctx.lineTo(36, 6);
      ctx.lineTo(4, 6);
      ctx.closePath();
      fill('#fff');
      ctx.beginPath();
      ctx.moveTo(-4, -30);
      ctx.lineTo(-28, 6);
      ctx.lineTo(-4, 6);
      ctx.closePath();
      fill('#ffd23f');
      break;
    }
    case 'rana': {
      ellipse(0, 14, 38, 28, 0, '#5cc25a');
      circle(-18, -16, 13, '#5cc25a');
      circle(18, -16, 13, '#5cc25a');
      circle(-18, -17, 7, '#fff');
      circle(18, -17, 7, '#fff');
      eye(-18, -16, 4);
      eye(18, -16, 4);
      smile(0, 16, 16);
      ellipse(-30, 38, 14, 7, 0, '#4aa848');
      ellipse(30, 38, 14, 7, 0, '#4aa848');
      break;
    }
    // ------------------------------------------------ otoño
    case 'hoja': {
      ctx.save();
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.bezierCurveTo(30, -30, 36, 10, 0, 40);
      ctx.bezierCurveTo(-36, 10, -30, -30, 0, -44);
      fill('#f08a24');
      ctx.beginPath();
      ctx.moveTo(0, -36);
      ctx.lineTo(0, 50);
      for (const y of [-18, 0, 18]) {
        ctx.moveTo(0, y);
        ctx.lineTo(16, y - 12);
        ctx.moveTo(0, y);
        ctx.lineTo(-16, y - 12);
      }
      ctx.strokeStyle = '#a4501c';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'hongo': {
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-14, 40);
      ctx.quadraticCurveTo(0, 46, 14, 40);
      ctx.lineTo(12, 0);
      fill('#fff4dc');
      ctx.beginPath();
      ctx.moveTo(-44, 4);
      ctx.bezierCurveTo(-44, -46, 44, -46, 44, 4);
      ctx.closePath();
      fill('#ef3b3b');
      circle(-18, -14, 7, '#fff');
      circle(10, -24, 6, '#fff');
      circle(24, -6, 5, '#fff');
      break;
    }
    case 'bellota': {
      drawThing(ctx, 'bellota', 'base', 0, 4, 44);
      break;
    }
    case 'paraguas': {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(0, 32);
      ctx.arc(-9, 32, 9, 0, Math.PI);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-46, -4);
      ctx.bezierCurveTo(-44, -48, 44, -48, 46, -4);
      for (let i = 3; i >= 0; i--) ctx.quadraticCurveTo(-46 + i * 23 + 11.5, -14, -46 + i * 23, -4);
      ctx.closePath();
      fill('#9b4fd6');
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(0, -46);
      ctx.stroke();
      break;
    }
    case 'nube': {
      ctx.beginPath();
      ctx.arc(-20, -6, 18, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(0, -18, 22, Math.PI, Math.PI * 2);
      ctx.arc(24, -6, 18, Math.PI * 1.5, Math.PI * 0.5);
      ctx.closePath();
      fill('#cfd8e6');
      ctx.strokeStyle = '#2f7be8';
      ctx.lineWidth = 5;
      for (const [x, y] of [
        [-22, 24],
        [0, 30],
        [22, 22],
        [-10, 42],
        [12, 46],
      ]) {
        const d = ((t * 40 + x + 100) % 14) - 7;
        ctx.beginPath();
        ctx.moveTo(x, y + d);
        ctx.lineTo(x - 3, y + d + 8);
        ctx.stroke();
      }
      break;
    }
    case 'ardilla': {
      // tail
      ctx.beginPath();
      ctx.moveTo(14, 36);
      ctx.bezierCurveTo(60, 30, 56, -40, 24, -40);
      ctx.bezierCurveTo(6, -40, 20, -10, 30, 4);
      ctx.bezierCurveTo(34, 14, 26, 30, 14, 36);
      fill('#c9733a');
      ellipse(-6, 18, 22, 26, 0, '#d9894a');
      ellipse(-6, 22, 12, 16, 0, '#f6d3a8');
      circle(-10, -16, 18, '#d9894a');
      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.lineTo(-20, -42);
      ctx.lineTo(-12, -32);
      fill('#d9894a');
      eye(-16, -18, 3.5);
      circle(-27, -11, 3, '#2b2140');
      drawThing(ctx, 'bellota', 'base', -2, 6, 9);
      break;
    }
    // ------------------------------------------------ invierno
    case 'muneco': {
      circle(0, 26, 24, '#fff');
      circle(0, -14, 18, '#fff');
      roundRectPath(ctx, -15, -48, 30, 20, 3);
      fill('#2b2140');
      roundRectPath(ctx, -21, -32, 42, 6, 3);
      fill('#2b2140');
      eye(-6, -16, 3);
      eye(6, -16, 3);
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(16, -8);
      ctx.lineTo(0, -5);
      ctx.closePath();
      ctx.fillStyle = '#ff8c1a';
      ctx.fill();
      for (const y of [16, 28, 40]) circle(0, y, 3, '#2b2140');
      ctx.beginPath();
      ctx.moveTo(-22, 14);
      ctx.lineTo(-44, 0);
      ctx.moveTo(22, 14);
      ctx.lineTo(44, 0);
      ctx.strokeStyle = '#8a5a33';
      ctx.stroke();
      break;
    }
    case 'copo': {
      ctx.save();
      ctx.rotate(t * 0.3);
      ctx.strokeStyle = '#4f8fd6';
      ctx.lineWidth = 7;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -42);
        ctx.moveTo(0, -24);
        ctx.lineTo(-12, -34);
        ctx.moveTo(0, -24);
        ctx.lineTo(12, -34);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      circle(0, 0, 8, '#cfe6ff');
      break;
    }
    case 'bufanda': {
      ctx.beginPath();
      ctx.moveTo(-40, -30);
      ctx.quadraticCurveTo(0, -10, 40, -30);
      ctx.lineTo(40, -10);
      ctx.quadraticCurveTo(0, 10, -40, -10);
      ctx.closePath();
      fill('#ef3b3b');
      roundRectPath(ctx, 6, -14, 22, 58, 6);
      fill('#ef3b3b');
      ctx.fillStyle = '#fff';
      for (const y of [6, 22]) ctx.fillRect(8, y, 18, 6);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(9 + i * 5.5, 44);
        ctx.lineTo(9 + i * 5.5, 52);
      }
      ctx.stroke();
      break;
    }
    case 'gorro': {
      ctx.beginPath();
      ctx.moveTo(-38, 18);
      ctx.bezierCurveTo(-38, -40, 38, -40, 38, 18);
      ctx.closePath();
      fill('#2f7be8');
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (const x of [-20, 0, 20]) ctx.fillRect(x - 3, -18, 6, 30);
      roundRectPath(ctx, -42, 14, 84, 18, 8);
      fill('#ffd23f');
      circle(0, -36, 12, '#fff');
      break;
    }
    case 'chocolate': {
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = 4;
      for (const x of [-12, 4]) {
        const w = Math.sin(t * 3 + x) * 4;
        ctx.beginPath();
        ctx.moveTo(x, -18);
        ctx.quadraticCurveTo(x + 8 + w, -30, x, -42);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.arc(32, 10, 12, -Math.PI / 2, Math.PI / 2);
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.lineWidth = 4;
      roundRectPath(ctx, -30, -12, 60, 54, 10);
      fill('#ef6b4a');
      ellipse(0, -12, 30, 7, 0, '#7b4f2c');
      circle(-8, 16, 5, '#fff');
      circle(8, 26, 4, '#fff');
      break;
    }
    case 'conejo': {
      ellipse(-12, -30, 8, 22, -0.15, '#fff');
      ellipse(12, -30, 8, 22, 0.15, '#fff');
      ellipse(0, 26, 28, 22, 0, '#fff');
      circle(0, -2, 20, '#fff');
      eye(-8, -4, 3.5);
      eye(8, -4, 3.5);
      circle(0, 5, 3, '#ff7aa8');
      ctx.fillStyle = '#ffc0d4';
      ctx.beginPath();
      ctx.ellipse(-12, -30, 3.5, 14, -0.15, 0, Math.PI * 2);
      ctx.ellipse(12, -30, 3.5, 14, 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    // ------------------------------------------------ primavera
    case 'flor': {
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.quadraticCurveTo(-6, 26, 0, 48);
      ctx.strokeStyle = '#2f9a5a';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ellipse(14, 34, 14, 6, -0.6, '#4fb365');
      drawThing(ctx, 'flor', 'rosa', 0, -12, 38);
      break;
    }
    case 'mariposa': {
      const f = 0.75 + Math.abs(Math.sin(t * 4)) * 0.25;
      ctx.save();
      ctx.scale(f, 1);
      ellipse(-22, -14, 22, 18, -0.4, '#9b4fd6');
      ellipse(22, -14, 22, 18, 0.4, '#9b4fd6');
      ellipse(-18, 18, 15, 13, 0.4, '#ff7aa8');
      ellipse(18, 18, 15, 13, -0.4, '#ff7aa8');
      circle(-22, -14, 7, '#ffd23f');
      circle(22, -14, 7, '#ffd23f');
      ctx.restore();
      ellipse(0, 2, 6, 28, 0, '#2b2140');
      ctx.beginPath();
      ctx.moveTo(-2, -24);
      ctx.quadraticCurveTo(-8, -38, -16, -40);
      ctx.moveTo(2, -24);
      ctx.quadraticCurveTo(8, -38, 16, -40);
      ctx.stroke();
      break;
    }
    case 'abeja': {
      const f = Math.sin(t * 20) * 0.2;
      ellipse(-12, -22, 14, 20, -0.5 + f, 'rgba(220,240,255,.9)');
      ellipse(10, -24, 14, 20, 0.5 - f, 'rgba(220,240,255,.9)');
      ellipse(0, 8, 34, 24, 0, '#ffd23f');
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 8, 34, 24, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#2b2140';
      for (const x of [-4, 14]) ctx.fillRect(x, -20, 9, 56);
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(0, 8, 34, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
      eye(-20, 2, 4);
      ctx.beginPath();
      ctx.moveTo(34, 8);
      ctx.lineTo(44, 10);
      ctx.stroke();
      break;
    }
    case 'arcoiris': {
      const cols = ['#ef3b3b', '#ff8c1a', '#ffd23f', '#2fb84f', '#2f7be8', '#9b4fd6'];
      ctx.lineWidth = 7;
      cols.forEach((c, i) => {
        ctx.beginPath();
        ctx.arc(0, 26, 46 - i * 7, Math.PI, 0);
        ctx.strokeStyle = c;
        ctx.stroke();
      });
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      for (const x of [-30, 30]) {
        ctx.beginPath();
        ctx.arc(x - 8, 28, 10, 0, Math.PI * 2);
        ctx.arc(x + 8, 28, 10, 0, Math.PI * 2);
        ctx.arc(x, 20, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      break;
    }
    case 'caracol': {
      ctx.beginPath();
      ctx.moveTo(-44, 34);
      ctx.lineTo(36, 34);
      ctx.quadraticCurveTo(44, 30, 40, 16);
      ctx.lineTo(30, -4);
      ctx.lineTo(26, 20);
      ctx.lineTo(-40, 24);
      ctx.closePath();
      fill('#ffcf8a');
      ctx.beginPath();
      ctx.moveTo(32, -2);
      ctx.lineTo(28, -24);
      ctx.moveTo(38, 0);
      ctx.lineTo(42, -22);
      ctx.stroke();
      circle(28, -26, 4, '#2b2140');
      circle(42, -24, 4, '#2b2140');
      circle(-6, 6, 28, '#e0582f');
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.2) {
        const rr = 24 - a * 1.4;
        ctx.lineTo(-6 + Math.cos(a) * rr, 6 + Math.sin(a) * rr);
      }
      ctx.strokeStyle = '#8a3a1c';
      ctx.stroke();
      break;
    }
    case 'pajaro': {
      ellipse(4, 6, 34, 26, 0, '#2f9be0');
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.lineTo(48, -10);
      ctx.lineTo(46, 12);
      ctx.closePath();
      fill('#2f9be0');
      ellipse(-6, -12 + Math.sin(t * 8) * 3, 18, 10, -0.3, '#5cb8f0');
      ellipse(-2, 18, 18, 9, 0, '#fff2c6');
      eye(-16, -4, 4);
      ctx.beginPath();
      ctx.moveTo(-28, 0);
      ctx.lineTo(-42, 4);
      ctx.lineTo(-28, 8);
      ctx.closePath();
      fill('#ff9f1c');
      ctx.beginPath();
      ctx.moveTo(-2, 30);
      ctx.lineTo(-4, 42);
      ctx.moveTo(10, 30);
      ctx.lineTo(12, 42);
      ctx.strokeStyle = '#ff9f1c';
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

const roundRectPath = roundRect;
